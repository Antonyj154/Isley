// Listas desplegables de Airtable: valores exactos, en orden, y sus colores (§2 y §3.3).

export const MONEDAS = ['Pesos', 'Dólares'] as const;
export type Moneda = (typeof MONEDAS)[number];

export const CUADERNOS = ['Isley', 'Antony', 'Luis', 'Antony y Gabriela', 'Yordan'] as const;
export type Cuaderno = (typeof CUADERNOS)[number];

export const ACTIVO = '✅Prestamo Activo';
export const CERRADO = '💸Préstamo Cerrado';
export const SUSPENDIDO = '⌛Préstamo Suspendido';
export const ESTADOS_PRESTAMO = [ACTIVO, CERRADO, SUSPENDIDO] as const;
export type EstadoPrestamo = (typeof ESTADOS_PRESTAMO)[number];

export const ESTADOS_PAGO = ['Atrasado', 'Al día', 'Pagado'] as const;
export type EstadoPago = (typeof ESTADOS_PAGO)[number];

export interface ColorPildora {
  fondo: string;
  texto: string;
}

const BLANCO = '#FFFFFF';
const OSCURO = '#1D1F25';

export const COLORES: Record<string, ColorPildora> = {
  // Moneda
  Pesos: { fondo: '#D54401', texto: BLANCO },
  Dólares: { fondo: '#048A0E', texto: BLANCO },
  // 📒Cuaderno
  Isley: { fondo: '#DD04A8', texto: BLANCO },
  Antony: { fondo: '#166EE1', texto: BLANCO },
  Luis: { fondo: '#048A0E', texto: BLANCO },
  'Antony y Gabriela': { fondo: '#FFBA05', texto: OSCURO },
  Yordan: { fondo: '#41454D', texto: BLANCO },
  // Estado Prestamo
  [ACTIVO]: { fondo: '#048A0E', texto: BLANCO },
  [CERRADO]: { fondo: '#41454D', texto: BLANCO },
  [SUSPENDIDO]: { fondo: '#146CE0', texto: BLANCO },
  // Estado de pago
  Atrasado: { fondo: '#DC043B', texto: BLANCO },
  'Al día': { fondo: '#39CAFF', texto: OSCURO },
  Pagado: { fondo: '#048A0E', texto: BLANCO },
};

export const COLOR_VINCULO: ColorPildora = { fondo: '#E9EEF9', texto: OSCURO };

/** Fila de KPI del 📊Tablero: orden, etiqueta corta, fondo claro y texto oscuro (§5.5). */
export const FILAS_TABLERO: { cuaderno: Cuaderno; etiqueta: string; fondo: string; texto: string; borde: string }[] = [
  { cuaderno: 'Antony', etiqueta: 'Antony', fondo: '#F1F5FF', texto: '#0D52AC', borde: '#C9D8F5' },
  { cuaderno: 'Isley', etiqueta: 'Isley', fondo: '#FFF1FF', texto: '#AB0A83', borde: '#F3C9EC' },
  { cuaderno: 'Luis', etiqueta: 'Luis', fondo: '#E6FCE8', texto: '#006400', borde: '#B9E8BE' },
  { cuaderno: 'Antony y Gabriela', etiqueta: 'AyG', fondo: '#FFF6DD', texto: '#AF6002', borde: '#F5DEA6' },
  { cuaderno: 'Yordan', etiqueta: 'Yordan', fondo: '#F2F4F8', texto: '#41454D', borde: '#D5D9E0' },
];

export function colorDe(valor: string | null | undefined): ColorPildora | null {
  if (!valor) return null;
  return COLORES[valor] ?? null;
}
