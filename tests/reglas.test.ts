// Reglas de negocio y formatos (sin base de datos).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { debeDeIntereses, estadoPago, fechaEnZona, hoyLocal, interesAuto, redondear2 } from '../shared/reglas';
import { dinero, dineroSinSimbolo, fechaDMA, fechaMDA, leerFechaMDA, mesCorto, numero, registro } from '../shared/formato';

test('dinero: $ con separador de miles y sin decimales', () => {
  assert.equal(dinero(1234567), '$1,234,567');
  assert.equal(dinero(0), '$0');
  assert.equal(dinero(17760.4), '$17,760');
  assert.equal(dinero(2.5), '$3');
  assert.equal(dinero(null), '$0');
  assert.equal(dineroSinSimbolo(60199500), '60,199,500');
  assert.equal(numero(2775), '2,775');
});

test('fechas: m/d/aaaa en grillas y dd/mm/aaaa en Registro', () => {
  assert.equal(fechaMDA('2026-12-09'), '12/9/2026');
  assert.equal(fechaMDA('2026-01-05'), '1/5/2026');
  assert.equal(fechaDMA('2026-12-09'), '09/12/2026');
  assert.equal(registro('manolo', '2026-12-09'), 'manolo 09/12/2026');
  assert.equal(mesCorto('2026-12'), 'Dic 2026');
});

test('leerFechaMDA acepta m/d/aaaa y aaaa-mm-dd y rechaza fechas imposibles', () => {
  assert.equal(leerFechaMDA('12/18/2026'), '2026-12-18');
  assert.equal(leerFechaMDA('1/5/2027'), '2027-01-05');
  assert.equal(leerFechaMDA('2026-02-28'), '2026-02-28');
  assert.equal(leerFechaMDA('2/30/2026'), null);
  assert.equal(leerFechaMDA('13/1/2026'), null);
  assert.equal(leerFechaMDA('hola'), null);
});

test('🤖InterésAuto = Préstamo × 12 %, redondeado a 2 decimales', () => {
  assert.equal(interesAuto(100000), 12000);
  assert.equal(interesAuto(148000), 17760);
  assert.equal(interesAuto(62), 7.44);
  assert.equal(interesAuto(0.05), 0.01);
  assert.equal(redondear2(1.005), 1.01);
});

test('Estado de pago: Pagado / Atrasado / Al día (vence hoy = Al día)', () => {
  const hoy = '2026-12-18';
  assert.equal(estadoPago(true, '2026-12-01', hoy), 'Pagado');
  assert.equal(estadoPago(false, '2026-12-17', hoy), 'Atrasado');
  assert.equal(estadoPago(false, '2026-12-18', hoy), 'Al día');
  assert.equal(estadoPago(false, '2027-01-18', hoy), 'Al día');
});

test('Debe de Intereses = interés × pagos atrasados sin pagar', () => {
  const hoy = '2026-12-18';
  const pagos = [
    { pagado: false, fecha_pago: '2026-10-18' },
    { pagado: false, fecha_pago: '2026-11-18' },
    { pagado: true, fecha_pago: '2026-09-18' },
    { pagado: false, fecha_pago: '2026-12-18' },
  ];
  assert.equal(debeDeIntereses(pagos, 12000, hoy), 24000);
});

test('«hoy» usa la zona de Ecuador (UTC-5): el día cambia a las 05:00 UTC', () => {
  assert.equal(hoyLocal(new Date('2026-12-19T04:59:59Z')), '2026-12-18');
  assert.equal(hoyLocal(new Date('2026-12-19T05:00:00Z')), '2026-12-19');
  assert.equal(fechaEnZona(new Date('2026-01-01T03:00:00Z'), 'America/Guayaquil'), '2025-12-31');
});
