#!/usr/bin/env node
// Crea un usuario (o le cambia la clave con --actualizar). No hay registro público.
// Uso:
//   DATABASE_URL=... node scripts/crear-usuario.mjs <usuario> [--nombre="Nombre"] [--clave=...] [--actualizar]
// Si no pasas --clave (ni la variable CLAVE), se pide por consola.
import readline from 'node:readline/promises';
import bcrypt from 'bcryptjs';
import { abrirDb, aplicarMigraciones, cargarEnv } from './lib/conexion.mjs';

cargarEnv();
const args = process.argv.slice(2);
const opcion = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const usuario = args.find((a) => !a.startsWith('--'));
if (!usuario) {
  console.error('Uso: node scripts/crear-usuario.mjs <usuario> [--nombre="Nombre"] [--clave=...] [--actualizar]');
  process.exit(1);
}
const nombre = opcion('nombre') ?? usuario;
let clave = opcion('clave') ?? process.env.CLAVE;
if (!clave) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  clave = await rl.question(`Clave para «${usuario}» (mínimo 8 caracteres): `);
  rl.close();
}
if (!clave || clave.length < 8) {
  console.error('La clave debe tener al menos 8 caracteres.');
  process.exit(1);
}

const db = await abrirDb();
try {
  await aplicarMigraciones(db);
  const hash = await bcrypt.hash(clave, 10);
  if (args.includes('--actualizar')) {
    const r = await db.query('update usuarios set clave_hash = $1, activo = true where lower(usuario) = lower($2) returning id', [
      hash,
      usuario,
    ]);
    console.log(r.rows.length ? `Clave actualizada para «${usuario}».` : `No existe el usuario «${usuario}».`);
    if (!r.rows.length) process.exitCode = 1;
  } else {
    const r = await db.query(
      'insert into usuarios (usuario, nombre, clave_hash) values ($1, $2, $3) on conflict (usuario) do nothing returning id',
      [usuario, nombre, hash],
    );
    console.log(r.rows.length ? `Usuario «${usuario}» creado.` : `Ya existe «${usuario}». Usa --actualizar para cambiar su clave.`);
    if (!r.rows.length) process.exitCode = 1;
  }
} finally {
  await db.cerrar();
}
