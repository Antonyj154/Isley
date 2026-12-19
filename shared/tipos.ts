// Tipos de las respuestas de la API (compartidos por servidor y cliente).
import type { Cuaderno, EstadoPago, EstadoPrestamo, Moneda } from './opciones';

export interface Usuario {
  id: number;
  usuario: string;
  nombre: string;
}

export interface ClienteFila {
  id: number;
  nombre: string;
  capital_prestado: number;
  intereses_sumados: number;
  total: number;
  n_cuentas: number;
}

export interface CuentaFila {
  id: number;
  cliente_id: number | null;
  cliente_nombre: string | null;
  registro: string;
  prestamo: number;
  fecha_prestamo: string;
  moneda: Moneda | null;
  cuaderno: Cuaderno | null;
  estado_prestamo: EstadoPrestamo | null;
  interes_auto: number;
  debe_intereses: number;
}

export interface PagoFila {
  id: number;
  cuenta_id: number | null;
  cliente_id: number | null;
  cliente_nombre: string | null;
  cuenta_registro: string;
  fecha_pago: string;
  pagado: boolean;
  notas: string | null;
  interes: number | null;
  estado_pago: EstadoPago;
  estado_prestamo: EstadoPrestamo | null;
  moneda: Moneda | null;
}

export interface KpiCliente {
  capital_pesos: number;
  intereses_pesos: number;
  capital_dolares: number;
  intereses_dolares: number;
}

export interface ClienteDetalle {
  id: number;
  nombre: string;
  capital_prestado: number;
  intereses_sumados: number;
  total: number;
  kpi: KpiCliente;
  cuentas: CuentaFila[];
}

export interface CuentaDetalle extends CuentaFila {
  cliente: { id: number; nombre: string; capital_prestado: number; cuentas: { id: number; registro: string }[] } | null;
  pagos: PagoFila[];
  suma_intereses_pagados: number;
}

export interface KpiCuaderno {
  cuaderno: Cuaderno;
  prestado: number;
  interes_mensual: number;
  deben_de_intereses: number;
}

export interface MesGrafico {
  mes: string; // aaaa-mm
  valores: Partial<Record<Cuaderno, number>>;
  total: number;
}

export interface TableroGeneral {
  kpis: KpiCuaderno[];
  meses: MesGrafico[];
}

export interface TableroCuaderno {
  prestado: number;
  suma: number;
  cuentas: CuentaFila[];
  dinamica: { cliente_id: number | null; nombre: string; n: number }[];
}
