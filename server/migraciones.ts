// Aplica las migraciones de migraciones/*.sql en orden, cada una en su transacción,
// y las registra en isley_migraciones. Seguro con varias instancias a la vez:
// usa un advisory lock de TRANSACCIÓN (permitido en el modo transacción del pooler).
import fs from 'node:fs';
import path from 'node:path';
import type { Db } from './db';

export interface Migracion {
  nombre: string;
  sql: string;
}

const PATRON = /^\d{4}_[\w-]+\.sql$/;
const CLAVE_BLOQUEO = 7245011;

export function leerMigracionesDeDisco(dir: string = path.resolve(process.cwd(), 'migraciones')): Migracion[] {
  return fs
    .readdirSync(dir)
    .filter((f) => PATRON.test(f))
    .sort()
    .map((nombre) => ({ nombre, sql: fs.readFileSync(path.join(dir, nombre), 'utf8') }));
}

export async function aplicarMigraciones(db: Db, migraciones: Migracion[]): Promise<string[]> {
  const ordenadas = [...migraciones].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const existeTabla = await db.query<{ t: string | null }>("select to_regclass('public.isley_migraciones') as t");
  if (!existeTabla.rows[0]?.t) {
    await db.exec(`
      create table if not exists isley_migraciones (
        nombre      text primary key,
        aplicada_en timestamptz not null default now()
      );
      alter table isley_migraciones enable row level security;
    `);
  }
  const aplicadas: string[] = [];
  for (const m of ordenadas) {
    const hecha = await db.query('select 1 from isley_migraciones where nombre = $1', [m.nombre]);
    if (hecha.rows.length) continue;
    const aplicada = await db.transaccion(async (tx) => {
      await tx.query('select pg_advisory_xact_lock($1)', [CLAVE_BLOQUEO]);
      const otra = await tx.query('select 1 from isley_migraciones where nombre = $1', [m.nombre]);
      if (otra.rows.length) return false;
      await tx.exec(m.sql);
      await tx.query('insert into isley_migraciones (nombre) values ($1) on conflict (nombre) do nothing', [m.nombre]);
      return true;
    });
    if (aplicada) aplicadas.push(m.nombre);
  }
  return aplicadas;
}
