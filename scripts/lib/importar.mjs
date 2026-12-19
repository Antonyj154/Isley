// Núcleo del importador de Airtable (lo usan scripts/importar_airtable.mjs y los tests).
// Adaptado del importador de referencia: mismo orden (clientes → cuentas → pagos), upsert por
// airtable_id y vínculos resueltos por airtable_id. Inserta por lotes para ir rápido por el pooler.
import fs from 'node:fs';
import path from 'node:path';

/** Lee un CSV UTF-8 (RFC 4180: comillas, comillas dobles escapadas, saltos dentro de campos). */
export function leerCsv(file) {
  const txt = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const filas = [];
  let fila = [],
    campo = '',
    q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) {
      if (ch === '"') {
        if (txt[i + 1] === '"') {
          campo += '"';
          i++;
        } else q = false;
      } else campo += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      fila.push(campo);
      campo = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && txt[i + 1] === '\n') i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = '';
    } else campo += ch;
  }
  if (campo !== '' || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }
  const [cab, ...resto] = filas.filter((f) => f.length > 1 || f[0] !== '');
  if (!cab) return [];
  return resto.map((f) => Object.fromEntries(cab.map((c, i) => [c.trim(), f[i] ?? ''])));
}

function lotes(arr, n = 500) {
  const r = [];
  for (let i = 0; i < arr.length; i += n) r.push(arr.slice(i, i + n));
  return r;
}

const SQL_CLIENTES = `
  insert into clientes (airtable_id, nombre, creado_en)
  select x.airtable_id, coalesce(x.nombre, ''), coalesce(nullif(x.creado_en, '')::timestamptz, now())
    from json_to_recordset($1::json) as x(airtable_id text, nombre text, creado_en text)
  on conflict (airtable_id) do update set nombre = excluded.nombre, creado_en = excluded.creado_en`;

const SQL_CUENTAS = `
  insert into cuentas (airtable_id, cliente_id, prestamo, fecha_prestamo, moneda, cuaderno, estado_prestamo, creado_en)
  select x.airtable_id, cl.id, x.prestamo::numeric, x.fecha_prestamo::date,
         nullif(x.moneda, '')::moneda, nullif(x.cuaderno, '')::cuaderno, nullif(x.estado_prestamo, '')::estado_prestamo,
         coalesce(nullif(x.creado_en, '')::timestamptz, now())
    from json_to_recordset($1::json) as x(airtable_id text, cliente_airtable_id text, prestamo text, fecha_prestamo text,
                                         moneda text, cuaderno text, estado_prestamo text, creado_en text)
    left join clientes cl on cl.airtable_id = nullif(x.cliente_airtable_id, '')
  on conflict (airtable_id) do update set cliente_id = excluded.cliente_id, prestamo = excluded.prestamo,
     fecha_prestamo = excluded.fecha_prestamo, moneda = excluded.moneda, cuaderno = excluded.cuaderno,
     estado_prestamo = excluded.estado_prestamo, creado_en = excluded.creado_en`;

const SQL_PAGOS = `
  insert into pagos_mensuales (airtable_id, cuenta_id, fecha_pago, pagado, notas, creado_en)
  select x.airtable_id, c.id, x.fecha_pago::date, coalesce(lower(x.pagado) = 'true', false), nullif(x.notas, ''),
         coalesce(nullif(x.creado_en, '')::timestamptz, now())
    from json_to_recordset($1::json) as x(airtable_id text, cuenta_airtable_id text, fecha_pago text, pagado text,
                                         notas text, creado_en text)
    left join cuentas c on c.airtable_id = nullif(x.cuenta_airtable_id, '')
  on conflict (airtable_id) do update set cuenta_id = excluded.cuenta_id, fecha_pago = excluded.fecha_pago,
     pagado = excluded.pagado, notas = excluded.notas, creado_en = excluded.creado_en`;

/**
 * Importa clientes.csv, cuentas.csv y pagos.csv de `dir`.
 * `db` debe tener transaccion(fn) y query(sql, params). Con reemplazar=true vacía antes
 * clientes, cuentas y pagos (nunca usuarios). Devuelve los totales.
 */
export async function importar(db, dir, { reemplazar = false } = {}) {
  for (const f of ['clientes.csv', 'cuentas.csv', 'pagos.csv']) {
    if (!fs.existsSync(path.join(dir, f))) throw new Error(`Falta ${f} en ${dir}`);
  }
  const clientes = leerCsv(path.join(dir, 'clientes.csv'));
  const cuentas = leerCsv(path.join(dir, 'cuentas.csv'));
  const pagos = leerCsv(path.join(dir, 'pagos.csv'));
  for (const [n, filas] of [
    ['clientes', clientes],
    ['cuentas', cuentas],
    ['pagos', pagos],
  ]) {
    const sinId = filas.filter((f) => !f.airtable_id);
    if (sinId.length) throw new Error(`${n}.csv tiene ${sinId.length} filas sin airtable_id`);
  }

  await db.transaccion(async (tx) => {
    if (reemplazar) await tx.query('truncate pagos_mensuales, cuentas, clientes restart identity cascade');
    for (const l of lotes(clientes)) await tx.query(SQL_CLIENTES, [JSON.stringify(l)]);
    for (const l of lotes(cuentas)) await tx.query(SQL_CUENTAS, [JSON.stringify(l)]);
    for (const l of lotes(pagos)) await tx.query(SQL_PAGOS, [JSON.stringify(l)]);
  });

  const r = await db.query(`select
      (select count(*) from clientes)::int as clientes,
      (select count(*) from cuentas)::int as cuentas,
      (select count(*) from pagos_mensuales)::int as pagos,
      (select count(*) from pagos_mensuales where cuenta_id is null)::int as pagos_sin_cuenta,
      (select count(*) from cuentas where moneda is null)::int as cuentas_sin_moneda`);
  return r.rows[0];
}
