// Pruebas de la API completa contra una base real: PGlite en memoria por defecto,
// o Postgres si se define TEST_DATABASE_URL (solo una base desechable: se borran las tablas).
// Todo va en un único archivo para que nunca corran dos suites a la vez sobre la misma base.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { crearApp } from '../server/app';
import { leerConfig } from '../server/config';
import { crearDbPglite, crearDbPostgres, type Db } from '../server/db';
import { inicializarDb } from '../server/estado';
import { aplicarMigraciones, leerMigracionesDeDisco } from '../server/migraciones';
import { hoyLocal } from '../shared/reglas';
import { ACTIVO, CERRADO, CUADERNOS } from '../shared/opciones';
import type {
  ClienteDetalle,
  ClienteFila,
  CuentaDetalle,
  CuentaFila,
  PagoFila,
  TableroCuaderno,
  TableroGeneral,
} from '../shared/tipos';
import { importar } from '../scripts/lib/importar.mjs';

const SEMILLAS = path.resolve('datos/semillas_dev');
const CLAVE = 'clave-de-prueba-123';
const HOY_FIJO = '2026-12-18';

let db: Db;
let servidor: Server;
let base = '';
let cookie = '';

async function abrirBase(): Promise<Db> {
  const url = process.env.TEST_DATABASE_URL?.trim();
  if (!url) return crearDbPglite('memoria');
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host) && process.env.TEST_DB_DESECHABLE !== '1') {
    throw new Error('TEST_DATABASE_URL no es local: define TEST_DB_DESECHABLE=1 si de verdad es una base desechable.');
  }
  const pgDb = crearDbPostgres(url, { ssl: process.env.DATABASE_SSL === 'true', sslCa: null, poolMax: 3 });
  await pgDb.exec(`
    drop table if exists sesiones, usuarios, pagos_mensuales, cuentas, clientes, isley_migraciones cascade;
    drop function if exists hoy_local() cascade;
    drop type if exists moneda, cuaderno, estado_prestamo cascade;
  `);
  return pgDb;
}

async function pedir<T = unknown>(
  metodo: string,
  ruta: string,
  cuerpo?: unknown,
  { conCookie = true, csrf = true, galleta }: { conCookie?: boolean; csrf?: boolean; galleta?: string } = {},
): Promise<{ estado: number; datos: T; cabeceras: Headers }> {
  const cab: Record<string, string> = {};
  if (cuerpo !== undefined) cab['content-type'] = 'application/json';
  if (csrf) cab['x-isley'] = '1';
  const c = galleta ?? (conCookie ? cookie : '');
  if (c) cab.cookie = c;
  const r = await fetch(base + ruta, { method: metodo, headers: cab, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  const texto = await r.text();
  return { estado: r.status, datos: (texto ? JSON.parse(texto) : null) as T, cabeceras: r.headers };
}

function galletaDe(h: Headers): string {
  const sc = h.get('set-cookie') ?? '';
  const m = /isley_sesion=([^;]*)/.exec(sc);
  return m ? `isley_sesion=${m[1]}` : '';
}

async function entrar(usuario = 'admin', clave = CLAVE) {
  const r = await pedir<{ usuario: { usuario: string } }>('POST', '/api/auth/login', { usuario, clave }, { conCookie: false });
  return { ...r, galleta: galletaDe(r.cabeceras) };
}

before(async () => {
  db = await abrirBase();
  const cfg = leerConfig({ ADMIN_USUARIO: 'admin', ADMIN_CLAVE_INICIAL: CLAVE, COOKIE_SECURE: 'false', NODE_ENV: 'test' });
  await inicializarDb(cfg, leerMigracionesDeDisco(), db);
  const app = crearApp({ cfg, obtenerDb: async () => db });
  await new Promise<void>((ok) => {
    servidor = app.listen(0, '127.0.0.1', () => ok());
  });
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((ok) => servidor?.close(() => ok()));
  await db?.cerrar();
});

describe('migraciones e importación', () => {
  test('las migraciones se aplican desde cero y una segunda vez no hacen nada', async () => {
    const r = await db.query<{ nombre: string }>('select nombre from isley_migraciones order by nombre');
    assert.deepEqual(
      r.rows.map((x) => x.nombre),
      leerMigracionesDeDisco().map((m) => m.nombre),
    );
    assert.deepEqual(await aplicarMigraciones(db, leerMigracionesDeDisco()), []);
  });

  test('todas las tablas tienen RLS activado', async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'`,
    );
    assert.ok(r.rows.length >= 6);
    for (const t of r.rows) assert.equal(t.relrowsecurity, true, `RLS desactivado en ${t.relname}`);
  });

  test('hoy_local() de SQL coincide con el «hoy» de Ecuador en JS', async () => {
    const r = await db.query<{ hoy: string }>('select hoy_local()::text as hoy');
    const antes = hoyLocal(new Date(Date.now() - 5000));
    const despues = hoyLocal(new Date(Date.now() + 5000));
    assert.ok(r.rows[0].hoy === antes || r.rows[0].hoy === despues);
  });

  test('importa las semillas, es idempotente y --reemplazar conserva los usuarios', async () => {
    const r1 = await importar(db, SEMILLAS);
    assert.equal(r1.clientes, 760);
    assert.equal(r1.cuentas, 788);
    assert.equal(r1.pagos, 5147);
    const contar = async () =>
      (
        await db.query<{ c: number; k: number; p: number; u: number }>(
          `select (select count(*) from clientes)::int c, (select count(*) from cuentas)::int k,
                  (select count(*) from pagos_mensuales)::int p, (select count(*) from usuarios)::int u`,
        )
      ).rows[0];
    const n1 = await contar();
    await importar(db, SEMILLAS);
    assert.deepEqual(await contar(), n1);
    await importar(db, SEMILLAS, { reemplazar: true });
    assert.deepEqual(await contar(), n1);
    assert.equal(n1.u, 1);
    // Fecha fija para que los conteos que dependen de «hoy» sean los de la especificación (§2.4).
    await db.exec(`create or replace function hoy_local() returns date language sql stable as $$ select date '${HOY_FIJO}' $$;`);
  });
});

