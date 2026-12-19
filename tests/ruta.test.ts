// Reconstrucción de la ruta tras el rewrite de Vercel (/api/(.*) → /api?__ruta=$1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restaurarRuta } from '../server/ruta';

test('rutas de un segmento y de varios segmentos', () => {
  assert.equal(restaurarRuta('/api?__ruta=clientes'), '/api/clientes');
  assert.equal(restaurarRuta('/api?__ruta=clientes/5'), '/api/clientes/5');
  assert.equal(restaurarRuta('/api?__ruta=auth/login'), '/api/auth/login');
  assert.equal(restaurarRuta('/api?__ruta=cuentas%2F12%2Fpagos'), '/api/cuentas/12/pagos');
  assert.equal(restaurarRuta('/api?__ruta=tablero/cuaderno'), '/api/tablero/cuaderno');
});

test('conserva el resto de la consulta', () => {
  assert.equal(restaurarRuta('/api?__ruta=cuentas&pestana=cerrados'), '/api/cuentas?pestana=cerrados');
  const r = restaurarRuta('/api?moneda=D%C3%B3lares&__ruta=tablero');
  assert.equal(new URL(r, 'http://x').pathname, '/api/tablero');
  assert.equal(new URL(r, 'http://x').searchParams.get('moneda'), 'Dólares');
});

test('ignora segmentos peligrosos o vacíos', () => {
  assert.equal(restaurarRuta('/api?__ruta=../../etc/passwd'), '/api/etc/passwd');
  assert.equal(restaurarRuta('/api?__ruta=clientes//5/./'), '/api/clientes/5');
});

test('sin __ruta deja la URL igual', () => {
  assert.equal(restaurarRuta('/api/clientes?x=1'), '/api/clientes?x=1');
  assert.equal(restaurarRuta(undefined), '/');
});

test('quita /index o /index.js que añade Vercel al invocar api/index.js', () => {
  assert.equal(restaurarRuta('/api/index?__ruta=salud'), '/api/salud');
  assert.equal(restaurarRuta('/api/index.js?__ruta=auth/login'), '/api/auth/login');
});

test('no duplica la ruta si Vercel conserva el pathname original junto a __ruta', () => {
  assert.equal(restaurarRuta('/api/salud?__ruta=salud'), '/api/salud');
  assert.equal(restaurarRuta('/api/auth/login?__ruta=auth/login'), '/api/auth/login');
});
