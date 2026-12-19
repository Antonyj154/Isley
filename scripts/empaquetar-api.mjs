#!/usr/bin/env node
// Empaqueta server/vercel.ts en server/handler.js (lo importa api/index.js en Vercel)
// e incrusta migraciones/*.sql en el módulo virtual «migraciones-embebidas».
// Falla si alguna migración no quedó incluida o si el paquete contiene PGlite.
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';

const raiz = process.cwd();
const dirMig = path.join(raiz, 'migraciones');
const archivos = fs
  .readdirSync(dirMig)
  .filter((f) => f.endsWith('.sql'))
  .sort();
const invalidos = archivos.filter((f) => !/^\d{4}_[\w-]+\.sql$/.test(f));
if (invalidos.length) {
  console.error(`✗ Migraciones con nombre no válido (NNNN_descripcion.sql): ${invalidos.join(', ')}`);
  process.exit(1);
}
const migraciones = archivos.map((nombre) => ({ nombre, sql: fs.readFileSync(path.join(dirMig, nombre), 'utf8') }));

const pluginMigraciones = {
  name: 'migraciones-embebidas',
  setup(build) {
    build.onResolve({ filter: /^migraciones-embebidas$/ }, () => ({ path: 'migraciones-embebidas', namespace: 'migraciones' }));
    build.onLoad({ filter: /.*/, namespace: 'migraciones' }, () => ({
      contents: `export default ${JSON.stringify(migraciones)};`,
      loader: 'js',
    }));
  },
};

const salida = path.join(raiz, 'server', 'handler.js');
const resultado = await esbuild.build({
  entryPoints: [path.join(raiz, 'server', 'vercel.ts')],
  outfile: salida,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  external: ['@electric-sql/pglite'],
  plugins: [pluginMigraciones],
  metafile: true,
  legalComments: 'none',
  logLevel: 'warning',
  banner: { js: '// Archivo generado por scripts/empaquetar-api.mjs. No editar.' },
});

const errores = [];
const entradas = Object.keys(resultado.metafile.inputs);
if (entradas.some((e) => e.includes('@electric-sql') || e.toLowerCase().includes('pglite'))) {
  errores.push('el paquete contiene PGlite');
}
const codigo = fs.readFileSync(salida, 'utf8');
if (/class\s+PGlite\b/.test(codigo) || codigo.includes('pglite.wasm')) errores.push('el paquete contiene código de PGlite');
for (const m of migraciones) {
  if (!codigo.includes(JSON.stringify(m.nombre))) errores.push(`falta la migración ${m.nombre} en el paquete`);
}
if (!migraciones.length) errores.push('no hay migraciones');

if (errores.length) {
  console.error(`✗ empaquetar-api: ${errores.join('; ')}`);
  process.exit(1);
}
const kb = (fs.statSync(salida).size / 1024).toFixed(1);
console.log(`✓ server/handler.js (${kb} KB) con ${migraciones.length} migraciones: ${archivos.join(', ')}`);