describe('autenticación', () => {
  test('sin sesión la API responde 401 y sin cabecera X-Isley las escrituras 403', async () => {
    assert.equal((await pedir('GET', '/api/clientes', undefined, { conCookie: false })).estado, 401);
    assert.equal((await pedir('POST', '/api/auth/login', { usuario: 'admin', clave: CLAVE }, { conCookie: false, csrf: false })).estado, 403);
    assert.equal((await pedir('GET', '/api/salud', undefined, { conCookie: false })).estado, 200);
  });

  test('login correcto crea una cookie HttpOnly y /api/auth/yo devuelve el usuario', async () => {
    const r = await entrar();
    assert.equal(r.estado, 200);
    const sc = r.cabeceras.get('set-cookie') ?? '';
    assert.match(sc, /HttpOnly/i);
    assert.match(sc, /SameSite=Lax/i);
    cookie = r.galleta;
    const yo = await pedir<{ usuario: { usuario: string }; hoy: string }>('GET', '/api/auth/yo');
    assert.equal(yo.estado, 200);
    assert.equal(yo.datos.usuario.usuario, 'admin');
    assert.equal(yo.datos.hoy, HOY_FIJO);
    assert.ok(!JSON.stringify(yo.datos).includes('clave'));
  });

  test('clave incorrecta → 401; 5 fallos seguidos bloquean (429)', async () => {
    for (let i = 0; i < 5; i++) assert.equal((await entrar('intruso', 'mala')).estado, 401);
    assert.equal((await entrar('intruso', 'mala')).estado, 429);
    assert.equal((await entrar('admin', 'mala-tambien')).estado, 401);
  });

  test('cambiar clave, entrar con la nueva y cerrar sesión', async () => {
    const mala = await pedir('POST', '/api/auth/cambiar-clave', { clave_actual: 'nop', clave_nueva: 'otra-clave-123' });
    assert.equal(mala.estado, 400);
    const corta = await pedir('POST', '/api/auth/cambiar-clave', { clave_actual: CLAVE, clave_nueva: 'corta' });
    assert.equal(corta.estado, 400);
    assert.equal((await pedir('POST', '/api/auth/cambiar-clave', { clave_actual: CLAVE, clave_nueva: 'otra-clave-123' })).estado, 200);
    const nueva = await entrar('admin', 'otra-clave-123');
    assert.equal(nueva.estado, 200);
    // Cerrar la sesión nueva invalida su cookie.
    assert.equal((await pedir('POST', '/api/auth/logout', {}, { galleta: nueva.galleta })).estado, 200);
    assert.equal((await pedir('GET', '/api/auth/yo', undefined, { galleta: nueva.galleta })).estado, 401);
    // Volver a la clave original.
    assert.equal((await pedir('POST', '/api/auth/cambiar-clave', { clave_actual: 'otra-clave-123', clave_nueva: CLAVE })).estado, 200);
  });
});

