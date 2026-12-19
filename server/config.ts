// Lectura centralizada de variables de entorno.
import { ZONA_POR_DEFECTO } from '../shared/reglas';

function vacio(v: string | undefined): boolean {
  return v === undefined || v.trim() === '';
}

export interface Config {
  databaseUrl: string | null;
  sslCa: string | null;
  ssl: boolean;
  poolMax: number;
  dbPath: string;
  adminUsuario: string;
  adminClaveInicial: string | null;
  sesionHoras: number;
  cookieSecure: boolean;
  trustProxy: number | false;
  produccion: boolean;
  zonaHoraria: string;
}

export function leerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const produccion = env.NODE_ENV === 'production';
  const enVercel = !vacio(env.VERCEL);
  const poolMax = vacio(env.DATABASE_POOL_MAX)
    ? enVercel
      ? 1
      : 5
    : Math.max(1, Number(env.DATABASE_POOL_MAX) || 1);
  const trust = vacio(env.TRUST_PROXY) ? (produccion || enVercel ? 1 : false) : Number(env.TRUST_PROXY);
  return {
    databaseUrl: vacio(env.DATABASE_URL) ? null : env.DATABASE_URL!.trim(),
    sslCa: vacio(env.DATABASE_SSL_CA) ? null : env.DATABASE_SSL_CA!.replace(/\\n/g, '\n'),
    ssl: env.DATABASE_SSL?.trim().toLowerCase() !== 'false',
    poolMax,
    dbPath: vacio(env.DB_PATH) ? './data/pglite' : env.DB_PATH!.trim(),
    adminUsuario: vacio(env.ADMIN_USUARIO) ? 'admin' : env.ADMIN_USUARIO!.trim(),
    adminClaveInicial: vacio(env.ADMIN_CLAVE_INICIAL) ? null : env.ADMIN_CLAVE_INICIAL!,
    sesionHoras: Math.max(1, Number(env.SESION_HORAS) || 12),
    cookieSecure: vacio(env.COOKIE_SECURE) ? produccion || enVercel : env.COOKIE_SECURE!.trim().toLowerCase() !== 'false',
    trustProxy: Number.isFinite(trust as number) ? (trust as number) : false,
    produccion,
    zonaHoraria: vacio(env.ZONA_HORARIA) ? ZONA_POR_DEFECTO : env.ZONA_HORARIA!.trim(),
  };
}
