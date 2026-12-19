#!/usr/bin/env node
// Prueba la función de Vercel tal como se despliega: empaqueta server/handler.js,
// la importa con Node puro (sin tsx) a través de api/index.js y la sirve con http.
// Comprueba login, CSRF, cookie y rutas de varios segmentos vía /api?__ruta=...
// Usa PGlite en memoria: no toca ninguna base real.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const raiz = path.resolve(import.meta.dirname, '..');

const r = spawnSync(process.execPath, [path.join(raiz, 'scripts', 'empaquetar-api.mjs')], { cwd: raiz, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);

const clave = randomBytes(12).toString('base64url');
Object.assign(process.env, {
  DB_PATH: 'memoria',
  DATABASE_URL: '',
  ADMIN_USUARIO: 'prueba',
  ADMIN_CLAVE_INICIAL: clave,
  COOKIE_SECURE: 'false',
  NODE_ENV: 'production',
});

const { default: handler } = await import(pathToFileURL(path.join(raiz, 'api', 'index.js')).href);
const servidor = http.createServer((req, res) => handler(req, res));
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${servidor.address().port}`;

let cookie = '';
const respuestas = [];
async function pedir(metodo, ruta, cuerpo, { csrf = true } = {}) {
  const cab = {};
  if (cuerpo !== undefined) cab['content-type'] = 'application/json';
  if (csrf) cab['x-isley'] = '1';
  if (cookie) cab.cookie = cookie;
  const res = await fetch(base + ruta, { method: metodo, headers: cab, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  const texto = await res.text();
  respuestas.push(texto);
  return { estado: res.status, datos: texto ? JSON.parse(texto) : null, cabeceras: res.headers };
}

let fallos = 0;
async function paso(nombre, fn) {
  try {
    await fn();
    console.log(`  ✔ ${nombre}`);
  } catch (e) {
    fallos++;
    console.error(`  ✖ ${nombre}\n    ${e.message}`);
  }
}

console.log('\nFunción empaquetada (server/handler.js) con Node puro:');
await paso('GET /api?__ruta=salud → 200', async () => {
  assert.equal((await pedir('GET', '/api?__ruta=salud')).estado, 200);
});
await paso('sin sesión → 401', async () => {
  assert.equal((await pedir('GET', '/api?__ruta=clientes')).estado, 401);
});
await paso('POST sin cabecera X-Isley → 403', async () => {
  assert.equal((await pedir('POST', '/api?__ruta=auth/login', { usuario: 'prueba', clave }, { csrf: false })).estado, 403);
});
await paso('login (ruta de 2 segmentos) → 200 con cookie HttpOnly', async () => {
  const r = await pedir('POST', '/api?__ruta=auth/login', { usuario: 'prueba', clave });
  assert.equal(r.estado, 200);
  const sc = r.cabeceras.get('set-cookie') ?? '';
  assert.match(sc, /isley_sesion=/);
  assert.match(sc, /HttpOnly/i);
  cookie = /isley_sesion=[^;]*/.exec(sc)[0];
});
await paso('GET /api?__ruta=auth/yo → usuario', async () => {
  const r = await pedir('GET', '/api?__ruta=auth/yo');
  assert.equal(r.estado, 200);
  assert.equal(r.datos.usuario.usuario, 'prueba');
});
let id = 0;
await paso('POST /api?__ruta=clientes → 201', async () => {
  const r = await pedir('POST', '/api?__ruta=clientes', { nombre: 'Prueba función' });
  assert.equal(r.estado, 201);
  id = r.datos.id;
});
await paso('GET /api?__ruta=clientes/<id> (varios segmentos) → 200', async () => {
  const r = await pedir('GET', `/api?__ruta=clientes/${id}`);
  assert.equal(r.estado, 200);
  assert.equal(r.datos.nombre, 'Prueba función');
});
await paso('consulta extra conservada: /api?__ruta=cuentas&pestana=todas', async () => {
  const r = await pedir('GET', '/api?__ruta=cuentas&pestana=todas');
  assert.equal(r.estado, 200);
  assert.ok(Array.isArray(r.datos));
});
await paso('GET /api?__ruta=tablero/cuaderno&moneda=Pesos → 200', async () => {
  assert.equal((await pedir('GET', '/api?__ruta=tablero/cuaderno&moneda=Pesos')).estado, 200);
});
await paso('ruta desconocida → 404 JSON', async () => {
  const r = await pedir('GET', '/api?__ruta=no/existe');
  assert.equal(r.estado, 404);
  assert.ok(r.datos.error);
});
await paso('ninguna respuesta contiene la clave inicial', async () => {
  assert.ok(!respuestas.some((t) => t.includes(clave)));
});

servidor.close();
if (fallos) {
  console.error(`\n${fallos} comprobación(es) fallaron.`);
  process.exit(1);
}
console.log('\nOK: la función de Vercel funciona con Node puro.');
process.exit(0);
