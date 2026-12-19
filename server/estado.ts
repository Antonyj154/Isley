// Inicialización perezosa por instancia: conectar, aplicar migraciones y crear el admin.
// Se hace en el primer uso de cada instancia (no hay procesos permanentes).
import type { Config } from './config';
import { crearDb, type Db } from './db';
import { aplicarMigraciones, type Migracion } from './migraciones';
import { asegurarAdmin } from './auth';
import { ZONA_POR_DEFECTO } from '../shared/reglas';

export async function inicializarDb(cfg: Config, migraciones: Migracion[] | (() => Migracion[]), dbDada?: Db): Promise<Db> {
  const db = dbDada ?? (await crearDb(cfg));
  const lista = typeof migraciones === 'function' ? migraciones() : migraciones;
  const aplicadas = await aplicarMigraciones(db, lista);
  if (aplicadas.length) console.log(`[db] migraciones aplicadas: ${aplicadas.join(', ')}`);
  await asegurarAdmin(db, cfg);
  if (cfg.zonaHoraria !== ZONA_POR_DEFECTO) {
    console.warn(
      `[db] ZONA_HORARIA=${cfg.zonaHoraria} se ignora: «hoy» se calcula en la base con hoy_local() (${ZONA_POR_DEFECTO}).`,
    );
  }
  return db;
}

/** Devuelve una función que inicializa una sola vez (y reintenta si falló). */
export function inicializadorUnico(fn: () => Promise<Db>): () => Promise<Db> {
  let promesa: Promise<Db> | null = null;
  return () => {
    promesa ??= fn().catch((e) => {
      promesa = null;
      throw e;
    });
    return promesa;
  };
}
