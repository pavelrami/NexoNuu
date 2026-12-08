// Incremento F: municipios prioritarios, lenguas y duración de la jornada (RN-11, RN-13, RF-22, RF-26).
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { omitir, levantar, navegador, crearCuenta, crearInstitucion, entrar } from './entorno.js';

let api, pool, base, rep, nav, inst, ruta;

// Un lunes futuro (al menos 10 días después de hoy). Oaxaca está en UTC-6: 8:00 local = 14:00 UTC.
const lunes = (() => { const d = new Date(Date.now() + 10 * 86_400_000); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7)); return d; })();
const enOaxaca = (diasDespues, hora, minuto = 0) => {
  const d = new Date(Date.UTC(lunes.getUTCFullYear(), lunes.getUTCMonth(), lunes.getUTCDate() + diasDespues, hora + 6, minuto));
  return d.toISOString();
};
const comunidadDe = async (municipio) => String((await pool.query(`SELECT c.id FROM comunidades c JOIN municipios m ON m.id=c.municipio_id
  WHERE m.nombre=$1 ORDER BY c.id LIMIT 1`, [municipio])).rows[0].id);
async function comunidadEn(municipio, nombre) {
  const r = await pool.query(`INSERT INTO comunidades (nombre, municipio, region, municipio_id)
    SELECT $1, m.nombre, m.region, m.id FROM municipios m WHERE m.nombre=$2 RETURNING id`, [nombre, municipio]);
  return String(r.rows[0].id);
}
const jornada = (comunidadId, extra = {}) => ({
  titulo: 'Jornada de difusión de prueba', descripcion: 'Jornada ficticia para comprobar las reglas de la versión 2 en las pruebas.',
  comunidadId, cupo: 10, inicio: enOaxaca(0, 8), fin: enOaxaca(2, 20), ...extra,
});
async function jornadaAntigua({ comunidadId, estado, dias = 7, inicio = enOaxaca(0, 8) }) {
  const fin = new Date(new Date(inicio).getTime() + (dias - 1) * 86_400_000 + 4 * 3_600_000).toISOString();
  const r = await pool.query(`INSERT INTO jornadas (institucion_id, comunidad_id, creado_por, titulo, descripcion, inicio, fin, cupo, estado, postulaciones_habilitadas)
    VALUES ($1,$2,$3,'Jornada antigua de siete días','Jornada creada con las reglas de la versión 1 para las pruebas.',$4,$5,10,$6,$7) RETURNING id`,
  [inst, comunidadId, rep.id, inicio, fin, estado, estado === 'publicada']);
  return String(r.rows[0].id);
}

before(async () => {
  if (omitir) return;
  api = await levantar(); pool = api.pool; base = api.base;
  rep = await crearCuenta(pool, { roles: ['representante'], tipo: 'institucion' });
  inst = await crearInstitucion(pool, { representante: rep.id });
  ruta = `/api/panel-institucional/instituciones/${inst}/jornadas`;
  nav = navegador(base);
  assert.equal((await entrar(nav, rep)).status, 200);
});
after(async () => { if (api) await api.cerrar(); });
beforeEach(async () => { if (!omitir) (await import('../../src/lib/limits.js')).reiniciarLimitesParaPruebas(); });

test('RF-22: el catálogo solo ofrece municipios prioritarios, de mayor a menor tasa', { skip: omitir }, async () => {
  const r = await nav.pedir('GET', '/api/panel-institucional/municipios');
  assert.equal(r.status, 200);
  const nombres = r.datos.municipios.map((m) => m.nombre);
  assert.equal(nombres[0], 'Santa María la Asunción');
  assert.ok(nombres.includes('Coicoyán de las Flores'));
  assert.ok(!nombres.includes('Oaxaca de Juárez'), 'tasa menor que la estatal');
  assert.ok(!nombres.includes('San Mateo del Mar'), 'sin dato');
  const tasas = r.datos.municipios.map((m) => m.tasa);
  assert.deepEqual(tasas, [...tasas].sort((a, b) => b - a));
  assert.equal(r.datos.municipios.find((m) => m.nombre === 'Mixistlán de la Reforma').prioridad, 'alta');
  assert.equal(r.datos.municipios.find((m) => m.nombre === 'Coicoyán de las Flores').prioridad, 'muy_alta');
  assert.equal(r.datos.fuente.tasaEstatal, 11.8);
  assert.equal(r.datos.fuente.anio, 2020);
});

