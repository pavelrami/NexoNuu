import test from 'node:test';
import assert from 'node:assert/strict';
import { AVISO_VERSION, aceptacionesPendientes, validarAceptacionesRegistro } from '../src/lib/aceptaciones.js';

test('RN-27: el registro sin aceptar el aviso se rechaza', () => {
  assert.equal(validarAceptacionesRegistro({ mayorEdad: true }).ok, false);
  assert.equal(validarAceptacionesRegistro({ aceptaAviso: 'true', mayorEdad: true }).ok, false);
  assert.equal(validarAceptacionesRegistro({ aceptaAviso: true, mayorEdad: true }).ok, true);
});
// Incremento I: la edad ya no es una casilla; se comprueba con la CURP (test/curp.test.js).
test('RN-19: la casilla de edad ya no decide; basta el aviso aceptado', () => {
  assert.equal(validarAceptacionesRegistro({ aceptaAviso: true }).ok, true);
  assert.equal(validarAceptacionesRegistro({ aceptaAviso: true, mayorEdad: false }).ok, true);
});
test('cuentas anteriores: se sabe qué falta aceptar', () => {
  const antigua = aceptacionesPendientes({ roles: ['voluntario'], tipoRegistro: 'voluntariado' });
  assert.deepEqual(antigua, { aviso: true, edad: true, completas: false });
  const al_dia = aceptacionesPendientes({ roles: ['voluntario'], avisoVersion: AVISO_VERSION, mayorEdadEn: '2026-12-08' });
  assert.equal(al_dia.completas, true);
  // Un aviso con otra versión vuelve a pedir la aceptación.
  assert.equal(aceptacionesPendientes({ roles: ['voluntario'], avisoVersion: 'vieja', mayorEdadEn: '2026-12-08' }).aviso, true);
  // A un representante no se le pide la edad.
  assert.equal(aceptacionesPendientes({ roles: ['representante'], tipoRegistro: 'institucion', avisoVersion: AVISO_VERSION }).completas, true);
});
