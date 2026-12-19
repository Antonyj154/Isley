// Consultas SQL de lectura. Todo lo calculado sale de las vistas v_*.
// Se convierten tipos en SQL (::int, ::float8, ::text) para que pg y PGlite devuelvan lo mismo.
import type { Ejecutor } from './db';
import { ACTIVO } from '../shared/opciones';
import type {
  ClienteDetalle,
  ClienteFila,
  CuentaDetalle,
  CuentaFila,
  KpiCliente,
  KpiCuaderno,
  MesGrafico,
  PagoFila,
  TableroCuaderno,
  TableroGeneral,
} from '../shared/tipos';

export const COLS_CUENTA = `
  id::int as id, cliente_id::int as cliente_id, cliente_nombre, registro,
  prestamo::float8 as prestamo, fecha_prestamo::text as fecha_prestamo,
  moneda::text as moneda, cuaderno::text as cuaderno, estado_prestamo::text as estado_prestamo,
  interes_auto::float8 as interes_auto, debe_intereses::float8 as debe_intereses`;

export const COLS_PAGO = `
  id::int as id, cuenta_id::int as cuenta_id, cliente_id::int as cliente_id, cliente_nombre, cuenta_registro,
  fecha_pago::text as fecha_pago, pagado, notas, interes::float8 as interes, estado_pago,
  estado_prestamo::text as estado_prestamo, moneda::text as moneda`;

export async function hoy(db: Ejecutor): Promise<string> {
  const r = await db.query<{ hoy: string }>('select hoy_local()::text as hoy');
  return r.rows[0].hoy;
}

// ---------- Clientes ----------
export async function listarClientes(db: Ejecutor): Promise<ClienteFila[]> {
  const r = await db.query<ClienteFila>(`
    select id::int as id, nombre, capital_prestado::float8 as capital_prestado,
           intereses_sumados::float8 as intereses_sumados, total::float8 as total, n_cuentas::int as n_cuentas
      from v_clientes
     order by intereses_sumados desc, creado_en asc, id asc`);
  return r.rows;
}

export async function detalleCliente(db: Ejecutor, id: number): Promise<ClienteDetalle | null> {
  const c = await db.query<Omit<ClienteDetalle, 'kpi' | 'cuentas'>>(
    `select id::int as id, nombre, capital_prestado::float8 as capital_prestado,
            intereses_sumados::float8 as intereses_sumados, total::float8 as total
       from v_clientes where id = $1`,
    [id],
  );
  if (!c.rows[0]) return null;
  const k = await db.query<KpiCliente>(
    `select
       coalesce(sum(prestamo) filter (where estado_prestamo = $2::estado_prestamo and moneda = 'Pesos'), 0)::float8 as capital_pesos,
       coalesce(sum(debe_intereses) filter (where moneda = 'Pesos'), 0)::float8 as intereses_pesos,
       coalesce(sum(prestamo) filter (where estado_prestamo = $2::estado_prestamo and moneda = 'Dólares'), 0)::float8 as capital_dolares,
       coalesce(sum(debe_intereses) filter (where moneda = 'Dólares'), 0)::float8 as intereses_dolares
     from v_cuentas where cliente_id = $1`,
    [id, ACTIVO],
  );
  const cuentas = await db.query<CuentaFila>(
    `select ${COLS_CUENTA} from v_cuentas where cliente_id = $1 order by fecha_prestamo asc, id asc`,
    [id],
  );
  return { ...c.rows[0], kpi: k.rows[0], cuentas: cuentas.rows };
}

// ---------- Cuentas ----------
export type PestanaCuentas = 'activos' | 'cerrados' | 'todas';

export async function listarCuentas(db: Ejecutor, pestana: PestanaCuentas): Promise<CuentaFila[]> {
  const filtro =
    pestana === 'activos'
      ? `where estado_prestamo = '✅Prestamo Activo'`
      : pestana === 'cerrados'
        ? `where estado_prestamo = '💸Préstamo Cerrado'`
        : '';
  const r = await db.query<CuentaFila>(
    `select ${COLS_CUENTA} from v_cuentas ${filtro} order by fecha_prestamo desc, creado_en desc, id desc`,
  );
  return r.rows;
}

export async function detalleCuenta(db: Ejecutor, id: number): Promise<CuentaDetalle | null> {
  const c = await db.query<CuentaFila>(`select ${COLS_CUENTA} from v_cuentas where id = $1`, [id]);
  const cuenta = c.rows[0];
  if (!cuenta) return null;
  let cliente: CuentaDetalle['cliente'] = null;
  if (cuenta.cliente_id != null) {
    const k = await db.query<{ id: number; nombre: string; capital_prestado: number }>(
      'select id::int as id, nombre, capital_prestado::float8 as capital_prestado from v_clientes where id = $1',
      [cuenta.cliente_id],
    );
    const cs = await db.query<{ id: number; registro: string }>(
      'select id::int as id, registro from v_cuentas where cliente_id = $1 order by fecha_prestamo asc, id asc',
      [cuenta.cliente_id],
    );
    if (k.rows[0]) cliente = { ...k.rows[0], cuentas: cs.rows };
  }
  const pagos = await db.query<PagoFila>(
    `select ${COLS_PAGO} from v_pagos where cuenta_id = $1 order by fecha_pago asc, id asc`,
    [id],
  );
  const suma = pagos.rows.filter((p) => p.pagado).reduce((s, p) => s + (p.interes ?? 0), 0);
  return { ...cuenta, cliente, pagos: pagos.rows, suma_intereses_pagados: Math.round(suma * 100) / 100 };
}