test('RN-13: se acepta Coicoyán de las Flores; se rechazan Oaxaca de Juárez y San Mateo del Mar (petición directa a la API)', { skip: omitir }, async () => {
  const ok = await nav.pedir('POST', ruta, jornada(await comunidadDe('Coicoyán de las Flores')));
  assert.equal(ok.status, 201);
  assert.equal((await pool.query('SELECT reglas_v2 FROM jornadas WHERE id=$1', [ok.datos.jornada.id])).rows[0].reglas_v2, true);

  const oaxaca = await nav.pedir('POST', ruta, jornada(await comunidadEn('Oaxaca de Juárez', 'Centro de prueba')));
  assert.equal(oaxaca.status, 422);
  assert.equal(oaxaca.datos.code, 'MUNICIPIO_NO_PRIORITARIO');

  const sanMateo = await nav.pedir('POST', ruta, jornada(await comunidadEn('San Mateo del Mar', 'Localidad de prueba en San Mateo')));
  assert.equal(sanMateo.status, 422);
  assert.equal(sanMateo.datos.code, 'MUNICIPIO_SIN_DATO');

  const suelta = (await pool.query("INSERT INTO comunidades (nombre, municipio, region) VALUES ('Localidad sin municipio','Municipio sin cargar','Costa') RETURNING id")).rows[0].id;
  const sinMunicipio = await nav.pedir('POST', ruta, jornada(String(suelta)));
  assert.equal(sinMunicipio.datos.code, 'MUNICIPIO_SIN_DATO');
});

test('RN-11: se aceptan 3 días (lunes 8:00 a miércoles 20:00) y se rechazan 4 (lunes 8:00 a jueves 7:00)', { skip: omitir }, async () => {
  const c = await comunidadDe('Coatecas Altas');
  assert.equal((await nav.pedir('POST', ruta, jornada(c, { inicio: enOaxaca(0, 8), fin: enOaxaca(2, 20) }))).status, 201);
  const cuatro = await nav.pedir('POST', ruta, jornada(c, { inicio: enOaxaca(0, 8), fin: enOaxaca(3, 7) }));
  assert.equal(cuatro.status, 422);
  assert.equal(cuatro.datos.code, 'DURACION_JORNADA');
});

test('RN-11 en la base: el CHECK impide alargar una jornada de la versión 2', { skip: omitir }, async () => {
  const r = await nav.pedir('POST', ruta, jornada(await comunidadDe('Coatecas Altas')));
  await assert.rejects(pool.query("UPDATE jornadas SET fin = inicio + interval '5 days' WHERE id=$1", [r.datos.jornada.id]), (e) => e.code === '23514');
});

test('una jornada antigua de 7 días todavía puede cerrarse; un borrador antiguo no se publica sin cumplir las reglas', { skip: omitir }, async () => {
  const urbana = await comunidadEn('Oaxaca de Juárez', 'Barrio de prueba');
  const publicada = await jornadaAntigua({ comunidadId: urbana, estado: 'publicada' });
  const cerrar = await nav.pedir('PATCH', `${ruta}/${publicada}/transicion`, { accion: 'cerrar', motivo: 'Cierre de inscripciones de la jornada antigua.' });
  assert.equal(cerrar.status, 200);
  assert.equal(cerrar.datos.jornada.estado, 'cerrada');

  const borradorLargo = await jornadaAntigua({ comunidadId: await comunidadDe('Coicoyán de las Flores'), estado: 'borrador' });
  const p1 = await nav.pedir('PATCH', `${ruta}/${borradorLargo}/publicar`);
  assert.equal(p1.status, 422);
  assert.equal(p1.datos.code, 'DURACION_JORNADA');

  const borradorUrbano = await jornadaAntigua({ comunidadId: urbana, estado: 'borrador', dias: 2 });
  const p2 = await nav.pedir('PATCH', `${ruta}/${borradorUrbano}/publicar`);
  assert.equal(p2.status, 422);
  assert.equal(p2.datos.code, 'MUNICIPIO_NO_PRIORITARIO');

  // Al corregirlo (editar) ya se puede publicar, y queda con reglas_v2.
  const editar = await nav.pedir('PATCH', `${ruta}/${borradorUrbano}/editar`, jornada(await comunidadDe('Santiago Yaitepec')));
  assert.equal(editar.status, 200);
  assert.equal((await nav.pedir('PATCH', `${ruta}/${borradorUrbano}/publicar`)).status, 200);
  assert.equal((await pool.query('SELECT reglas_v2 FROM jornadas WHERE id=$1', [borradorUrbano])).rows[0].reglas_v2, true);
});

