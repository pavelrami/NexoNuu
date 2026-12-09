// Incremento H: contenido, revisión, capacitación y evaluación de asesores (RN-23, RN-24, RN-25, RN-26).
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { omitir, levantar, navegador, crearCuenta, crearInstitucion, entrar } from './entorno.js';

let api, pool, base, repA, navA, instA, repB, navB, instB, revisor, navRev, comunidad;
const ID = 'Ab3_-xY9zQ1'; // identificador ficticio con formato válido
const MATERIAL = { titulo: 'Cómo acompañar a una persona adulta', cuerpo: 'Resumen del material para quien no pueda ver el video completo.', autor: 'Equipo ficticio de pruebas' };
const LISTA = { abre: true, reproduce: true, autor: true, adecuado: true };
const panel = (inst, sufijo) => `/api/panel-institucional/instituciones/${inst}${sufijo}`;

async function sesion(roles, extra = {}) {
  const c = await crearCuenta(pool, { roles, ...extra });
  const n = navegador(base); assert.equal((await entrar(n, c)).status, 200);
  return { ...c, nav: n };
}
async function proponer(nav, inst, extra = {}) {
  const r = await nav.pedir('POST', panel(inst, '/contenidos'), { ...MATERIAL, ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.datos));
  return String(r.datos.contenido.id);
}
const revisar = (id, cuerpo, n = navRev) => n.pedir('PATCH', `/api/revision/contenidos/${id}`, cuerpo);

/** Participación de asesor en un círculo de `inst`, directamente en la base (la ruta ya se probó en G). */
async function participacion(inst, rep, voluntarioId, estado = 'concluida') {
  const c = (await pool.query(`INSERT INTO circulos (institucion_id, comunidad_id, motivo_sin_jornada, creado_por, titulo, descripcion, tipo, inicio, fin, horario, horas_semana, estado)
    VALUES ($1,$2,'La comunidad pidió el círculo directamente a la institución.',$3,'Círculo de prueba H','Círculo ficticio de las pruebas del incremento H.','espanol',
      CURRENT_DATE - 60, CURRENT_DATE + 60, 'Lunes de 17:00 a 19:00', 4, 'en_curso') RETURNING id`, [inst, comunidad, rep])).rows[0].id;
  const e = (await pool.query(`INSERT INTO circulo_etapas (circulo_id, tipo, orden, modulo, inicio, fin, vacantes) VALUES ($1,'espanol',1,'Módulo de prueba', CURRENT_DATE - 60, CURRENT_DATE + 30, 3) RETURNING id`, [c])).rows[0].id;
  await pool.query("INSERT INTO perfiles_voluntario (usuario_id, disponibilidad) VALUES ($1,'variable') ON CONFLICT DO NOTHING", [voluntarioId]);
  const confirmada = ['aceptada', 'activa', 'concluida'].includes(estado);
  const p = (await pool.query(`INSERT INTO postulaciones_asesor (etapa_id, voluntario_id, estado, requisitos_confirmados_en, formacion_horas, formacion_confirmada_en)
    VALUES ($1,$2,$3, CASE WHEN $4 THEN now() END, CASE WHEN $5 THEN 24 END, CASE WHEN $5 THEN now() END) RETURNING id`,
  [e, voluntarioId, estado, confirmada, ['activa', 'concluida'].includes(estado)])).rows[0].id;
  return String(p);
}

before(async () => {
  if (omitir) return;
  api = await levantar(); pool = api.pool; base = api.base;
  repA = await sesion(['representante'], { tipo: 'institucion' }); navA = repA.nav;
  instA = await crearInstitucion(pool, { representante: repA.id });
  repB = await sesion(['representante'], { tipo: 'institucion' }); navB = repB.nav;
  instB = await crearInstitucion(pool, { representante: repB.id });
  revisor = await sesion(['administrador']); navRev = revisor.nav;
  comunidad = String((await pool.query("SELECT c.id FROM comunidades c JOIN municipios m ON m.id=c.municipio_id WHERE m.nombre='Coicoyán de las Flores' LIMIT 1")).rows[0].id);
});
after(async () => { if (api) await api.cerrar(); });
beforeEach(async () => { if (!omitir) (await import('../../src/lib/limits.js')).reiniciarLimitesParaPruebas(); });

