import test from 'node:test';
import assert from 'node:assert/strict';
import { decidirAcceso } from '../src/lib/accesoCuenta.js';

const base = { estado: 'activo', correoVerificado: true, roles: [], tipoRegistro: 'institucion', vinculos: [] };

test('RN-14: institución pendiente responde 403 INSTITUCION_EN_REVISION', () => {
  const r = decidirAcceso({ ...base, vinculos: [{ vinculo: 'pendiente', verificacion: 'pendiente' }] });
  assert.deepEqual([r.ok, r.status, r.code], [false, 403, 'INSTITUCION_EN_REVISION']);
});
test('RN-16: institución rechazada o revocada responde 403 INSTITUCION_SIN_ACCESO', () => {
  assert.equal(decidirAcceso({ ...base, vinculos: [{ vinculo: 'revocado', verificacion: 'rechazada' }] }).code, 'INSTITUCION_SIN_ACCESO');
  assert.equal(decidirAcceso({ ...base, vinculos: [] }).code, 'INSTITUCION_SIN_ACCESO');
});
test('una cuenta de voluntariado sin rol responde CUENTA_SIN_ROL (denegar por defecto)', () => {
  assert.equal(decidirAcceso({ ...base, tipoRegistro: 'voluntariado' }).code, 'CUENTA_SIN_ROL');
});
test('el correo sin confirmar se revisa antes que la institución', () => {
  assert.equal(decidirAcceso({ ...base, correoVerificado: false, vinculos: [{ vinculo: 'pendiente', verificacion: 'pendiente' }] }).code, 'CORREO_PENDIENTE');
  assert.equal(decidirAcceso({ ...base, estado: 'bloqueado', roles: ['voluntario'] }).code, 'CUENTA_BLOQUEADA');
});
test('con un rol válido la cuenta entra', () => {
  for (const rol of ['voluntario', 'representante', 'administrador', 'revisor_contenido']) {
    assert.equal(decidirAcceso({ ...base, roles: [rol] }).ok, true);
  }
  assert.equal(decidirAcceso({ ...base, roles: ['inventado'] }).ok, false);
});