test('DEC-04: la jornada guarda de 0 a 6 lenguas y la variante debe ser de esa lengua', { skip: omitir }, async () => {
  const lengua = async (n) => String((await pool.query('SELECT id FROM lenguas WHERE nombre=$1', [n])).rows[0].id);
  const [mixe, zapoteco] = [await lengua('Mixe'), await lengua('Zapoteco')];
  const variante = String((await pool.query("INSERT INTO variantes (lengua_id, nombre) VALUES ($1,'Variante ficticia de prueba') RETURNING id", [zapoteco])).rows[0].id);
  const c = await comunidadDe('San Juan Guichicovi');
  const ok = await nav.pedir('POST', ruta, jornada(c, { lenguas: [{ lenguaId: mixe, prioridad: 'requerida' }, { lenguaId: zapoteco, varianteId: variante, prioridad: 'deseable' }] }));
  assert.equal(ok.status, 201);
  const guardadas = (await pool.query('SELECT lengua_id::text, variante_id::text, prioridad FROM jornada_lengua WHERE jornada_id=$1 ORDER BY prioridad', [ok.datos.jornada.id])).rows;
  assert.deepEqual(guardadas, [{ lengua_id: zapoteco, variante_id: variante, prioridad: 'deseable' }, { lengua_id: mixe, variante_id: null, prioridad: 'requerida' }]);

  const ajena = await nav.pedir('POST', ruta, jornada(c, { lenguas: [{ lenguaId: mixe, varianteId: variante, prioridad: 'deseable' }] }));
  assert.equal(ajena.status, 400, 'la variante es del zapoteco, no del mixe');
  const siete = Array.from({ length: 7 }, () => ({ lenguaId: mixe, prioridad: 'deseable' }));
  assert.equal((await nav.pedir('POST', ruta, jornada(c, { lenguas: siete }))).status, 400);
});

test('RF-26: al finalizar se pide el total de personas interesadas, sin nombres', { skip: omitir }, async () => {
  const pasada = new Date(Date.now() - 20 * 86_400_000).toISOString();
  const id = await jornadaAntigua({ comunidadId: await comunidadDe('Coicoyán de las Flores'), estado: 'cerrada', dias: 2, inicio: pasada });
  const sin = await nav.pedir('PATCH', `${ruta}/${id}/transicion`, { accion: 'finalizar', motivo: 'La jornada ya terminó en la comunidad.' });
  assert.equal(sin.status, 400);
  const con = await nav.pedir('PATCH', `${ruta}/${id}/transicion`, { accion: 'finalizar', motivo: 'La jornada ya terminó en la comunidad.', personasInteresadas: 12 });
  assert.equal(con.status, 200);
  assert.equal(con.datos.jornada.personas_interesadas, 12);
});

test('la ficha pública muestra la tasa del municipio con su fuente y año', { skip: omitir }, async () => {
  const r = await nav.pedir('POST', ruta, jornada(await comunidadDe('Santiago Yaitepec')));
  await nav.pedir('PATCH', `${ruta}/${r.datos.jornada.id}/publicar`);
  const ficha = await navegador(base).pedir('GET', `/api/jornadas/${r.datos.jornada.id}`);
  assert.equal(ficha.status, 200);
  assert.equal(Number(ficha.datos.jornada.tasa_municipio), 43.5);
  assert.equal(ficha.datos.jornada.tasa_anio, 2020);
});

test('permisos: el voluntariado no ve el catálogo del panel (403) y un visitante recibe 401', { skip: omitir }, async () => {
  const vol = await crearCuenta(pool, { roles: ['voluntario'] });
  const v = navegador(base); await entrar(v, vol);
  assert.equal((await v.pedir('GET', '/api/panel-institucional/municipios')).status, 403);
  assert.equal((await navegador(base).pedir('GET', '/api/panel-institucional/municipios')).status, 401);
});