test('RN-23: se rechaza un enlace de otro dominio; se guarda solo el identificador y nace en revisión e institucional', { skip: omitir }, async () => {
  const malo = await navA.pedir('POST', panel(instA, '/contenidos'), { ...MATERIAL, enlace: `https://youtube.com.malo.mx/watch?v=${ID}` });
  assert.equal(malo.status, 422); assert.equal(malo.datos.code, 'ENLACE_NO_VALIDO');
  assert.equal((await navA.pedir('POST', panel(instA, '/contenidos'), { ...MATERIAL, enlace: 'javascript:alert(1)' })).status, 422);
  const id = await proponer(navA, instA, { enlace: `https://www.youtube.com/watch?v=${ID}&t=10` });
  const fila = (await pool.query('SELECT youtube_id, fuente_url, estado, visibilidad FROM contenidos WHERE id=$1', [id])).rows[0];
  assert.deepEqual(fila, { youtube_id: ID, fuente_url: null, estado: 'en_revision', visibilidad: 'institucional' });
  assert.equal((await navegador(base).pedir('GET', `/api/contenidos/${id}`)).status, 404, 'sin aprobar no es público');
});

test('RN-24 (K): la administración no aprueba lo propio ni lo de su institución; uno independiente sí, con la lista completa', { skip: omitir }, async () => {
  // Una representante de A que además administra: no puede revisar contenido de A.
  await pool.query("INSERT INTO usuario_rol (usuario_id, rol_id) SELECT $1, id FROM roles WHERE codigo='administrador'", [repA.id]);
  const id = await proponer(navA, instA, { enlace: `https://youtu.be/${ID}` });
  const propio = await revisar(id, { accion: 'aprobar', lista: LISTA }, navA);
  assert.equal(propio.status, 403); assert.equal(propio.datos.code, 'CONFLICTO_DE_INTERES');
  const lista = (await navA.pedir('GET', '/api/revision/contenidos')).datos.contenidos.find((c) => String(c.id) === id);
  assert.equal(lista.puedeRevisar, false, 'la lista avisa que no puede revisarlo');
  // Vínculo pendiente o antiguo también cuenta.
  const vinculado = await sesion(['administrador']);
  await pool.query("INSERT INTO institucion_usuario (institucion_id, usuario_id, estado) VALUES ($1,$2,'revocado')", [instA, vinculado.id]);
  assert.equal((await revisar(id, { accion: 'aprobar', lista: LISTA }, vinculado.nav)).status, 403);

  assert.equal((await revisar(id, { accion: 'aprobar', lista: { ...LISTA, reproduce: false } })).datos.code, 'LISTA_INCOMPLETA');
  const ok = await revisar(id, { accion: 'aprobar', lista: LISTA, visibilidad: 'publica' });
  assert.equal(ok.status, 200); assert.equal(ok.datos.contenido.visibilidad, 'publica');
  const publico = await navegador(base).pedir('GET', `/api/contenidos/${id}`);
  assert.equal(publico.status, 200); assert.equal(publico.datos.contenido.youtubeId, ID);
  assert.ok(!JSON.stringify(publico.datos).includes('@'), 'sin correos en la biblioteca');
  // La base también impide que quien creó el contenido lo revise.
  await assert.rejects(pool.query('UPDATE contenidos SET revisado_por=creado_por WHERE id=$1', [id]), (e) => e.code === '23514');
  await pool.query("DELETE FROM usuario_rol WHERE usuario_id=$1 AND rol_id=(SELECT id FROM roles WHERE codigo='administrador')", [repA.id]);
});

test('revisión: devolver exige comentario; corregir lo reenvía; retirar lo saca de la biblioteca; permisos', { skip: omitir }, async () => {
  const id = await proponer(navA, instA);
  assert.equal((await revisar(id, { accion: 'devolver', comentario: 'corto' })).status, 400);
  assert.equal((await revisar(id, { accion: 'devolver', comentario: 'Falta citar la fuente del material.' })).datos.contenido.estado, 'devuelto');
  const corregido = await navA.pedir('PUT', panel(instA, `/contenidos/${id}`), { ...MATERIAL, autor: 'Equipo ficticio, con fuente citada' });
  assert.equal(corregido.datos.contenido.estado, 'en_revision');
  assert.equal((await navB.pedir('PUT', panel(instB, `/contenidos/${id}`), MATERIAL)).status, 404, 'otra institución no lo edita');
  await revisar(id, { accion: 'aprobar', lista: { abre: true, autor: true, adecuado: true }, visibilidad: 'publica' });
  assert.equal((await navA.pedir('PUT', panel(instA, `/contenidos/${id}`), MATERIAL)).status, 409, 'lo aprobado no se edita');
  assert.equal((await revisar(id, { accion: 'retirar', comentario: 'El material quedó desactualizado.' })).datos.contenido.estado, 'retirado');
  assert.equal((await navegador(base).pedir('GET', `/api/contenidos/${id}`)).status, 404);

  assert.equal((await navegador(base).pedir('GET', '/api/revision/contenidos')).status, 401);
  const v = await sesion(['voluntario']);
  assert.equal((await v.nav.pedir('GET', '/api/revision/contenidos')).status, 403);
  assert.equal((await navA.pedir('GET', '/api/revision/contenidos')).status, 403, 'representante sin rol de administración');
});

