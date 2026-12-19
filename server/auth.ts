// Inicio de sesión propio: usuarios con clave bcrypt, sesiones con token aleatorio guardado como hash.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import type { Config } from './config';
import type { Db, Ejecutor } from './db';
import type { Usuario } from '../shared/tipos';

export const NOMBRE_COOKIE = 'isley_sesion';
export const CABECERA_CSRF = 'x-isley';
const COSTE_BCRYPT = 10;
// Hash de una clave cualquiera: se usa para que un usuario inexistente tarde lo mismo.
let hashFalso: string | null = null;
function obtenerHashFalso(): string {
  hashFalso ??= bcrypt.hashSync(crypto.randomBytes(12).toString('hex'), COSTE_BCRYPT);
  return hashFalso;
}

export function hashClave(clave: string): Promise<string> {
  return bcrypt.hash(clave, COSTE_BCRYPT);
}

export function verificarClave(clave: string, hash: string): Promise<boolean> {
  return bcrypt.compare(clave, hash);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function crearSesion(db: Ejecutor, usuarioId: number, horas: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.query(
    `insert into sesiones (token_hash, usuario_id, expira_en) values ($1, $2, now() + make_interval(hours => $3::int))`,
    [hashToken(token), usuarioId, horas],
  );
  return token;
}

export async function usuarioDeToken(db: Ejecutor, token: string | undefined): Promise<Usuario | null> {
  if (!token) return null;
  const r = await db.query<Usuario>(
    `select u.id::int as id, u.usuario, u.nombre
       from sesiones s join usuarios u on u.id = s.usuario_id
      where s.token_hash = $1 and s.expira_en > now() and u.activo`,
    [hashToken(token)],
  );
  return r.rows[0] ?? null;
}

export async function borrarSesion(db: Ejecutor, token: string | undefined): Promise<void> {
  if (!token) return;
  await db.query('delete from sesiones where token_hash = $1', [hashToken(token)]);
}

/** Comprueba usuario y clave. Devuelve el usuario o null. */
export async function autenticar(db: Ejecutor, usuario: string, clave: string): Promise<Usuario | null> {
  const r = await db.query<Usuario & { clave_hash: string; activo: boolean }>(
    'select id::int as id, usuario, nombre, clave_hash, activo from usuarios where lower(usuario) = lower($1)',
    [usuario],
  );
  const u = r.rows[0];
  const ok = await verificarClave(clave, u?.clave_hash ?? obtenerHashFalso());
  if (!u || !ok || !u.activo) return null;
  return { id: u.id, usuario: u.usuario, nombre: u.nombre };
}

/** Si no hay ningún usuario, crea el administrador desde las variables de entorno. */
export async function asegurarAdmin(db: Db, cfg: Pick<Config, 'adminUsuario' | 'adminClaveInicial'>): Promise<void> {
  const n = await db.query<{ n: number }>('select count(*)::int as n from usuarios');
  if (n.rows[0].n > 0) return;
  let clave = cfg.adminClaveInicial;
  if (!clave) {
    clave = crypto.randomBytes(9).toString('base64url');
    console.warn(
      `[auth] No hay usuarios y falta ADMIN_CLAVE_INICIAL. Se creó «${cfg.adminUsuario}» con esta clave temporal: ${clave}  (cámbiala al entrar)`,
    );
  }
  await db.query(
    `insert into usuarios (usuario, nombre, clave_hash) values ($1, $2, $3) on conflict (usuario) do nothing`,
    [cfg.adminUsuario, cfg.adminUsuario, await hashClave(clave)],
  );
}

// ---------- Cookies ----------
export function leerCookie(req: Request, nombre: string): string | undefined {
  const cab = req.headers.cookie;
  if (!cab) return undefined;
  for (const parte of cab.split(';')) {
    const i = parte.indexOf('=');
    if (i < 0) continue;
    if (parte.slice(0, i).trim() === nombre) {
      try {
        return decodeURIComponent(parte.slice(i + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function cookieSesion(token: string, horas: number, secure: boolean): string {
  return [
    `${NOMBRE_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.round(horas * 3600)}`,
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

export function cookieBorrada(secure: boolean): string {
  return [`${NOMBRE_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; ');
}

// ---------- Límite de intentos (en memoria, por instancia) ----------
export class LimiteIntentos {
  private fallos = new Map<string, { n: number; desde: number; bloqueadoHasta: number }>();
  constructor(
    private maxFallos = 5,
    private ventanaMs = 15 * 60_000,
    private bloqueoMs = 15 * 60_000,
  ) {}

  bloqueado(clave: string, ahora = Date.now()): number {
    const f = this.fallos.get(clave);
    if (!f) return 0;
    if (f.bloqueadoHasta > ahora) return Math.ceil((f.bloqueadoHasta - ahora) / 1000);
    return 0;
  }

  fallo(clave: string, ahora = Date.now()): void {
    const f = this.fallos.get(clave);
    if (!f || ahora - f.desde > this.ventanaMs) {
      this.fallos.set(clave, { n: 1, desde: ahora, bloqueadoHasta: 0 });
    } else {
      f.n += 1;
      if (f.n >= this.maxFallos) f.bloqueadoHasta = ahora + this.bloqueoMs;
    }
    if (this.fallos.size > 10_000) this.fallos.clear();
  }

  exito(clave: string): void {
    this.fallos.delete(clave);
  }
}

// ---------- Middlewares ----------
/** CSRF: toda petición que no sea GET/HEAD/OPTIONS debe traer la cabecera X-Isley: 1. */
export function exigirCabeceraCsrf(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get(CABECERA_CSRF) !== '1') {
    res.status(403).json({ error: 'Petición rechazada (falta la cabecera X-Isley).' });
    return;
  }
  next();
}
