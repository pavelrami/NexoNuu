import test from 'node:test';
import assert from 'node:assert/strict';
import { documentoOficial } from '../src/lib/documento.js';
import { validarUbicacion } from '../src/lib/ubicacion.js';
import { validarContenido } from '../src/lib/capacitacion.js';

test('RN-23 (K): se aceptan documentos https de gob.mx y sus subdominios', () => {
  assert.deepEqual(documentoOficial('https://www.gob.mx/inea/documentos/cuaderno.pdf'), { ok: true, url: 'https://www.gob.mx/inea/documentos/cuaderno.pdf', pdf: true });
  assert.equal(documentoOficial('https://www.oaxaca.gob.mx/ieea/').pdf, false);
  assert.equal(documentoOficial('https://gob.mx/x.PDF').ok, true);
});

test('RN-23 (K): se rechazan otros dominios, http, usuario o puerto en la URL y dominios que imitan a gob.mx', () => {
  for (const url of ['http://www.gob.mx/a.pdf', 'https://gob.mx.malo.com/a.pdf', 'https://malogob.mx/a.pdf', 'https://ejemplo.com/a.pdf',
    'https://usuario@www.gob.mx/a.pdf', 'https://www.gob.mx:8443/a.pdf', 'javascript:alert(1)', '', 42]) {
    assert.equal(documentoOficial(url).ok, false, String(url));
  }
});

test('El material acepta un documento oficial y rechaza uno de otro sitio', () => {
  const base = { titulo: 'Cuaderno de formación inicial', cuerpo: 'Resumen suficientemente largo del material oficial.', autor: 'INEA' };
  assert.equal(validarContenido({ ...base, documento: 'https://www.gob.mx/inea/a.pdf' }).value.documento, 'https://www.gob.mx/inea/a.pdf');
  assert.equal(validarContenido(base).value.documento, null);
  assert.equal(validarContenido({ ...base, documento: 'https://drive.google.com/a.pdf' }).code, 'DOCUMENTO_NO_VALIDO');
});

test('Ubicación: opcional, con las dos coordenadas dentro de Oaxaca', () => {
  assert.deepEqual(validarUbicacion({}).value, { lat: null, lng: null, ref: null });
  assert.deepEqual(validarUbicacion({ ubicacionLat: '17.0608', ubicacionLng: -96.7253, ubicacionRef: ' Casa ejidal ' }).value,
    { lat: 17.0608, lng: -96.7253, ref: 'Casa ejidal' });
  assert.equal(validarUbicacion({ ubicacionLat: 19.43, ubicacionLng: -99.13 }).ok, false); // Ciudad de México
  assert.equal(validarUbicacion({ ubicacionLat: 17 }).ok, false);
  assert.equal(validarUbicacion({ ubicacionRef: 'Solo texto' }).ok, false);
  assert.equal(validarUbicacion({ ubicacionLat: 'x', ubicacionLng: 'y' }).ok, false);
  assert.equal(validarUbicacion({ ubicacionLat: 17, ubicacionLng: -96.7, ubicacionRef: 'a'.repeat(201) }).ok, false);
});