test('capacitación: no usa contenido institucional de otra; el voluntariado ve solo pasos aprobados; retirar conserva el progreso', { skip: omitir }, async () => {
  const propio = await proponer(navA, instA);
  await revisar(propio, { accion: 'aprobar', lista: { abre: true, autor: true, adecuado: true } }); // aprobado e institucional
  const deB = await proponer(navB, instB);
  await revisar(deB, { accion: 'aprobar', lista: { abre: true, autor: true, adecuado: true } });
  const ajeno = await navA.pedir('POST', panel(instA, '/capacitaciones'), { titulo: 'Capacitación inicial de prueba', pasos: [propio, deB], activa: true });
  assert.equal(ajeno.status, 422); assert.equal(ajeno.datos.code, 'CONTENIDO_NO_DISPONIBLE');
  const pendiente = await proponer(navA, instA); // propio pero en revisión: se puede ordenar, el voluntariado no lo ve
  const k = await navA.pedir('POST', panel(instA, '/capacitaciones'), { titulo: 'Capacitación inicial de prueba', pasos: [propio, pendiente], activa: true });
  assert.equal(k.status, 201);
  const kid = String(k.datos.capacitacion.id);

  const v = await sesion(['voluntario']);
  const det = await v.nav.pedir('GET', `/api/capacitaciones/${kid}`);
  assert.equal(det.status, 200);
  assert.equal(det.datos.capacitacion.pasos.length, 1, 'el paso en revisión no aparece');
  const paso = det.datos.capacitacion.pasos[0];
  assert.equal((await v.nav.pedir('POST', `/api/capacitaciones/${kid}/pasos/${paso.id}/visto`)).status, 200);
  assert.deepEqual((await v.nav.pedir('GET', `/api/capacitaciones/${kid}`)).datos.capacitacion.avance, { total: 1, vistos: 1, porcentaje: 100 });

  await revisar(propio, { accion: 'retirar', comentario: 'Se retira para probar el paso no disponible.' });
  const despues = (await v.nav.pedir('GET', `/api/capacitaciones/${kid}`)).datos.capacitacion;
  assert.equal(despues.pasos[0].disponible, false); assert.equal(despues.pasos[0].titulo, null);
  assert.equal(despues.avance.total, 0, 'no cuenta en el avance');
  assert.equal(Number((await pool.query('SELECT COUNT(*) FROM capacitacion_progreso WHERE paso_id=$1', [paso.id])).rows[0].count), 1, 'el progreso se conserva');
  assert.equal((await v.nav.pedir('POST', `/api/capacitaciones/${kid}/pasos/${paso.id}/visto`)).status, 404);

  await navA.pedir('PUT', panel(instA, `/capacitaciones/${kid}`), { titulo: 'Capacitación inicial de prueba', pasos: [propio, pendiente], activa: false });
  assert.equal((await v.nav.pedir('GET', `/api/capacitaciones/${kid}`)).status, 404, 'inactiva no se ve');
  assert.equal((await navA.pedir('GET', '/api/capacitaciones')).status, 403, 'el representante no usa la vista de voluntariado');
  assert.equal((await navB.pedir('PUT', panel(instB, `/capacitaciones/${kid}`), { titulo: 'Intento de otra institución', pasos: [] })).status, 404);
});

