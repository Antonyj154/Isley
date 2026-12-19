// Aplicación Express: todas las rutas de la API viven aquí, bajo /api/...
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import type { Config } from './config';
import type { Db } from './db';
import {
  LimiteIntentos,
  NOMBRE_COOKIE,
  autenticar,
  borrarSesion,
  cookieBorrada,
  cookieSesion,
  crearSesion,
  exigirCabeceraCsrf,
  hashClave,
  leerCookie,
  usuarioDeToken,
  verificarClave,
} from './auth';
import * as q from './consultas';
import {
  esquemaCambiarClave,
  esquemaCrearCliente,
  esquemaCrearCuenta,
  esquemaCrearPago,
  esquemaEditarCliente,
  esquemaEditarCuenta,
  esquemaEditarPago,
  esquemaLogin,
} from '../shared/esquemas';
import { ACTIVO, CUADERNOS, ESTADOS_PRESTAMO, MONEDAS } from '../shared/opciones';
import type { Usuario } from '../shared/tipos';

export interface OpcionesApp {
  cfg: Config;
  obtenerDb: () => Promise<Db>;
  limite?: LimiteIntentos;
}

class ErrorHttp extends Error {
  constructor(
    public estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

const db = (res: Response): Db => res.locals.db as Db;

function idDe(req: Request): number {
  const n = Number(req.params.id);
  if (!Number.isInteger(n) || n <= 0) throw new ErrorHttp(404, 'No encontrado');
  return n;
}

function existe<T>(v: T | null | undefined): T {
  if (v == null) throw new ErrorHttp(404, 'No encontrado');
  return v;
}

function texto(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

export function crearApp({ cfg, obtenerDb, limite = new LimiteIntentos() }: OpcionesApp): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', cfg.trustProxy);

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use('/api', express.json({ limit: '200kb' }));
  app.use('/api', exigirCabeceraCsrf);

  app.get('/api/salud', (_req, res) => {
    res.json({ ok: true });
  });

  // Base de datos lista (migraciones aplicadas) antes de cualquier ruta que la use.
  app.use('/api', async (_req, res, next) => {
    res.locals.db = await obtenerDb();
    next();
  });

  // ---------- Autenticación ----------
  app.post('/api/auth/login', async (req, res) => {
    const datos = esquemaLogin.parse(req.body ?? {});
    const ip = req.ip ?? 'desconocida';
    const clave = `${ip}|${datos.usuario.toLowerCase()}`;
    const espera = limite.bloqueado(clave);
    if (espera > 0) {
      res.set('Retry-After', String(espera));
      res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.' });
      return;
    }
    const usuario = await autenticar(db(res), datos.usuario, datos.clave);
    if (!usuario) {
      limite.fallo(clave);
      res.status(401).json({ error: 'Usuario o clave incorrectos.' });
      return;
    }
    limite.exito(clave);
    await db(res).query('delete from sesiones where expira_en < now()');
    const token = await crearSesion(db(res), usuario.id, cfg.sesionHoras);
    res.set('Set-Cookie', cookieSesion(token, cfg.sesionHoras, cfg.cookieSecure));
    res.json({ usuario });
  });

  app.post('/api/auth/logout', async (req, res) => {
    await borrarSesion(db(res), leerCookie(req, NOMBRE_COOKIE));
    res.set('Set-Cookie', cookieBorrada(cfg.cookieSecure));
    res.json({ ok: true });
  });

  // A partir de aquí, todo exige sesión.
  app.use('/api', async (req, res, next) => {
    const usuario = await usuarioDeToken(db(res), leerCookie(req, NOMBRE_COOKIE));
    if (!usuario) {
      res.status(401).json({ error: 'Inicia sesión para continuar.' });
      return;
    }
    res.locals.usuario = usuario;
    next();
  });

  app.get('/api/auth/yo', async (_req, res) => {
    res.json({ usuario: res.locals.usuario as Usuario, hoy: await q.hoy(db(res)) });
  });

  app.post('/api/auth/cambiar-clave', async (req, res) => {
    const datos = esquemaCambiarClave.parse(req.body ?? {});
    const u = res.locals.usuario as Usuario;
    const r = await db(res).query<{ clave_hash: string }>('select clave_hash from usuarios where id = $1', [u.id]);
    if (!r.rows[0] || !(await verificarClave(datos.clave_actual, r.rows[0].clave_hash))) {
      res.status(400).json({ error: 'La clave actual no es correcta.' });
      return;
    }
    await db(res).query('update usuarios set clave_hash = $1 where id = $2', [await hashClave(datos.clave_nueva), u.id]);
    res.json({ ok: true });
  });

  app.get('/api/meta', async (_req, res) => {
    res.json({ hoy: await q.hoy(db(res)) });
  });

  // ---------- Clientes ----------
  app.get('/api/clientes', async (_req, res) => {
    res.json(await q.listarClientes(db(res)));
  });

  app.get('/api/clientes/:id', async (req, res) => {
    res.json(existe(await q.detalleCliente(db(res), idDe(req))));
  });

  app.post('/api/clientes', async (req, res) => {
    const datos = esquemaCrearCliente.parse(req.body ?? {});
    const r = await db(res).query<{ id: number }>('insert into clientes (nombre) values ($1) returning id::int as id', [
      datos.nombre,
    ]);
    res.status(201).json(await q.detalleCliente(db(res), r.rows[0].id));
  });

  app.patch('/api/clientes/:id', async (req, res) => {
    const id = idDe(req);
    const datos = esquemaEditarCliente.parse(req.body ?? {});
    const r = await db(res).query('update clientes set nombre = $1 where id = $2 returning id', [datos.nombre, id]);
    existe(r.rows[0]);
    res.json(await q.detalleCliente(db(res), id));
  });

  // ---------- Cuentas ----------
  app.get('/api/cuentas', async (req, res) => {
    const p = texto(req.query.pestana);
    const pestana: q.PestanaCuentas = p === 'cerrados' || p === 'todas' ? p : 'activos';
    res.json(await q.listarCuentas(db(res), pestana));
  });

  app.get('/api/cuentas/:id', async (req, res) => {
    res.json(existe(await q.detalleCuenta(db(res), idDe(req))));
  });

  app.post('/api/cuentas', async (req, res) => {
    const d = esquemaCrearCuenta.parse(req.body ?? {});
    const cli = await db(res).query('select 1 from clientes where id = $1', [d.cliente_id]);
    if (!cli.rows.length) throw new ErrorHttp(400, 'El cliente elegido no existe.');
    const r = await db(res).query<{ id: number }>(
      `insert into cuentas (cliente_id, prestamo, fecha_prestamo, moneda, cuaderno, estado_prestamo)
       values ($1, $2::numeric, $3::date, $4::moneda, $5::cuaderno, $6::estado_prestamo) returning id::int as id`,
      [d.cliente_id, d.prestamo, d.fecha_prestamo, d.moneda, d.cuaderno, ACTIVO],
    );
    res.status(201).json(await q.detalleCuenta(db(res), r.rows[0].id));
  });

  app.patch('/api/cuentas/:id', async (req, res) => {
    const id = idDe(req);
    const d = esquemaEditarCuenta.parse(req.body ?? {});
    const casts: Record<string, string> = {
      estado_prestamo: 'estado_prestamo',
      cliente_id: 'bigint',
      fecha_prestamo: 'date',
      cuaderno: 'cuaderno',
      moneda: 'moneda',
      prestamo: 'numeric',
    };
    if (d.cliente_id != null) {
      const cli = await db(res).query('select 1 from clientes where id = $1', [d.cliente_id]);
      if (!cli.rows.length) throw new ErrorHttp(400, 'El cliente elegido no existe.');
    }
    const campos = Object.keys(d) as (keyof typeof d)[];
    const sets = campos.map((c, i) => `${c} = $${i + 1}::${casts[c]}`);
    const r = await db(res).query(`update cuentas set ${sets.join(', ')} where id = $${campos.length + 1} returning id`, [
      ...campos.map((c) => d[c] ?? null),
      id,
    ]);
    existe(r.rows[0]);
    res.json(await q.detalleCuenta(db(res), id));
  });

  app.delete('/api/cuentas/:id', async (req, res) => {
    const r = await db(res).query('delete from cuentas where id = $1 returning id', [idDe(req)]);
    existe(r.rows[0]);
    res.json({ ok: true });
  });

  app.post('/api/cuentas/:id/pagos', async (req, res) => {
    const id = idDe(req);
    const d = esquemaCrearPago.parse(req.body ?? {});
    existe((await db(res).query('select id from cuentas where id = $1', [id])).rows[0]);
    const notas = d.notas && d.notas.trim() !== '' ? d.notas : null;
    const r = await db(res).query<{ id: number }>(
      `insert into pagos_mensuales (cuenta_id, fecha_pago, pagado, notas) values ($1, $2::date, false, $3)
       returning id::int as id`,
      [id, d.fecha_pago, notas],
    );
    res.status(201).json(await q.detallePago(db(res), r.rows[0].id));
  });

  // ---------- Pagos ----------
  app.get('/api/pagos', async (req, res) => {
    const v = texto(req.query.vista);
    const vista: q.VistaPagos = v === 'pendientes' || v === 'todos' ? v : 'atrasados';
    res.json(await q.listarPagos(db(res), vista));
  });

  app.get('/api/pagos/:id', async (req, res) => {
    res.json(existe(await q.detallePago(db(res), idDe(req))));
  });

  app.patch('/api/pagos/:id', async (req, res) => {
    const id = idDe(req);
    const d = esquemaEditarPago.parse(req.body ?? {});
    const casts: Record<string, string> = { fecha_pago: 'date', pagado: 'boolean', notas: 'text' };
    const campos = Object.keys(d) as (keyof typeof d)[];
    const sets = campos.map((c, i) => `${c} = $${i + 1}::${casts[c]}`);
    const r = await db(res).query(
      `update pagos_mensuales set ${sets.join(', ')} where id = $${campos.length + 1} returning id`,
      [...campos.map((c) => d[c] ?? null), id],
    );
    existe(r.rows[0]);
    res.json(await q.detallePago(db(res), id));
  });

  app.delete('/api/pagos/:id', async (req, res) => {
    const r = await db(res).query('delete from pagos_mensuales where id = $1 returning id', [idDe(req)]);
    existe(r.rows[0]);
    res.json({ ok: true });
  });

  // ---------- Tablero ----------
  app.get('/api/tablero', async (req, res) => {
    const m = texto(req.query.moneda);
    const moneda: q.MonedaTablero = m === 'Dólares' || m === 'todas' ? m : 'Pesos';
    res.json(await q.tableroGeneral(db(res), moneda));
  });

  app.get('/api/tablero/cuaderno', async (req, res) => {
    const moneda = texto(req.query.moneda);
    const estado = texto(req.query.estado);
    const cuadernos = texto(req.query.cuadernos)
      .split('|')
      .filter((c) => (CUADERNOS as readonly string[]).includes(c));
    res.json(
      await q.tableroCuaderno(db(res), {
        moneda: (MONEDAS as readonly string[]).includes(moneda) ? moneda : '',
        estado: (ESTADOS_PRESTAMO as readonly string[]).includes(estado) ? estado : '',
        cuadernos,
      }),
    );
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  // Errores: validación → 400; los demás → 500 sin detalles internos.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: err.issues[0]?.message ?? 'Datos no válidos', detalles: err.issues });
      return;
    }
    if (err instanceof ErrorHttp) {
      res.status(err.estado).json({ error: err.message });
      return;
    }
    const e = err as { type?: string; status?: number };
    if (e?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'JSON no válido' });
      return;
    }
    console.error('[api] error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  });

  return app;
}
