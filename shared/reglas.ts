// Reglas de cálculo (§2.3 de la especificación). La base de datos las aplica en sus vistas;
// estas funciones son el mismo cálculo en TypeScript (para la interfaz y los tests).
import type { EstadoPago } from './opciones';

export const ZONA_POR_DEFECTO = 'America/Guayaquil';
export const TASA_MENSUAL = 0.12;

/** Redondea a 2 decimales (lo que guarda la base: round(prestamo * 0.12, 2)). */
export function redondear2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** 🤖InterésAuto = Préstamo × 0,12. */
export function interesAuto(prestamo: number): number {
  return redondear2(prestamo * TASA_MENSUAL);
}

/** Fecha (aaaa-mm-dd) de un instante en una zona horaria. */
export function fechaEnZona(instante: Date, zona: string = ZONA_POR_DEFECTO): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instante);
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? '';
  return `${v('year')}-${v('month')}-${v('day')}`;
}

/** hoy_local: fecha de hoy en America/Guayaquil (UTC-5). */
export function hoyLocal(ahora: Date = new Date(), zona: string = ZONA_POR_DEFECTO): string {
  return fechaEnZona(ahora, zona);
}

/**
 * Estado de pago: Pagado si la casilla está marcada; si no, Atrasado si hoy > fecha de pago;
 * si no (vence hoy o después), Al día. Fechas en texto ISO aaaa-mm-dd.
 */
export function estadoPago(pagado: boolean, fechaPago: string, hoy: string): EstadoPago {
  if (pagado) return 'Pagado';
  return hoy > fechaPago ? 'Atrasado' : 'Al día';
}

/** Debe de Intereses: suma del interés de los pagos sin pagar y Atrasados. */
export function debeDeIntereses(pagos: { pagado: boolean; fecha_pago: string }[], interes: number, hoy: string): number {
  return redondear2(
    pagos.filter((p) => !p.pagado && estadoPago(p.pagado, p.fecha_pago, hoy) === 'Atrasado').length * interes,
  );
}
