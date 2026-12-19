// Conexión a la base para los scripts (importador, crear usuario).
// Con DATABASE_URL usa Postgres (pg); sin ella, PGlite en DB_PATH (por defecto ./data/pglite).
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

/** Carga .env de la raíz del proyecto si existe (sin pisar variables ya definidas). */
export function cargarEnv(archivo = path.resolve(process.cwd(), '.env')) {
  if (!fs.existsSync(archivo)) return;
  for (const linea of fs.readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(linea);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function limpiarUrl(url) {
  try {
    const u = new URL(url);
    u.searchParams.delete('sslmode');
    u.searchParams.delete('sslrootcert');
    return u.toString();
  } catch {
    return url;
  }
}

/** Abre la base. Devuelve { tipo, query, exec, transaccion, cerrar }. */
export async function abrirDb(env = process.env) {
  const url = (env.DATABASE_URL ?? '').trim();
  if (url) {
    const usarSsl = (env.DATABASE_SSL ?? '').trim().toLowerCase() !== 'false';
    const ca = (env.DATABASE_SSL_CA ?? '').trim() ? env.DATABASE_SSL_CA.replace(/\\n/g, '\n') : null;
    const client = new pg.Client({
      connectionString: limpiarUrl(url),
      ssl: !usarSsl ? false : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
    });
    await client.connect();
    const ej = {
      query: (sql, params) => client.query(sql, params),
      exec: async (sql) => {
        await client.query(sql);
      },
    };
    return {
      tipo: 'postgres',
      ...ej,
      async transaccion(fn) {
        await client.query('begin');
        try {
          const r = await fn(ej);
          await client.query('commit');
          return r;
        } catch (e) {
          await client.query('rollback').catch(() => {});
          throw e;
        }
      },
      cerrar: () => client.end(),
    };
  }
  const ruta = (env.DB_PATH ?? '').trim() || './data/pglite';
  const { PGlite } = await import('@electric-sql/pglite');
  let db;
  if (ruta === 'memoria') db = new PGlite();
  else {
    fs.mkdirSync(path.resolve(ruta), { recursive: true });
    db = new PGlite(path.resolve(ruta));
  }
  await db.waitReady;
  const ejDe = (c) => ({
    query: (sql, params) => c.query(sql, params),
    exec: async (sql) => {
      await c.exec(sql);
    },
  });
  return {
    tipo: 'pglite',
    ...ejDe(db),
    transaccion: (fn) => db.transaction((tx) => fn(ejDe(tx))),
    cerrar: () => db.close(),
  };
}

/** Aplica migraciones/*.sql pendientes (misma tabla de control que el servidor). */
export async function aplicarMigraciones(db, dir = path.resolve(process.cwd(), 'migraciones')) {
  const existeTabla = await db.query("select to_regclass('public.isley_migraciones') as t");
  if (!existeTabla.rows[0]?.t) {
    await db.exec(`
      create table if not exists isley_migraciones (
        nombre      text primary key,
        aplicada_en timestamptz not null default now()
      );
      alter table isley_migraciones enable row level security;
    `);
  }
  const archivos = fs
    .readdirSync(dir)
    .filter((f) => /^\d{4}_[\w-]+\.sql$/.test(f))
    .sort();
  const aplicadas = [];
  for (const nombre of archivos) {
    const ya = await db.query('select 1 from isley_migraciones where nombre = $1', [nombre]);
    if (ya.rows.length) continue;
    const sql = fs.readFileSync(path.join(dir, nombre), 'utf8');
    await db.transaccion(async (tx) => {
      await tx.query('select pg_advisory_xact_lock($1)', [7245011]);
      const otra = await tx.query('select 1 from isley_migraciones where nombre = $1', [nombre]);
      if (otra.rows.length) return;
      await tx.exec(sql);
      await tx.query('insert into isley_migraciones (nombre) values ($1) on conflict (nombre) do nothing', [nombre]);
      aplicadas.push(nombre);
    });
  }
  return aplicadas;
}
