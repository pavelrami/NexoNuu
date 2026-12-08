import test from 'node:test';
import assert from 'node:assert/strict';
import { diasNaturales, revisarDuracion, validarLenguasJornada, validarPersonasInteresadas } from '../src/lib/reglasJornada.js';

// Oaxaca usa UTC-6 todo el año (sin horario de verano desde 2022): 8:00 local = 14:00 UTC.
const local = (fecha, hora) => `${fecha}T${String(hora + 6).padStart(2, '0')}:00:00Z`;

test('RN-11: se aceptan 3 días naturales (lunes 8:00 a miércoles 20:00)', () => {
  assert.equal(diasNaturales(local('2099-03-02', 8), '2099-03-05T02:00:00Z'), 3); // miércoles 20:00 local = jueves 02:00 UTC
  assert.deepEqual(revisarDuracion(local('2099-03-02', 8), '2099-03-05T02:00:00Z'), { ok: true });
});

test('RN-11: se rechazan 4 días aunque sean menos de 72 horas (lunes 8:00 a jueves 7:00)', () => {
  const r = revisarDuracion(local('2099-03-02', 8), local('2099-03-05', 7));
  assert.equal(r.ok, false);
  assert.equal(r.status, 422);
  assert.equal(r.code, 'DURACION_JORNADA');
});

test('una jornada de un solo día cuenta 1 día; la de 7 días ya no se permite', () => {
  assert.equal(diasNaturales(local('2099-03-02', 9), local('2099-03-02', 14)), 1);
  assert.equal(revisarDuracion(local('2099-03-02', 9), local('2099-03-08', 14)).code, 'DURACION_JORNADA');
});

test('los días se cuentan en hora de Oaxaca, no en UTC', () => {
  // 23:00 del lunes en Oaxaca ya es martes en UTC; hasta el miércoles 10:00 son 3 días locales.
  assert.equal(diasNaturales('2099-03-03T05:00:00Z', local('2099-03-04', 10)), 3);
  assert.equal(diasNaturales('2099-03-03T05:00:00Z', local('2099-03-05', 10)), 4);
});

test('el término debe ser posterior al inicio', () => {
  assert.equal(revisarDuracion(local('2099-03-02', 10), local('2099-03-02', 9)).ok, false);
});

test('lenguas: de 0 a 6 combinaciones, variante opcional, sin repetir', () => {
  assert.deepEqual(validarLenguasJornada(undefined), { ok: true, value: [] });
  const una = validarLenguasJornada([{ lenguaId: '2', varianteId: '', prioridad: 'requerida' }]);
  assert.deepEqual(una.value, [{ lenguaId: '2', varianteId: null, prioridad: 'requerida' }]);
  const seis = Array.from({ length: 6 }, (_, i) => ({ lenguaId: String(i + 1), prioridad: 'deseable' }));
  assert.equal(validarLenguasJornada(seis).ok, true);
  assert.equal(validarLenguasJornada([...seis, { lenguaId: '7', prioridad: 'deseable' }]).ok, false);
  assert.equal(validarLenguasJornada([{ lenguaId: '2', prioridad: 'deseable' }, { lenguaId: '2', prioridad: 'requerida' }]).ok, false);
  assert.equal(validarLenguasJornada([{ lenguaId: '2', prioridad: 'obligatoria' }]).ok, false);
  assert.equal(validarLenguasJornada([{ lenguaId: 'x', prioridad: 'deseable' }]).ok, false);
  assert.equal(validarLenguasJornada('zapoteco').ok, false);
});

test('RF-26: personas interesadas es un entero de 0 o más, sin nombres', () => {
  assert.deepEqual(validarPersonasInteresadas(0), { ok: true, value: 0 });
  assert.equal(validarPersonasInteresadas(25).ok, true);
  assert.equal(validarPersonasInteresadas(-1).ok, false);
  assert.equal(validarPersonasInteresadas(2.5).ok, false);
  assert.equal(validarPersonasInteresadas('12').ok, false);
});
