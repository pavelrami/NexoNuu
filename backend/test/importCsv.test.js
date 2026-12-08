import test from 'node:test';
import assert from 'node:assert/strict';
import { leerCsv, validarMunicipios, validarVariantes } from '../src/lib/importCsv.js';

test('lee comillas, comas internas, CRLF, BOM y líneas vacías', () => {
  assert.deepEqual(leerCsv('﻿a,b\r\n"x, y","di ""hola"""\r\n\r\n'), [['a', 'b'], ['x, y', 'di "hola"']]);
});

test('municipios: acepta tasa vacía (sin dato) y clave vacía; no rellena nada', () => {
  const r = validarMunicipios('clave_inegi,nombre,region,tasa\n,Coicoyán de las Flores,Mixteca,42.7\n,San Mateo del Mar,Istmo de Tehuantepec,\n');
  assert.equal(r.ok, true);
  assert.deepEqual(r.filas.map((f) => [f.nombre, f.tasa, f.claveInegi]), [['Coicoyán de las Flores', 42.7, null], ['San Mateo del Mar', null, null]]);
});

test('municipios: valida todo el archivo y reporta los errores por línea', () => {
  const r = validarMunicipios([
    'clave_inegi,nombre,region,tasa',
    '21001,Municipio de otro estado,Mixteca,20',
    '20002,Municipio sin región,Bajío,15',
    '20003,Tasa con coma,Costa,"12,5"',
    '20004,Tasa mayor que cien,Costa,120',
    '20005,Repetido,Costa,13',
    '20006,repetido,Costa,14',
    '20007,Faltan columnas,Costa',
  ].join('\n'));
  assert.equal(r.ok, false);
  assert.deepEqual(r.filas, [], 'con errores no devuelve filas: no se escribe nada');
  assert.deepEqual(r.errores.map((e) => e.linea), [2, 3, 4, 5, 7, 8]);
});

test('municipios: el encabezado debe ser exacto', () => {
  assert.equal(validarMunicipios('clave,nombre,region,tasa\n').errores[0].linea, 1);
  assert.equal(validarMunicipios('clave_inegi,nombre,region,tasa\n').ok, false, 'sin filas de datos');
});

test('variantes: lengua y variante, sin repetir', () => {
  assert.equal(validarVariantes('lengua,variante\nZapoteco,Zapoteco de ejemplo\n').ok, true);
  assert.deepEqual(validarVariantes('lengua,variante\n').filas, [], 'la plantilla vacía es válida y no carga nada');
  const r = validarVariantes('lengua,variante\nZapoteco,Una\nzapoteco,una\nMixe\n');
  assert.deepEqual(r.errores.map((e) => e.linea), [3, 4]);
});