test('RN-25: se rechazan el valor 4, el texto libre y una segunda evaluación; solo evalúa la institución organizadora', { skip: omitir }, async () => {
  const v = await sesion(['voluntario']);
  const p = await participacion(instA, repA.id, v.id);
  const ruta = panel(instA, `/postulaciones-asesor/${p}/evaluacion`);
  assert.equal((await navA.pedir('POST', ruta, { asistencia: 4, trato: 2, cumplimiento: 3 })).datos.code, 'ESCALA_INVALIDA');
  assert.equal((await navA.pedir('POST', ruta, { asistencia: 3, trato: 2, cumplimiento: 3, comentario: 'Muy puntual' })).status, 400);
  assert.equal((await navB.pedir('POST', panel(instB, `/postulaciones-asesor/${p}/evaluacion`), { asistencia: 3, trato: 2, cumplimiento: 3 })).status, 404, 'otra institución no evalúa');
  assert.equal((await navA.pedir('POST', ruta, { asistencia: 3, trato: 2, cumplimiento: 3 })).status, 201);
  const segunda = await navA.pedir('POST', ruta, { asistencia: 1, trato: 1, cumplimiento: 1 });
  assert.equal(segunda.status, 409); assert.equal(segunda.datos.code, 'YA_EVALUADA');
  const activa = await participacion(instA, repA.id, (await sesion(['voluntario'])).id, 'activa');
  assert.equal((await navA.pedir('POST', panel(instA, `/postulaciones-asesor/${activa}/evaluacion`), { asistencia: 2, trato: 2, cumplimiento: 2 })).datos.code, 'ESTADO_INVALIDO');
  await assert.rejects(pool.query('UPDATE evaluaciones_asesor SET asistencia=4 WHERE postulacion_asesor_id=$1', [p]), (e) => e.code === '23514');
  const mias = await v.nav.pedir('GET', '/api/voluntarios/me/evaluaciones');
  assert.equal(mias.datos.evaluaciones.length, 1);
  assert.deepEqual([mias.datos.evaluaciones[0].asistencia, mias.datos.evaluaciones[0].etapa], [3, 1]);
  assert.equal(mias.datos.compartir, false, 'el consentimiento empieza desactivado');
});

test('RN-26: sin consentimiento otra institución no recibe ningún dato; el permiso es revocable', { skip: omitir }, async () => {
  const v = await sesion(['voluntario']);
  const enA = await participacion(instA, repA.id, v.id);
  await navA.pedir('POST', panel(instA, `/postulaciones-asesor/${enA}/evaluacion`), { asistencia: 3, trato: 3, cumplimiento: 2 });
  const enB = await participacion(instB, repB.id, v.id, 'pendiente');
  const resumen = () => navB.pedir('GET', panel(instB, `/postulaciones-asesor/${enB}/resumen-evaluaciones`));
  assert.deepEqual((await resumen()).datos, { compartido: false });
  assert.equal((await v.nav.pedir('PATCH', '/api/voluntarios/me/compartir-evaluaciones', { compartir: true })).status, 200);
  assert.deepEqual((await resumen()).datos, { compartido: true, evaluaciones: 1, asistencia: 3, trato: 3, cumplimiento: 2 });
  assert.equal((await navA.pedir('GET', panel(instA, `/postulaciones-asesor/${enB}/resumen-evaluaciones`))).status, 404, 'A no consulta una postulación de B');
  await v.nav.pedir('PATCH', '/api/voluntarios/me/compartir-evaluaciones', { compartir: false });
  assert.deepEqual((await resumen()).datos, { compartido: false }, 'revocar tiene efecto inmediato');
  // Con consentimiento pero sin solicitud vigente (retirada): tampoco.
  await v.nav.pedir('PATCH', '/api/voluntarios/me/compartir-evaluaciones', { compartir: true });
  await pool.query("UPDATE postulaciones_asesor SET estado='retirada' WHERE id=$1", [enB]);
  assert.deepEqual((await resumen()).datos, { compartido: false });
  assert.equal((await v.nav.pedir('PATCH', '/api/voluntarios/me/compartir-evaluaciones', { compartir: 'si' })).status, 400);
});

test('la administración asigna y retira el rol de revisor con motivo; nadie más puede', { skip: omitir }, async () => {
  const admin = await sesion(['administrador']);
  const persona = await crearCuenta(pool, { roles: ['voluntario'] });
  const ruta = `/api/admin/usuarios/${persona.id}/revisor`;
  assert.equal((await admin.nav.pedir('PATCH', ruta, { accion: 'otorgar', motivo: 'corto' })).status, 400);
  assert.equal((await admin.nav.pedir('PATCH', ruta, { accion: 'otorgar', motivo: 'Revisora independiente del piloto.' })).status, 200);
  assert.equal((await admin.nav.pedir('PATCH', ruta, { accion: 'otorgar', motivo: 'Revisora independiente del piloto.' })).status, 409);
  assert.equal((await admin.nav.pedir('PATCH', ruta, { accion: 'retirar', motivo: 'Terminó el periodo de revisión.' })).status, 200);
  const acciones = (await pool.query('SELECT accion FROM decisiones_usuarios WHERE usuario_objetivo_id=$1 ORDER BY id', [persona.id])).rows.map((r) => r.accion);
  assert.deepEqual(acciones, ['otorgar_revisor', 'retirar_revisor']);
  assert.equal((await navRev.pedir('PATCH', ruta, { accion: 'otorgar', motivo: 'Intento sin ser administración.' })).status, 403);
});
