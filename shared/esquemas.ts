// Validación de las peticiones de la API (zod). La usan el servidor y el cliente.
import { z } from 'zod';
import { CUADERNOS, ESTADOS_PRESTAMO, MONEDAS } from './opciones';
import { leerFechaMDA } from './formato';

const fecha = z
  .string()
  .trim()
  .refine((s) => leerFechaMDA(s) !== null, 'Fecha no válida')
  .transform((s) => leerFechaMDA(s) as string);

const monto = z.coerce.number().finite().min(0, 'El monto no puede ser negativo').max(999_999_999_999);
const id = z.coerce.number().int().positive();

export const esquemaLogin = z.object({
  usuario: z.string().trim().min(1).max(100),
  clave: z.string().min(1).max(200),
});

export const esquemaCambiarClave = z.object({
  clave_actual: z.string().min(1).max(200),
  clave_nueva: z.string().min(8, 'La clave nueva debe tener al menos 8 caracteres').max(200),
});

export const esquemaCrearCliente = z.object({
  nombre: z.string().max(500).refine((s) => s.trim() !== '', 'Completa al menos un campo para añadir este cliente.'),
});

export const esquemaEditarCliente = z.object({
  nombre: z.string().max(500),
});

export const esquemaCrearCuenta = z.object({
  cuaderno: z.enum(CUADERNOS),
  cliente_id: id,
  fecha_prestamo: fecha,
  moneda: z.enum(MONEDAS),
  prestamo: monto,
});

export const esquemaEditarCuenta = z
  .object({
    estado_prestamo: z.enum(ESTADOS_PRESTAMO),
    cliente_id: id.nullable(),
    fecha_prestamo: fecha,
    cuaderno: z.enum(CUADERNOS),
    moneda: z.enum(MONEDAS),
    prestamo: monto,
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, 'No hay cambios');

export const esquemaCrearPago = z.object({
  fecha_pago: fecha,
  notas: z.string().max(10_000).optional().nullable(),
});

export const esquemaEditarPago = z
  .object({
    fecha_pago: fecha,
    pagado: z.boolean(),
    notas: z.string().max(10_000).nullable(),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, 'No hay cambios');

export type CrearCuenta = z.infer<typeof esquemaCrearCuenta>;
export type EditarCuenta = z.infer<typeof esquemaEditarCuenta>;
