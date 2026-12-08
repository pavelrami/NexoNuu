import test from 'node:test';
import assert from 'node:assert/strict';
import { validarCurp, huellaCurp, fechaNacimiento, edadCumplida } from '../src/lib/curp.js';

// CURP ficticias (XEXA…): formato y dígito verificador correctos, pero no son de ninguna persona.
const ADULTA = 'XEXA900215HOCMRN09';
const HOY = '2026-12-08';

test('CURP: acepta formato y dígito correctos de una persona adulta', () => {
  assert.deepEqual(validarCurp(ADULTA, HOY), { ok: true, curp: ADULTA });
  assert.equal(validarCurp(' xexa900215hocmrn09 ', HOY).ok, true, 'ignora espacios y minúsculas');
});

test('CURP: rechaza formato, dígito y fechas imposibles', () => {
  assert.equal(validarCurp('', HOY).ok, false);
  assert.equal(validarCurp('XEXA900215HOCMRN0', HOY).ok, false, '17 caracteres');
  assert.equal(validarCurp('XEXA900215HOCMRN08', HOY).ok, false, 'dígito verificador equivocado');
  assert.equal(validarCurp('XEXA900215HZZMRN09', HOY).ok, false, 'entidad que no existe');
  assert.equal(fechaNacimiento('XEXA900231HOCMRN00'), null, '31 de febrero');
});

test('CURP: exige 18 años cumplidos en la fecha de hoy', () => {
  assert.equal(validarCurp('XEXA080610HOCMRNA2', HOY).ok, true, 'cumplió 18 en junio de 2026');
  assert.equal(validarCurp('XEXA081210HOCMRNA4', HOY).ok, false, 'cumple 18 el 10 de diciembre');
  assert.equal(validarCurp('XEXA100215MOCMRNA1', HOY).ok, false, 'nacida en 2010');
  assert.equal(edadCumplida({ anio: 2008, mes: 12, dia: 8 }, HOY), 18, 'el mismo día cuenta');
});

test('CURP: la huella no contiene la CURP y depende de la clave', () => {
  const h = huellaCurp(ADULTA, 'clave-a');
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.ok(!h.includes('XEXA'));
  assert.equal(huellaCurp(' xexa900215hocmrn09', 'clave-a'), h, 'misma CURP escrita distinto, misma huella');
  assert.notEqual(huellaCurp(ADULTA, 'clave-b'), h);
  assert.throws(() => huellaCurp(ADULTA, ''));
});

test('Nombre completo: pide nombre y al menos un apellido', async () => {
  const { esNombreCompleto } = await import('../src/lib/curp.js');
  assert.equal(esNombreCompleto('Ana López'), true);
  assert.equal(esNombreCompleto('  María José   Ruiz  '), true);
  assert.equal(esNombreCompleto('Ana'), false);
  assert.equal(esNombreCompleto('Ana L.'), false, 'una inicial no es apellido');
  assert.equal(esNombreCompleto(42), false);
});
