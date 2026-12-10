import test from 'node:test';
import assert from 'node:assert/strict';
import { validarBusqueda, urlBusqueda, urlInversa, lugarCorto, resumirResultado } from '../src/lib/geocodificar.js';

test('buscador: valida el texto y limita la consulta a Oaxaca', () => {
  assert.equal(validarBusqueda('ab').ok, false);
  assert.equal(validarBusqueda('  Santiago   Yaitepec ').q, 'Santiago Yaitepec');
  const u = new URL(urlBusqueda('Santiago Yaitepec'));
  assert.equal(u.hostname, 'nominatim.openstreetmap.org');
  assert.equal(u.searchParams.get('countrycodes'), 'mx');
  assert.equal(u.searchParams.get('bounded'), '1');
  assert.equal(u.searchParams.get('viewbox'), '-99,19,-93,15');
  assert.equal(new URL(urlInversa(17.06, -96.72)).searchParams.get('lon'), '-96.72');
});

test('buscador: el lugar público es localidad y municipio, sin calle', () => {
  assert.equal(lugarCorto({ road: 'Calle 5', village: 'Santiago Yaitepec', county: 'Santiago Yaitepec', state: 'Oaxaca' }), 'Santiago Yaitepec');
  assert.equal(lugarCorto({ town: 'Tlacolula', municipality: 'Tlacolula de Matamoros' }), 'Tlacolula, Tlacolula de Matamoros');
  assert.equal(lugarCorto({ state: 'Oaxaca' }), 'Oaxaca');
  const r = resumirResultado({ lat: '16.9001234', lon: '-97.5', display_name: 'Escuela, Santiago Yaitepec, Oaxaca', address: { village: 'Santiago Yaitepec' } });
  assert.deepEqual(r, { lat: 16.900123, lng: -97.5, nombre: 'Escuela, Santiago Yaitepec, Oaxaca', lugar: 'Santiago Yaitepec' });
  assert.equal(resumirResultado({ lat: '19.43', lon: '-99.13' }), null, 'la Ciudad de México queda fuera');
});
