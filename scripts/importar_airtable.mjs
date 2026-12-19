#!/usr/bin/env node
// Importa los CSV exportados de Airtable.
// Uso: DATABASE_URL=postgres://... node scripts/importar_airtable.mjs <carpeta_csv> [--reemplazar]
// Sin DATABASE_URL usa PGlite local (DB_PATH, por defecto ./data/pglite): detén `npm run dev` antes.
// Aplica las migraciones pendientes antes de importar. Idempotente (upsert por airtable_id).
import path from 'node:path';
import { abrirDb, aplicarMigraciones, cargarEnv } from './lib/conexion.mjs';
import { importar } from './lib/importar.mjs';

cargarEnv();
const args = process.argv.slice(2);
const reemplazar = args.includes('--reemplazar');
const dir = args.find((a) => !a.startsWith('--'));
if (!dir) {
  console.error('Indica la carpeta con clientes.csv, cuentas.csv y pagos.csv');
  process.exit(1);
}

const db = await abrirDb();
try {
  console.log(`Base: ${db.tipo === 'postgres' ? 'Postgres (DATABASE_URL)' : `PGlite (${process.env.DB_PATH || './data/pglite'})`}`);
  const aplicadas = await aplicarMigraciones(db);
  if (aplicadas.length) console.log('Migraciones aplicadas:', aplicadas.join(', '));
  const tot = await importar(db, path.resolve(dir), { reemplazar });
  console.log('Importado:', tot);
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await db.cerrar();
}
