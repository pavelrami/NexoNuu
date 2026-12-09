// Incremento K: ubicación real solo para personas aceptadas e institución; materiales con documento oficial;
// la administración revisa (RN-24: nunca lo propio); «Lo terminé» solo para voluntariado.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { omitir, levantar, navegador, crearCuenta, crearInstitucion, entrar } from './entorno.js';

let api, pool, base, rep, inst, otraRep, otraInst, admin, aceptada, pendiente, ajena, comunidad;
const LUGAR = { ubicacionLat: 17.0608, ubicacionLng: -96.7253, ubicacionRef: 'Salón ejidal' };
const MATERIAL = { titulo: 'Cuaderno de formación de prueba', cuerpo: 'Resumen del documento oficial para las pruebas del incremento K.', autor: 'INEA' };

async function sesion(roles, extra = {}) {
  const c = await crearCuenta(pool, { roles, ...extra });
  const n = navegador(base); assert.equal((await entrar(n, c)).status, 200);
  return { ...c, nav: n };
}
async function jornadaCon(institucion, creador, postulaciones) {
  const j = (await pool.query(`INSERT INTO jornadas (institucion_id, comunidad_id, creado_por, titulo, descripcion, inicio, fin, cupo, estado, postulaciones_habilitadas)
    VALUES ($1,$2,$3,'Jornada de prueba K','Jornada ficticia de las pruebas del incremento K.', now() + interval '10 days', now() + interval '11 days', 5, 'publicada', TRUE)
    RETURNING id`, [institucion, comunidad, creador])).rows[0].id;
  for (const [voluntario, estado] of postulaciones) {
    await pool.query("INSERT INTO perfiles_voluntario (usuario_id, disponibilidad) VALUES ($1,'variable') ON CONFLICT DO NOTHING", [voluntario]);
    await pool.query('INSERT INTO postulaciones (jornada_id, voluntario_id, estado) VALUES ($1,$2,$3)', [j, voluntario, estado]);
  }
  return String(j);
}

before(async () => {
  if (omitir) return;
  api = await levantar(); pool = api.pool; base = api.base;
  rep = await sesion(['representante'], { tipo: 'institucion' });
  inst = await crearInstitucion(pool, { representante: rep.id });
  otraRep = await sesion(['representante'], { tipo: 'institucion' });
  otraInst = await crearInstitucion(pool, { representante: otraRep.id });
  admin = await sesion(['administrador']);
  aceptada = await sesion(['voluntario']); pendiente = await sesion(['voluntario']); ajena = await sesion(['voluntario']);
  comunidad = String((await pool.query("SELECT c.id FROM comunidades c JOIN municipios m ON m.id=c.municipio_id WHERE m.nombre='Coicoyán de las Flores' LIMIT 1")).rows[0].id);
});
after(async () => { if (api) await api.cerrar(); });
beforeEach(async () => { if (!omitir) (await import('../../src/lib/limits.js')).reiniciarLimitesParaPruebas(); });

test('Ubicación: solo la institución la guarda; la ven la persona aceptada y la institución; nadie más', { skip: omitir }, async () => {
  const j = await jornadaCon(inst, rep.id, [[aceptada.id, 'aceptada'], [pendiente.id, 'pendiente']]);
  const ruta = `/api/ubicaciones/instituciones/${inst}/jornadas/${j}`;
  assert.equal((await aceptada.nav.pedir('PUT', ruta, LUGAR)).status, 403, 'voluntariado no guarda');
  assert.equal((await otraRep.nav.pedir('PUT', ruta, LUGAR)).status, 403, 'otra institución no guarda');
  assert.equal((await rep.nav.pedir('PUT', ruta, { ubicacionLat: 19.43, ubicacionLng: -99.13 })).status, 400, 'fuera de Oaxaca');
  assert.equal((await rep.nav.pedir('PUT', ruta, LUGAR)).status, 200);

  const leer = `/api/ubicaciones/jornadas/${j}`;
  const ok = await aceptada.nav.pedir('GET', leer);
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.datos.ubicacion, { lat: 17.0608, lng: -96.7253, referencia: 'Salón ejidal' });
  assert.equal((await rep.nav.pedir('GET', leer)).status, 200);
  for (const [quien, n] of [['pendiente', pendiente.nav], ['sin postulación', ajena.nav], ['otra institución', otraRep.nav], ['administración', admin.nav]]) {
    const r = await n.pedir('GET', leer);
    assert.equal(r.status, 403, quien);
    assert.equal(r.datos.ubicacion, undefined, `${quien}: sin pistas del lugar`);
  }
  assert.equal((await navegador(base).pedir('GET', leer)).status, 401, 'sin sesión');
});

test('RN-23 (K): la institución propone un documento gob.mx; otro dominio se rechaza', { skip: omitir }, async () => {
  const ruta = `/api/panel-institucional/instituciones/${inst}/contenidos`;
  const malo = await rep.nav.pedir('POST', ruta, { ...MATERIAL, documento: 'https://drive.google.com/a.pdf' });
  assert.equal(malo.status, 422); assert.equal(malo.datos.code, 'DOCUMENTO_NO_VALIDO');
  const bueno = await rep.nav.pedir('POST', ruta, { ...MATERIAL, documento: 'https://www.gob.mx/inea/prueba.pdf' });
  assert.equal(bueno.status, 201); assert.equal(bueno.datos.contenido.estado, 'en_revision');
  const guardado = (await pool.query('SELECT fuente_url FROM contenidos WHERE id=$1', [bueno.datos.contenido.id])).rows[0];
  assert.equal(guardado.fuente_url, 'https://www.gob.mx/inea/prueba.pdf');
});