describe('páginas con los datos de semilla', () => {
  test('👤Clientes: 760, orden por Intereses Sumados descendente', async () => {
    const r = await pedir<ClienteFila[]>('GET', '/api/clientes');
    assert.equal(r.datos.length, 760);
    for (let i = 1; i < r.datos.length; i++) assert.ok(r.datos[i - 1].intereses_sumados >= r.datos[i].intereses_sumados);
    assert.equal(r.datos[0].intereses_sumados, 2742000);
    for (const c of r.datos) assert.ok(Math.abs(c.total - (c.capital_prestado + c.intereses_sumados)) < 0.005);
  });

  test('👤Clientes: detalle con 3 cuentas del primer cliente', async () => {
    const lista = (await pedir<ClienteFila[]>('GET', '/api/clientes')).datos;
    const d = (await pedir<ClienteDetalle>('GET', `/api/clientes/${lista[0].id}`)).datos;
    assert.equal(d.cuentas.length, 3);
    assert.deepEqual(
      d.cuentas.map((c) => c.debe_intereses),
      [960000, 1782000, 0],
    );
    assert.equal(d.kpi.intereses_pesos, 2742000);
  });

  test('💵Cuentas: 253 activos, 531 cerrados, 788 en total, agrupadas por cuaderno', async () => {
    const act = (await pedir<CuentaFila[]>('GET', '/api/cuentas?pestana=activos')).datos;
    const cer = (await pedir<CuentaFila[]>('GET', '/api/cuentas?pestana=cerrados')).datos;
    const tod = (await pedir<CuentaFila[]>('GET', '/api/cuentas?pestana=todas')).datos;
    assert.equal(act.length, 253);
    assert.equal(cer.length, 531);
    assert.equal(tod.length, 788);
    assert.ok(act.every((c) => c.estado_prestamo === ACTIVO));
    assert.ok(cer.every((c) => c.estado_prestamo === CERRADO));
    const porCuaderno = (l: CuentaFila[]) => CUADERNOS.map((k) => l.filter((c) => c.cuaderno === k).length);
    assert.deepEqual(porCuaderno(act), [23, 83, 62, 68, 17]);
    assert.deepEqual(porCuaderno(cer), [33, 190, 80, 136, 92]);
    for (let i = 1; i < tod.length; i++) assert.ok(tod[i - 1].fecha_prestamo >= tod[i].fecha_prestamo);
    for (const c of tod) assert.equal(c.interes_auto, Math.round(c.prestamo * 0.12 * 100) / 100);
  });

  test('⌛Pagos pendientes: 146 atrasados, 252 pendientes, 2 775 en total (solo activos)', async () => {
    const atr = (await pedir<PagoFila[]>('GET', '/api/pagos?vista=atrasados')).datos;
    const pen = (await pedir<PagoFila[]>('GET', '/api/pagos?vista=pendientes')).datos;
    const tod = (await pedir<PagoFila[]>('GET', '/api/pagos?vista=todos')).datos;
    assert.equal(atr.length, 146);
    assert.equal(pen.length, 252);
    assert.equal(tod.length, 2775);
    assert.ok(atr.every((p) => p.estado_pago === 'Atrasado' && p.estado_prestamo === ACTIVO));
    assert.ok(pen.every((p) => p.estado_pago !== 'Pagado'));
    assert.ok(tod.every((p) => p.estado_prestamo === ACTIVO));
    for (let i = 1; i < tod.length; i++) assert.ok(tod[i - 1].fecha_pago >= tod[i].fecha_pago);
  });

  test('📊Tablero, Pesos: los 15 KPI de la especificación', async () => {
    const t = (await pedir<TableroGeneral>('GET', '/api/tablero?moneda=Pesos')).datos;
    const kpi = Object.fromEntries(t.kpis.map((k) => [k.cuaderno, [k.prestado, k.interes_mensual, k.deben_de_intereses]]));
    assert.deepEqual(kpi, {
      Isley: [3878000, 465360, 237360],
      Antony: [19643300, 2357196, 1133880],
      Luis: [16046000, 1925520, 894000],
      'Antony y Gabriela': [17692200, 2123064, 1352664],
      Yordan: [2940000, 352800, 218400],
    });
  });

  test('📊Tablero: barras por mes con todos los estados', async () => {
    const t = (await pedir<TableroGeneral>('GET', '/api/tablero?moneda=Pesos')).datos;
    const mes = (m: string) => t.meses.find((x) => x.mes === m)?.total;
    assert.equal(t.meses.length, 46);
    assert.equal(t.meses[0].mes, '2026-12');
    assert.equal(mes('2026-12'), 770000);
    assert.equal(mes('2026-11'), 700000);
    assert.equal(mes('2026-10'), 2280000);
    assert.equal(mes('2026-09'), 9048000);
    assert.equal(mes('2024-10'), 4440000);
    for (const m of t.meses) {
      const suma = Object.values(m.valores).reduce((s, v) => s + (v ?? 0), 0);
      assert.equal(suma, m.total);
    }
  });

  test('📊Prestamos por cuaderno: filtros por defecto y tabla dinámica', async () => {
    const q = `/api/tablero/cuaderno?moneda=Pesos&estado=${encodeURIComponent(ACTIVO)}&cuadernos=`;
    const t = (await pedir<TableroCuaderno>('GET', q)).datos;
    assert.equal(t.prestado, 60199500);
    assert.equal(t.suma, 7223940);
    assert.equal(t.cuentas.length, 214);
    for (let i = 1; i < t.cuentas.length; i++) assert.ok(t.cuentas[i - 1].prestamo >= t.cuentas[i].prestamo);
    assert.equal(
      t.dinamica.reduce((s, d) => s + d.n, 0),
      214,
    );
    const nombres = t.dinamica.map((d) => d.nombre.toLowerCase());
    assert.deepEqual(nombres, [...nombres].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    const isley = (await pedir<TableroCuaderno>('GET', `${q}Isley`)).datos;
    assert.equal(isley.prestado, 3878000);
    const dos = (await pedir<TableroCuaderno>('GET', `${q}Isley%7CYordan`)).datos;
    assert.equal(dos.cuentas.length, isley.cuentas.length + (await pedir<TableroCuaderno>('GET', `${q}Yordan`)).datos.cuentas.length);
  });
});

describe('formularios y reglas calculadas', () => {
  let clienteId = 0;
  let cuentaId = 0;

  test('Crear Nuevo Cliente: exige nombre y crea el registro', async () => {
    const vacio = await pedir<{ error: string }>('POST', '/api/clientes', { nombre: '   ' });
    assert.equal(vacio.estado, 400);
    assert.equal(vacio.datos.error, 'Completa al menos un campo para añadir este cliente.');
    const r = await pedir<ClienteDetalle>('POST', '/api/clientes', { nombre: 'Cliente de prueba' });
    assert.equal(r.estado, 201);
    clienteId = r.datos.id;
    assert.equal(r.datos.total, 0);
  });

  test('Crear Nueva Cuenta: vincula al cliente, estado activo y Registro «nombre dd/mm/aaaa»', async () => {
    const falta = await pedir('POST', '/api/cuentas', { cuaderno: 'Luis', cliente_id: clienteId, moneda: 'Pesos', prestamo: 100000 });
    assert.equal(falta.estado, 400);
    const r = await pedir<CuentaDetalle>('POST', '/api/cuentas', {
      cuaderno: 'Luis',
      cliente_id: clienteId,
      fecha_prestamo: '11/18/2026',
      moneda: 'Pesos',
      prestamo: 100000,
    });
    assert.equal(r.estado, 201);
    cuentaId = r.datos.id;
    assert.equal(r.datos.registro, 'Cliente de prueba 18/11/2026');
    assert.equal(r.datos.estado_prestamo, ACTIVO);
    assert.equal(r.datos.interes_auto, 12000);
    assert.equal(r.datos.cliente?.id, clienteId);
  });

  test('Agregar Pago: se vincula a la cuenta y el interés se calcula solo', async () => {
    const atrasado = await pedir<PagoFila>('POST', `/api/cuentas/${cuentaId}/pagos`, { fecha_pago: '12/17/2026', notas: '' });
    const hoy = await pedir<PagoFila>('POST', `/api/cuentas/${cuentaId}/pagos`, { fecha_pago: '12/18/2026', notas: 'vence hoy' });
    const pagado = await pedir<PagoFila>('POST', `/api/cuentas/${cuentaId}/pagos`, { fecha_pago: '10/18/2026' });
    for (const p of [atrasado, hoy, pagado]) {
      assert.equal(p.estado, 201);
      assert.equal(p.datos.cuenta_id, cuentaId);
      assert.equal(p.datos.interes, 12000);
    }
    assert.equal(atrasado.datos.estado_pago, 'Atrasado');
    assert.equal(atrasado.datos.notas, null);
    assert.equal(hoy.datos.estado_pago, 'Al día');
    assert.equal(hoy.datos.notas, 'vence hoy');
    const marcado = await pedir<PagoFila>('PATCH', `/api/pagos/${pagado.datos.id}`, { pagado: true });
    assert.equal(marcado.datos.estado_pago, 'Pagado');

    const c = (await pedir<CuentaDetalle>('GET', `/api/cuentas/${cuentaId}`)).datos;
    assert.equal(c.debe_intereses, 12000);
    assert.equal(c.suma_intereses_pagados, 12000);
    assert.deepEqual(
      c.pagos.map((p) => p.fecha_pago),
      ['2026-10-18', '2026-12-17', '2026-12-18'],
    );
    const k = (await pedir<ClienteDetalle>('GET', `/api/clientes/${clienteId}`)).datos;
    assert.equal(k.capital_prestado, 100000);
    assert.equal(k.intereses_sumados, 12000);
    assert.equal(k.total, 112000);
    assert.equal(k.kpi.capital_pesos, 100000);
  });

  test('editar la cuenta recalcula; cerrarla saca sus pagos de ⌛Pagos pendientes', async () => {
    const r = await pedir<CuentaDetalle>('PATCH', `/api/cuentas/${cuentaId}`, { prestamo: 50000 });
    assert.equal(r.datos.interes_auto, 6000);
    assert.equal(r.datos.debe_intereses, 6000);
    const antes = (await pedir<PagoFila[]>('GET', '/api/pagos?vista=pendientes')).datos.length;
    await pedir('PATCH', `/api/cuentas/${cuentaId}`, { estado_prestamo: CERRADO });
    const despues = (await pedir<PagoFila[]>('GET', '/api/pagos?vista=pendientes')).datos.length;
    assert.equal(antes - despues, 2);
    assert.equal((await pedir('PATCH', `/api/cuentas/${cuentaId}`, {})).estado, 400);
    assert.equal((await pedir('PATCH', `/api/cuentas/${cuentaId}`, { cliente_id: 99999999 })).estado, 400);
  });

  test('eliminar la cuenta elimina también sus pagos', async () => {
    const pagos = (await pedir<CuentaDetalle>('GET', `/api/cuentas/${cuentaId}`)).datos.pagos;
    assert.equal((await pedir('DELETE', `/api/cuentas/${cuentaId}`)).estado, 200);
    assert.equal((await pedir('GET', `/api/cuentas/${cuentaId}`)).estado, 404);
    for (const p of pagos) assert.equal((await pedir('GET', `/api/pagos/${p.id}`)).estado, 404);
    assert.equal((await pedir('GET', '/api/cuentas/abc')).estado, 404);
    assert.equal((await pedir('GET', '/api/no-existe')).estado, 404);
  });
});