// ---------- Pagos ----------
export type VistaPagos = 'atrasados' | 'pendientes' | 'todos';

/** Alcance fijo: solo pagos de préstamos ✅Prestamo Activo. */
export async function listarPagos(db: Ejecutor, vista: VistaPagos): Promise<PagoFila[]> {
  const estado =
    vista === 'atrasados'
      ? `and estado_pago = 'Atrasado'`
      : vista === 'pendientes'
        ? `and estado_pago in ('Atrasado', 'Al día')`
        : '';
  const r = await db.query<PagoFila>(
    `select ${COLS_PAGO} from v_pagos
      where estado_prestamo = '✅Prestamo Activo' ${estado}
      order by fecha_pago desc, creado_en asc, id asc`,
  );
  return r.rows;
}

export async function detallePago(db: Ejecutor, id: number): Promise<PagoFila | null> {
  const r = await db.query<PagoFila>(`select ${COLS_PAGO} from v_pagos where id = $1`, [id]);
  return r.rows[0] ?? null;
}

// ---------- Tablero ----------
export type MonedaTablero = 'Pesos' | 'Dólares' | 'todas';

export async function tableroGeneral(db: Ejecutor, moneda: MonedaTablero): Promise<TableroGeneral> {
  const kpis = await db.query<KpiCuaderno>(
    `select cuaderno::text as cuaderno,
            coalesce(sum(prestado), 0)::float8 as prestado,
            coalesce(sum(interes_mensual), 0)::float8 as interes_mensual,
            coalesce(sum(deben_de_intereses), 0)::float8 as deben_de_intereses
       from v_tablero_cuadernos
      where ($1 = 'todas' or moneda::text = $1) and cuaderno is not null
      group by cuaderno`,
    [moneda],
  );
  // Gráfico: suma de Préstamo por mes de Fecha Préstamo y cuaderno (todas las cuentas de la moneda).
  const filas = await db.query<{ mes: string; cuaderno: string | null; total: number }>(
    `select to_char(fecha_prestamo, 'YYYY-MM') as mes, cuaderno::text as cuaderno, sum(prestamo)::float8 as total
       from cuentas
      where ($1 = 'todas' or moneda::text = $1)
      group by 1, 2
      order by 1 desc`,
    [moneda],
  );
  const porMes = new Map<string, MesGrafico>();
  for (const f of filas.rows) {
    let m = porMes.get(f.mes);
    if (!m) porMes.set(f.mes, (m = { mes: f.mes, valores: {}, total: 0 }));
    if (f.cuaderno) m.valores[f.cuaderno as keyof MesGrafico['valores']] = f.total;
    m.total += f.total;
  }
  return { kpis: kpis.rows, meses: [...porMes.values()] };
}

export interface FiltrosCuaderno {
  moneda: string; // '' = cualquiera
  cuadernos: string[]; // vacío = todos
  estado: string; // '' = cualquiera
}

/** «Prestamos por cuaderno»: KPI, grilla y tabla dinámica respetan los tres filtros. */
export async function tableroCuaderno(db: Ejecutor, f: FiltrosCuaderno): Promise<TableroCuaderno> {
  const donde = `where ($1 = '' or moneda::text = $1)
      and ($2 = '' or cuaderno::text = any(string_to_array($2, '|')))
      and ($3 = '' or estado_prestamo::text = $3)`;
  const params = [f.moneda, f.cuadernos.join('|'), f.estado];
  const k = await db.query<{ prestado: number; suma: number }>(
    `select coalesce(sum(prestamo), 0)::float8 as prestado, coalesce(sum(interes_auto), 0)::float8 as suma
       from v_cuentas ${donde}`,
    params,
  );
  const cuentas = await db.query<CuentaFila>(
    `select ${COLS_CUENTA} from v_cuentas ${donde} order by prestamo desc, creado_en asc, id asc`,
    params,
  );
  const din = await db.query<{ cliente_id: number | null; nombre: string; n: number }>(
    `select cliente_id::int as cliente_id, coalesce(cliente_nombre, '') as nombre, count(*)::int as n
       from v_cuentas ${donde}
      group by cliente_id, cliente_nombre
      order by lower(coalesce(cliente_nombre, '')) asc, cliente_id asc`,
    params,
  );
  return { ...k.rows[0], cuentas: cuentas.rows, dinamica: din.rows };
}
