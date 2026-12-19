// Servidor local (desarrollo con `npm run dev` y producción local con `npm start`).
// Sirve la API y, si existe dist/, también la aplicación compilada.
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { crearApp } from './app';
import { leerConfig } from './config';
import { inicializadorUnico, inicializarDb } from './estado';
import { leerMigracionesDeDisco } from './migraciones';

// Carga .env si existe (sin dependencias).
const archivoEnv = path.resolve(process.cwd(), '.env');
if (fs.existsSync(archivoEnv)) {
  for (const linea of fs.readFileSync(archivoEnv, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(linea);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const cfg = leerConfig();
const obtenerDb = inicializadorUnico(() => inicializarDb(cfg, () => leerMigracionesDeDisco()));
const app = crearApp({ cfg, obtenerDb });

const dist = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  const raiz = express();
  raiz.use(app);
  raiz.use(express.static(dist, { index: false }));
  raiz.get('/{*resto}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  iniciar(raiz);
} else {
  iniciar(app);
}

function iniciar(servidor: express.Express) {
  const puerto = Number(process.env.PORT) || 3001;
  servidor.listen(puerto, () => {
    console.log(`[isley] API en http://localhost:${puerto}  (base: ${cfg.databaseUrl ? 'Postgres' : `PGlite ${cfg.dbPath}`})`);
    obtenerDb().catch((e) => console.error('[isley] no se pudo inicializar la base:', e));
  });
}