test('DEC-08 (K): la administración revisa y publica; RN-24 le impide decidir sobre lo que ella creó', { skip: omitir }, async () => {
  assert.equal((await rep.nav.pedir('GET', '/api/revision/contenidos')).status, 403, 'representante no revisa');
  assert.equal((await aceptada.nav.pedir('POST', '/api/revision/contenidos', { ...MATERIAL, documento: 'https://www.gob.mx/a.pdf' })).status, 403);
  const sinEnlace = await admin.nav.pedir('POST', '/api/revision/contenidos', MATERIAL);
  assert.equal(sinEnlace.status, 400, 'un material propio necesita video o documento');
  const r = await admin.nav.pedir('POST', '/api/revision/contenidos', { ...MATERIAL, documento: 'https://www.gob.mx/inea/oficial.pdf' });
  assert.equal(r.status, 201); assert.equal(r.datos.contenido.estado, 'aprobado');
  const id = String(r.datos.contenido.id);
  assert.equal((await navegador(base).pedir('GET', `/api/contenidos/${id}`)).status, 200, 'queda en la biblioteca pública');
  const fila = (await admin.nav.pedir('GET', '/api/revision/contenidos')).datos.contenidos.find((c) => String(c.id) === id);
  assert.equal(fila.puedeRevisar, false);
  assert.equal((await admin.nav.pedir('PATCH', `/api/revision/contenidos/${id}`, { accion: 'retirar', comentario: 'Retiro de prueba propio' })).status, 403);
  const otraAdmin = await sesion(['administrador']);
  assert.equal((await otraAdmin.nav.pedir('PATCH', `/api/revision/contenidos/${id}`, { accion: 'retirar', comentario: 'Retiro de prueba por otra cuenta' })).status, 200);
});

test('«Lo terminé»: solo voluntariado, solo materiales públicos, sin duplicar y se puede quitar', { skip: omitir }, async () => {
  const id = String((await admin.nav.pedir('POST', '/api/revision/contenidos', { ...MATERIAL, titulo: 'Material para marcar terminado', documento: 'https://www.gob.mx/b.pdf' })).datos.contenido.id);
  assert.equal((await rep.nav.pedir('POST', `/api/contenidos/${id}/terminado`)).status, 403);
  assert.equal((await aceptada.nav.pedir('POST', `/api/contenidos/${id}/terminado`)).status, 200);
  assert.equal((await aceptada.nav.pedir('POST', `/api/contenidos/${id}/terminado`)).status, 200, 'marcar dos veces no falla');
  let mios = (await aceptada.nav.pedir('GET', '/api/contenidos/mios/terminados')).datos.terminados;
  assert.equal(mios.filter((m) => String(m.id) === id).length, 1);
  const enRevision = (await rep.nav.pedir('POST', `/api/panel-institucional/instituciones/${inst}/contenidos`, { ...MATERIAL, documento: 'https://www.gob.mx/c.pdf' })).datos.contenido.id;
  assert.equal((await aceptada.nav.pedir('POST', `/api/contenidos/${enRevision}/terminado`)).status, 404, 'no se marca lo que no es público');
  assert.equal((await aceptada.nav.pedir('DELETE', `/api/contenidos/${id}/terminado`)).status, 200);
  mios = (await aceptada.nav.pedir('GET', '/api/contenidos/mios/terminados')).datos.terminados;
  assert.equal(mios.some((m) => String(m.id) === id), false);
});

test('Ubicación al crear: la jornada guarda el lugar del formulario; un punto fuera de Oaxaca no crea nada', { skip: omitir }, async () => {
  const d = new Date(Date.now() + 20 * 86_400_000);
  const inicio = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 14)).toISOString();
  const fin = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 20)).toISOString();
  const datos = { titulo: 'Jornada con lugar exacto', descripcion: 'Jornada ficticia para comprobar el lugar exacto al crearla.', comunidadId: comunidad, cupo: 5, inicio, fin };
  const ruta = `/api/panel-institucional/instituciones/${inst}/jornadas`;
  const antes = Number((await pool.query('SELECT COUNT(*) FROM jornadas')).rows[0].count);
  const malo = await rep.nav.pedir('POST', ruta, { ...datos, ubicacionLat: 19.43, ubicacionLng: -99.13 });
  assert.equal(malo.status, 400);
  assert.equal(Number((await pool.query('SELECT COUNT(*) FROM jornadas')).rows[0].count), antes, 'no se creó la jornada');
  const ok = await rep.nav.pedir('POST', ruta, { ...datos, ...LUGAR });
  assert.equal(ok.status, 201, JSON.stringify(ok.datos));
  const fila = (await pool.query('SELECT ubicacion_lat, ubicacion_ref FROM jornadas WHERE id=$1', [ok.datos.jornada.id])).rows[0];
  assert.equal(Number(fila.ubicacion_lat), 17.0608); assert.equal(fila.ubicacion_ref, 'Salón ejidal');
});
