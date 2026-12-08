import test from 'node:test';
import assert from 'node:assert/strict';
import { prioridad, esPrioritario, revisarMunicipio } from '../src/lib/municipioPrioritario.js';

// Tasas del Censo 2020 citadas en el prompt (sección 7). La estatal se pasa como dato, no se fija en el código.
const ESTATAL = 11.8;

test('RN-13: Coicoyán de las Flores (42.7 %) es de prioridad muy alta', () => {
  assert.equal(prioridad(42.7, ESTATAL), 'muy_alta');
});

test('RN-13: Mixistlán de la Reforma (18.7 %) es de prioridad alta', () => {
  assert.equal(prioridad(18.7, ESTATAL), 'alta');
});

test('RN-13: Oaxaca de Juárez (2.68 %) no es prioritario', () => {
  assert.equal(prioridad(2.68, ESTATAL), 'sin_prioridad');
  assert.equal(revisarMunicipio({ municipio_id: '1', tasa: '2.68', tasa_estatal: '11.80' }).code, 'MUNICIPIO_NO_PRIORITARIO');
});

test('límites exactos: igual a la estatal NO es prioritario; el doble ya es muy alta', () => {
  assert.equal(prioridad(11.8, ESTATAL), 'sin_prioridad');
  assert.equal(prioridad(11.81, ESTATAL), 'alta');
  assert.equal(prioridad(23.59, ESTATAL), 'alta');
  assert.equal(prioridad(23.6, ESTATAL), 'muy_alta');
});

test('acepta los NUMERIC que devuelve PostgreSQL como texto', () => {
  assert.equal(prioridad('27.90', '11.80'), 'muy_alta');
});

test('RN-13: sin dato oficial (San Mateo del Mar) no se puede elegir', () => {
  assert.equal(prioridad(null, ESTATAL), 'sin_dato');
  assert.equal(revisarMunicipio({ municipio_id: '9', tasa: null, tasa_estatal: '11.80' }).code, 'MUNICIPIO_SIN_DATO');
  assert.equal(revisarMunicipio({ municipio_id: null }).code, 'MUNICIPIO_SIN_DATO');
  assert.equal(revisarMunicipio(null).status, 422);
});

test('el límite depende de la fuente vigente, no de un número fijo', () => {
  assert.equal(prioridad(10, 8), 'alta');
  assert.equal(prioridad(10, 12), 'sin_prioridad');
});

test('solo muy alta y alta se pueden elegir', () => {
  assert.deepEqual(['muy_alta', 'alta', 'sin_prioridad', 'sin_dato'].map(esPrioritario), [true, true, false, false]);
  assert.deepEqual(revisarMunicipio({ municipio_id: '3', tasa: '42.70', tasa_estatal: '11.80' }), { ok: true, prioridad: 'muy_alta' });
});
