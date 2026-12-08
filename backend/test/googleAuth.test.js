import test from 'node:test';
import assert from 'node:assert/strict';
import { leerIdToken, rutaSegura } from '../src/lib/googleAuth.js';
const cid = 'cliente.apps.googleusercontent.com';
const firmar = (payload) => ['e30', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'firma'].join('.');
const base = { iss: 'https://accounts.google.com', aud: cid, exp: Math.floor(Date.now() / 1000) + 600, sub: '1234567890', email: 'Persona@Gmail.com', email_verified: true, name: 'Persona' };
test('acepta un id_token valido de Google', () => {
  assert.deepEqual(leerIdToken(firmar(base), { clientId: cid }), { sub: '1234567890', email: 'Persona@Gmail.com', name: 'Persona' });
});
test('rechaza emisor, audiencia, vencimiento o correo sin verificar', () => {
  assert.throws(() => leerIdToken(firmar({ ...base, iss: 'https://otro.com' }), { clientId: cid }));
  assert.throws(() => leerIdToken(firmar({ ...base, aud: 'otro' }), { clientId: cid }));
  assert.throws(() => leerIdToken(firmar({ ...base, exp: 10 }), { clientId: cid }));
  assert.throws(() => leerIdToken(firmar({ ...base, email_verified: false }), { clientId: cid }));
  assert.throws(() => leerIdToken('no.es.jwt.valido', { clientId: cid }));
});
test('solo redirige a rutas internas', () => {
  assert.equal(rutaSegura('/jornadas/3'), '/jornadas/3');
  assert.equal(rutaSegura('//evil.com'), '/mi-espacio');
  assert.equal(rutaSegura('https://evil.com'), '/mi-espacio');
  assert.equal(rutaSegura('/api/auth/logout'), '/mi-espacio');
  assert.equal(rutaSegura('/\\evil.com'), '/mi-espacio');
});

// RN-14 con dobles de prueba: no hace falta una cuenta real de Google.
import { decidirGoogle } from '../src/lib/googleAuth.js';
import { decidirAcceso } from '../src/lib/accesoCuenta.js';
const revisar = (u) => decidirAcceso({ estado: u.estado, correoVerificado: u.correoVerificado, roles: u.roles, tipoRegistro: u.tipo_registro, vinculos: u.vinculos });
test('Google no crea cuentas: sin cuenta se manda al registro', () => {
  assert.deepEqual(decidirGoogle({ usuario: null, sub: '1', revisarAcceso: revisar }), { accion: 'registro' });
});
test('Google rechaza a una institución pendiente sin tocar la cuenta', () => {
  const pendiente = { estado: 'activo', google_sub: null, correo_verificado_en: null, tipo_registro: 'institucion', roles: [], vinculos: [{ vinculo: 'pendiente', verificacion: 'pendiente' }] };
  assert.deepEqual(decidirGoogle({ usuario: pendiente, sub: '1', revisarAcceso: revisar }), { accion: 'rechazar', code: 'INSTITUCION_EN_REVISION' });
  const revocada = { ...pendiente, vinculos: [{ vinculo: 'revocado', verificacion: 'rechazada' }] };
  assert.equal(decidirGoogle({ usuario: revocada, sub: '1', revisarAcceso: revisar }).code, 'INSTITUCION_SIN_ACCESO');
});
test('Google deja entrar a una cuenta con rol y marca el correo como verificado', () => {
  const v = { estado: 'activo', google_sub: null, correo_verificado_en: null, tipo_registro: 'voluntariado', roles: ['voluntario'], vinculos: [] };
  assert.deepEqual(decidirGoogle({ usuario: v, sub: '1', revisarAcceso: revisar }), { accion: 'entrar', verificarCorreo: true, vincular: true });
  assert.equal(decidirGoogle({ usuario: { ...v, google_sub: '2' }, sub: '1', revisarAcceso: revisar }).code, 'GOOGLE_OTRA_CUENTA');
  assert.equal(decidirGoogle({ usuario: { ...v, estado: 'bloqueado' }, sub: '1', revisarAcceso: revisar }).code, 'CUENTA_BLOQUEADA');
});
