import test from 'node:test';
import assert from 'node:assert/strict';
import { canPublish, draftCanEdit, evaluateLifecycle, validateLifecycleAction, validateDraftEdit } from '../src/lib/jornadaLifecycle.js';
const opciones = { demo: true };
const jornada = { estado: 'publicada', es_demo: true, inicio: '2099-10-01T10:00:00Z', fin: '2099-10-02T10:00:00Z' };
test('jornadas DEMO solo con modo demo; jornadas reales siempre gestionables', () => {
  assert.equal(evaluateLifecycle({ jornada, accion: 'cerrar', pendientes: 0, aceptadas: 1, opciones: { demo: false } }).ok, false);
  assert.equal(evaluateLifecycle({ jornada: { ...jornada, es_demo: false }, accion: 'cerrar', pendientes: 0, aceptadas: 1, opciones: { demo: false } }).ok, true);
});
test('publicar solo borradores futuros', () => {
  assert.equal(canPublish({ ...jornada, estado: 'borrador', es_demo: false }), true);
  assert.equal(canPublish({ ...jornada, estado: 'borrador' }), false);
  assert.equal(canPublish({ ...jornada, estado: 'borrador' }, opciones), true);
  assert.equal(canPublish({ ...jornada, es_demo: false }), false);
  assert.equal(canPublish({ ...jornada, estado: 'borrador', es_demo: false, inicio: '2020-01-01T00:00:00Z' }), false);
});
test('cerrar convocatoria sin pendientes preserva aceptaciones', () => {
  assert.deepEqual(evaluateLifecycle({ jornada, accion: 'cerrar', pendientes: 0, aceptadas: 1, opciones }), { ok: true, estado: 'cerrada', postulacionesHabilitadas: false });
  assert.equal(evaluateLifecycle({ jornada, accion: 'cerrar', pendientes: 1, aceptadas: 0, opciones }).ok, false);
});
test('cancelacion impide dejar personas aceptadas o pendientes sin resolver', () => {
  assert.equal(evaluateLifecycle({ jornada, accion: 'cancelar', pendientes: 1, aceptadas: 0, opciones }).ok, false);
  assert.equal(evaluateLifecycle({ jornada, accion: 'cancelar', pendientes: 0, aceptadas: 1, opciones }).ok, false);
  assert.equal(evaluateLifecycle({ jornada, accion: 'cancelar', pendientes: 0, aceptadas: 0, opciones }).estado, 'cancelada');
});
test('finalizacion solo despues del termino y luego del cierre', () => {
  assert.equal(evaluateLifecycle({ jornada: { ...jornada, estado: 'cerrada' }, accion: 'finalizar', pendientes: 0, aceptadas: 1, opciones }).ok, false);
  assert.equal(evaluateLifecycle({ jornada: { ...jornada, estado: 'cerrada' }, accion: 'finalizar', pendientes: 0, aceptadas: 1, now: Date.parse('2100-01-01T00:00:00Z'), opciones }).estado, 'finalizada');
});
test('motivos y acciones se validan', () => {
  assert.equal(validateLifecycleAction({ accion: 'cerrar', motivo: 'Cierre de prueba a peticion del representante.' }).ok, true);
  assert.equal(validateLifecycleAction({ accion: 'borrar', motivo: 'Texto suficientemente largo' }).ok, false);
  assert.equal(validateLifecycleAction({ accion: 'cancelar', motivo: 'no' }).ok, false);
});
test('edicion solo de borradores futuros', () => {
  assert.equal(draftCanEdit({ ...jornada, estado: 'borrador' }, opciones), true);
  assert.equal(draftCanEdit(jornada, opciones), false);
  const future = '2099-10-01T10:00:00Z';
  const valid = validateDraftEdit({ titulo: 'Jornada DEMO educacion', descripcion: 'Descripcion suficientemente extensa para las pruebas de plataforma.', comunidadId: '3', cupo: 20, inicio: future, fin: '2099-10-02T10:00:00Z' });
  assert.equal(valid.ok, true);
});

test('situacionJornada: solo es próxima lo que también ve el público', async () => {
  const { situacionJornada } = await import('../src/lib/jornadaLifecycle.js');
  const ahora = Date.parse('2026-12-08T12:00:00Z');
  const base = { estado: 'publicada', verificada: true, inicio: '2026-12-17T15:00:00Z', fin: '2026-12-19T23:00:00Z' };
  assert.equal(situacionJornada(base, ahora), 'proxima');
  assert.equal(situacionJornada({ ...base, estado: 'cancelada' }, ahora), 'cancelada');
  assert.equal(situacionJornada({ ...base, verificada: false }, ahora), 'no_disponible');
  assert.equal(situacionJornada({ ...base, inicio: '2026-12-07T15:00:00Z' }, ahora), 'en_curso');
  assert.equal(situacionJornada({ ...base, inicio: '2026-11-27T15:00:00Z', fin: '2026-11-27T20:00:00Z' }, ahora), 'terminada');
  assert.equal(situacionJornada({ ...base, estado: 'finalizada' }, ahora), 'terminada');
});
