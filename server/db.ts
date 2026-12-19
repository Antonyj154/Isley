// Acceso a datos: Postgres (Supabase, vía pooler) con `pg`, o PGlite en desarrollo y tests.
// Compatible con el modo transacción del pooler: sin SET de sesión, sin LISTEN/NOTIFY,
// sin advisory locks de sesión ni prepared statements con nombre.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import type { Config } from './config';

export interface Ejecutor {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  /** Ejecuta un script con varias sentencias (sin parámetros). */
  exec(sql: string): Promise<void>;
}

export interface Db extends Ejecutor {
  tipo: 'postgres' | 'pglite';
  transaccion<T>(fn: (tx: Ejecutor) => Promise<T>): Promise<T>;
  cerrar(): Promise<void>;
}

/** Quita sslmode de la URL: el SSL se configura aquí (con o sin verificación de CA). */
export function limpiarUrl(url: string): string {
  try {
    const u = new URL(url);
    u.searchParams.delete('sslmode');
    u.searchParams.delete('sslrootcert');
    return u.toString();
  } catch {
    return url;
  }
}

export function crearDbPostgres(url: string, cfg: Pick<Config, 'ssl' | 'sslCa' | 'poolMax'>): Db {
  const ssl = !cfg.ssl ? false : cfg.sslCa ? { ca: cfg.sslCa, rejectUnauthorized: true } : { rejectUnauthorized: false };
  const pool = new pg.Pool({
    connectionString: limpiarUrl(url),
    ssl,
    max: cfg.poolMax,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
  });
  pool.on('error', (e) => console.error('[db] error en conexión inactiva:', e.message));
  const ejecutorDe = (c: pg.Pool | pg.PoolClient): Ejecutor => ({
    async query(sql, params) {
      const r = await c.query(sql, params as unknown[] | undefined);
      return { rows: r.rows };
    },
    async exec(sql) {
      await c.query(sql);
    },
  });
  const base = ejecutorDe(pool);
  return {
    tipo: 'postgres',
    ...base,
    async transaccion(fn) {
      const cliente = await pool.connect();
      try {
        await cliente.query('begin');
        const r = await fn(ejecutorDe(cliente));
        await cliente.query('commit');
        return r;
      } catch (e) {
        await cliente.query('rollback').catch(() => {});
        throw e;
      } finally {
        cliente.release();
      }
    },
    async cerrar() {
      await pool.end();
    },
  };
}

export async function crearDbPglite(ruta: string): Promise<Db> {
  // Import dinámico: PGlite solo existe en desarrollo/tests y nunca entra en el paquete de Vercel.
  const modulo = '@electric-sql/pglite';
  const { PGlite } = (await import(/* @vite-ignore */ modulo)) as typeof import('@electric-sql/pglite');
  let db: InstanceType<typeof PGlite>;
  if (ruta === 'memoria' || ruta === ':memory:') {
    db = new PGlite();
  } else {
    const abs = path.resolve(ruta);
    fs.mkdirSync(abs, { recursive: true });
    db = new PGlite(abs);
  }
  await db.waitReady;
  type Tx = { query: (s: string, p?: unknown[]) => Promise<{ rows: unknown[] }>; exec: (s: string) => Promise<unknown> };
  const ejecutorDe = (c: Tx): Ejecutor => ({
    async query<T>(sql: string, params?: unknown[]) {
      const r = await c.query(sql, params);
      return { rows: r.rows as T[] };
    },
    async exec(sql: string) {
      await c.exec(sql);
    },
  });
  return {
    tipo: 'pglite',
    ...ejecutorDe(db as unknown as Tx),
    async transaccion(fn) {
      return db.transaction(async (tx) => fn(ejecutorDe(tx as unknown as Tx)));
    },
    async cerrar() {
      await db.close();
    },
  };
}

export async function crearDb(cfg: Config): Promise<Db> {
  if (cfg.databaseUrl) return crearDbPostgres(cfg.databaseUrl, cfg);
  return crearDbPglite(cfg.dbPath);
}
