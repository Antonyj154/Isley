// Formatos de pantalla (§3.4).

const miles = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Entero con comas de miles: 2775 → "2,775". */
export function numero(n: number): string {
  return miles.format(Math.round(n));
}

/** Dinero: $ delante, comas de miles, sin decimales, redondeado al entero más cercano. */
export function dinero(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  const r = Math.round(Math.abs(v)) * Math.sign(v);
  return (r < 0 ? '-$' : '$') + miles.format(Math.abs(r));
}

/** Solo la parte numérica del dinero (para KPI con el $ más pequeño). */
export function dineroSinSimbolo(n: number | null | undefined): string {
  return dinero(n).replace('$', '');
}

function partes(iso: string | null | undefined): [number, number, number] | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Fecha de grillas y paneles: m/d/aaaa sin ceros (2026-12-09 → 12/9/2026). */
export function fechaMDA(iso: string | null | undefined): string {
  const p = partes(iso);
  return p ? `${p[1]}/${p[2]}/${p[0]}` : '';
}

/** Fecha del Registro: dd/mm/aaaa (2023-03-01 → 01/03/2023). */
export function fechaDMA(iso: string | null | undefined): string {
  const p = partes(iso);
  return p ? `${String(p[2]).padStart(2, '0')}/${String(p[1]).padStart(2, '0')}/${p[0]}` : '';
}

/** Registro = nombre del cliente + espacio + fecha del préstamo dd/mm/aaaa. */
export function registro(nombreCliente: string | null | undefined, fechaPrestamo: string | null | undefined): string {
  return `${nombreCliente ?? ''} ${fechaDMA(fechaPrestamo)}`.trim();
}

/** Interpreta m/d/aaaa (o aaaa-mm-dd) y devuelve aaaa-mm-dd, o null si no es válida. */
export function leerFechaMDA(texto: string): string | null {
  const t = texto.trim();
  let a: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  const mda = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (iso) [a, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (mda) [m, d, a] = [Number(mda[1]), Number(mda[2]), Number(mda[3])];
  else return null;
  const f = new Date(Date.UTC(a, m - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
export const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** «Dic 2026» a partir de aaaa-mm. */
export function mesCorto(aaaamm: string): string {
  const [a, m] = aaaamm.split('-').map(Number);
  return `${MESES_CORTOS[m - 1]} ${a}`;
}
