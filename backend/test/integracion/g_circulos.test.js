// Incremento G: círculos de estudio y personas asesoras (RN-12, 17, 18, 20, 21, 22).
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { omitir, levantar, navegador, crearCuenta, crearInstitucion, entrar } from './entorno.js';
import { sumarMeses } from '../../src/lib/circulos.js';

let api, pool, base, rep, nav, inst, ruta, comunidad, mixteco, varianteA, varianteB, adminNav;
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
const masDias = (fecha, n) => { const d = new Date(`${fecha}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const MOTIVO = 'La comunidad pidió el círculo directamente a la institución.';

// Ajuste del 2026-12-09: el círculo ya no pide comunidad ni jornada de origen; el lugar se marca en el mapa.
const LUGAR = { lugar: 'Coicoyán de las Flores', ubicacionLat: 17.27, ubicacionLng: -98.27, ubicacionRef: 'Casa de salud' };
const circulo = (extra = {}) => ({
  titulo: 'Círculo de estudio de prueba', descripcion: 'Círculo ficticio creado por las pruebas automáticas de la versión 2.',
  ...LUGAR, tipo: 'espanol', inicio: hoy, fin: sumarMeses(hoy, 8),
  horario: 'Lunes y miércoles de 17:00 a 19:00', horasSemana: 4,
  etapas: [{ modulo: 'Módulo 1: La palabra', inicio: hoy, fin: sumarMeses(hoy, 3), vacantes: 2 }], ...extra,
});
async function crearPublicado(extra) {
  const c = await nav.pedir('POST', ruta, circulo(extra));
  assert.equal(c.status, 201, JSON.stringify(c.datos));
  assert.equal((await nav.pedir('PATCH', `${ruta}/${c.datos.circulo.id}/estado`, { accion: 'enviar' })).status, 200);
  const r = await adminNav.pedir('PATCH', `/api/admin/circulos/${c.datos.circulo.id}`, { decision: 'aprobar' });
  assert.equal(r.status, 200, JSON.stringify(r.datos));
  const etapa = (await pool.query('SELECT id::text FROM circulo_etapas WHERE circulo_id=$1 ORDER BY orden', [c.datos.circulo.id])).rows.map((r) => r.id);
  return { id: String(c.datos.circulo.id), etapas: etapa };
}
async function voluntario(lenguas = []) {
  const v = await crearCuenta(pool, { roles: ['voluntario'] });
  await pool.query("INSERT INTO perfiles_voluntario (usuario_id, disponibilidad) VALUES ($1,'variable')", [v.id]);
  for (const [lengua, variante] of lenguas) await pool.query("INSERT INTO voluntario_lengua (usuario_id, lengua_id, variante_id, nivel) VALUES ($1,$2,$3,'fluido')", [v.id, lengua, variante]);
  const n = navegador(base); await entrar(n, v);
  return { ...v, nav: n };
}
const postular = (v, etapaId) => v.nav.pedir('POST', '/api/postulaciones-asesor', { etapaId });
const idPostulacion = async (v, etapaId) => String((await pool.query('SELECT id FROM postulaciones_asesor WHERE voluntario_id=$1 AND etapa_id=$2', [v.id, etapaId])).rows[0].id);
const panel = (sufijo) => `/api/panel-institucional/instituciones/${inst}${sufijo}`;
const aceptar = (pid) => nav.pedir('PATCH', panel(`/postulaciones-asesor/${pid}/decision`), { estado: 'aceptada', requisitosConfirmados: true });

before(async () => {
  if (omitir) return;
  api = await levantar(); pool = api.pool; base = api.base;
  rep = await crearCuenta(pool, { roles: ['representante'], tipo: 'institucion' });
  inst = await crearInstitucion(pool, { representante: rep.id });
  ruta = panel('/circulos');
  nav = navegador(base);
  assert.equal((await entrar(nav, rep)).status, 200);
  const admin = await crearCuenta(pool, { roles: ['administrador'] });
  adminNav = navegador(base);
  assert.equal((await entrar(adminNav, admin)).status, 200);
  comunidad = String((await pool.query("SELECT c.id FROM comunidades c JOIN municipios m ON m.id=c.municipio_id WHERE m.nombre='Coicoyán de las Flores' LIMIT 1")).rows[0].id);
  mixteco = String((await pool.query("SELECT id FROM lenguas WHERE nombre='Mixteco'")).rows[0].id);
  // Variantes ficticias SOLO para las pruebas: la base de prueba se borra al terminar.
  varianteA = String((await pool.query("INSERT INTO variantes (lengua_id, nombre) VALUES ($1,'Variante ficticia A') RETURNING id", [mixteco])).rows[0].id);
  varianteB = String((await pool.query("INSERT INTO variantes (lengua_id, nombre) VALUES ($1,'Variante ficticia B') RETURNING id", [mixteco])).rows[0].id);
});
after(async () => { if (api) await api.cerrar(); });
beforeEach(async () => { if (!omitir) (await import('../../src/lib/limits.js')).reiniciarLimitesParaPruebas(); });

test('RN-12: se aceptan 10 meses (español) y 24 (bilingüe); se rechaza un día más sin prórroga', { skip: omitir }, async () => {
  const etapas = [];
  assert.equal((await nav.pedir('POST', ruta, circulo({ fin: sumarMeses(hoy, 10), etapas }))).status, 201);
  const esp = await nav.pedir('POST', ruta, circulo({ fin: masDias(sumarMeses(hoy, 10), 1), etapas }));
  assert.equal(esp.status, 422); assert.equal(esp.datos.code, 'DURACION_CIRCULO');
  const bil = { tipo: 'bilingue', lenguaId: mixteco, varianteId: varianteA, etapas };
  assert.equal((await nav.pedir('POST', ruta, circulo({ ...bil, fin: sumarMeses(hoy, 24) }))).status, 201);
  const largo = await nav.pedir('POST', ruta, circulo({ ...bil, fin: masDias(sumarMeses(hoy, 24), 1) }));
  assert.equal(largo.status, 422); assert.equal(largo.datos.code, 'DURACION_CIRCULO');
  const prorroga = await nav.pedir('POST', ruta, circulo({ ...bil, fin: masDias(sumarMeses(hoy, 24), 1), motivoProrroga: 'El grupo necesita más tiempo por la temporada de lluvias.' }));
  assert.equal(prorroga.status, 201);
  // La base también lo impide (CHECK circulo_duracion).
  await assert.rejects(pool.query(`UPDATE circulos SET fin = inicio + INTERVAL '11 months' WHERE tipo='espanol'`), (e) => e.code === '23514');
});

test('RN-18: se rechazan etapas de 5 meses (español) y 7 (bilingüe)', { skip: omitir }, async () => {
  const cinco = await nav.pedir('POST', ruta, circulo({ etapas: [{ modulo: 'Módulo largo', inicio: hoy, fin: sumarMeses(hoy, 5), vacantes: 1 }] }));
  assert.equal(cinco.status, 422); assert.equal(cinco.datos.code, 'DURACION_ETAPA');
  const siete = await nav.pedir('POST', ruta, circulo({ tipo: 'bilingue', lenguaId: mixteco, varianteId: varianteA, fin: sumarMeses(hoy, 12),
    etapas: [{ modulo: 'Módulo largo', inicio: hoy, fin: sumarMeses(hoy, 7), vacantes: 1 }] }));
  assert.equal(siete.status, 422); assert.equal(siete.datos.code, 'DURACION_ETAPA');
});

test('Ajuste 2026-12-09: sin comunidad ni jornada se crea; si llegan, la jornada debe estar finalizada y RN-13 aplica', { skip: omitir }, async () => {
  const sin = await nav.pedir('POST', ruta, circulo());
  assert.equal(sin.status, 201, JSON.stringify(sin.datos));
  const fila = (await pool.query('SELECT comunidad_id, lugar, ubicacion_ref FROM circulos WHERE id=$1', [sin.datos.circulo.id])).rows[0];
  assert.equal(fila.comunidad_id, null); assert.equal(fila.lugar, 'Coicoyán de las Flores'); assert.equal(fila.ubicacion_ref, 'Casa de salud');
  const j = (await pool.query(`INSERT INTO jornadas (institucion_id, comunidad_id, creado_por, titulo, descripcion, inicio, fin, cupo, estado)
    VALUES ($1,$2,$3,'Jornada de origen de prueba','Jornada creada por las pruebas para originar un círculo.', now() - interval '9 days', now() - interval '8 days', 5, 'cerrada') RETURNING id`,
  [inst, comunidad, rep.id])).rows[0].id;
  const abierta = await nav.pedir('POST', ruta, circulo({ motivoSinJornada: '', jornadaId: String(j) }));
  assert.equal(abierta.datos.code, 'JORNADA_ORIGEN_INVALIDA');
  await pool.query("UPDATE jornadas SET estado='finalizada' WHERE id=$1", [j]);
  assert.equal((await nav.pedir('POST', ruta, circulo({ motivoSinJornada: '', jornadaId: String(j) }))).status, 201);
  const urbana = (await pool.query(`INSERT INTO comunidades (nombre, municipio, region, municipio_id) SELECT 'Colonia de prueba G', m.nombre, m.region, m.id
    FROM municipios m WHERE m.nombre='Oaxaca de Juárez' RETURNING id`)).rows[0].id;
  assert.equal((await nav.pedir('POST', ruta, circulo({ comunidadId: String(urbana) }))).datos.code, 'MUNICIPIO_NO_PRIORITARIO');
  assert.equal((await nav.pedir('POST', ruta, circulo({ comunidadId: comunidad, motivoSinJornada: MOTIVO }))).status, 201, 'formato anterior');
});

test('enviar a revisión exige etapas y lugar; RN-21: no inicia quien no tiene la formación confirmada', { skip: omitir }, async () => {
  const vacio = await nav.pedir('POST', ruta, circulo({ etapas: [] }));
  assert.equal((await nav.pedir('PATCH', `${ruta}/${vacio.datos.circulo.id}/estado`, { accion: 'enviar' })).datos.code, 'SIN_ETAPAS');
  const sinLugar = await nav.pedir('POST', ruta, circulo({ lugar: '', ubicacionLat: null, ubicacionLng: null, ubicacionRef: '' }));
  assert.equal((await nav.pedir('PATCH', `${ruta}/${sinLugar.datos.circulo.id}/estado`, { accion: 'enviar' })).datos.code, 'SIN_LUGAR');
  assert.equal((await nav.pedir('PATCH', `${ruta}/${sinLugar.datos.circulo.id}/estado`, { accion: 'publicar' })).status, 400, 'la institución ya no publica');

  const c = await crearPublicado();
  const a = await voluntario();
  assert.equal((await postular(a, c.etapas[0])).status, 201);
  assert.equal((await postular(a, c.etapas[0])).status, 409, 'no se postula dos veces');
  const pid = await idPostulacion(a, c.etapas[0]);
  const sinRequisitos = await nav.pedir('PATCH', panel(`/postulaciones-asesor/${pid}/decision`), { estado: 'aceptada' });
  assert.equal(sinRequisitos.datos.code, 'REQUISITOS_NO_CONFIRMADOS');
  assert.equal((await aceptar(pid)).status, 200);
  const iniciar = await nav.pedir('PATCH', `${ruta}/${c.id}/estado`, { accion: 'iniciar' });
  assert.equal(iniciar.status, 409); assert.equal(iniciar.datos.code, 'SIN_ASESOR_ACTIVO', 'aceptada pero sin formación');
  await assert.rejects(pool.query("UPDATE postulaciones_asesor SET estado='activa' WHERE id=$1", [pid]), (e) => e.code === '23514', 'la base exige la formación');
  const formacion = await nav.pedir('PATCH', panel(`/postulaciones-asesor/${pid}/formacion`), { horas: 20 });
  assert.equal(formacion.status, 200);
  assert.match(formacion.datos.aviso, /24 horas/, 'la referencia se muestra, no bloquea');
  assert.equal((await nav.pedir('PATCH', `${ruta}/${c.id}/estado`, { accion: 'iniciar' })).status, 200);
});

test('RN-22: entra un reemplazo con el círculo en curso mientras haya vacantes', { skip: omitir }, async () => {
  const c = await crearPublicado();
  const [a, b, d] = [await voluntario(), await voluntario(), await voluntario()];
  await postular(a, c.etapas[0]);
  const pa = await idPostulacion(a, c.etapas[0]);
  await aceptar(pa);
  await nav.pedir('PATCH', panel(`/postulaciones-asesor/${pa}/formacion`), { horas: 30 });
  assert.equal((await nav.pedir('PATCH', `${ruta}/${c.id}/estado`, { accion: 'iniciar' })).status, 200);
  assert.equal((await postular(b, c.etapas[0])).status, 201, 'postulación con el círculo en curso');
  const pb = await idPostulacion(b, c.etapas[0]);
  assert.equal((await aceptar(pb)).status, 200);
  const llena = await postular(d, c.etapas[0]);
  assert.equal(llena.status, 409); assert.equal(llena.datos.code, 'SIN_VACANTES');
  assert.equal((await nav.pedir('PATCH', panel(`/postulaciones-asesor/${pb}/baja`), { motivo: 'Cambió de residencia y no puede continuar.' })).status, 200);
  assert.equal((await postular(d, c.etapas[0])).status, 201, 'la baja libera la vacante para un reemplazo');
  assert.equal((await aceptar(await idPostulacion(d, c.etapas[0]))).status, 200);
});

test('dos aceptaciones simultáneas no rebasan las vacantes', { skip: omitir }, async () => {
  const c = await crearPublicado({ etapas: [{ modulo: 'Módulo único', inicio: hoy, fin: sumarMeses(hoy, 2), vacantes: 1 }] });
  const [a, b] = [await voluntario(), await voluntario()];
  await postular(a, c.etapas[0]); await postular(b, c.etapas[0]);
  const [r1, r2] = await Promise.all([aceptar(await idPostulacion(a, c.etapas[0])), aceptar(await idPostulacion(b, c.etapas[0]))]);
  assert.deepEqual([r1.status, r2.status].sort(), [200, 409]);
  const ocupadas = Number((await pool.query("SELECT COUNT(*) FROM postulaciones_asesor WHERE etapa_id=$1 AND estado IN ('aceptada','activa')", [c.etapas[0]])).rows[0].count);
  assert.equal(ocupadas, 1);
});

test('RN-20: en un círculo bilingüe se rechaza a quien declara otra variante o solo la lengua', { skip: omitir }, async () => {
  const c = await crearPublicado({ tipo: 'bilingue', lenguaId: mixteco, varianteId: varianteA, fin: sumarMeses(hoy, 12),
    etapas: [{ modulo: 'Módulo bilingüe', inicio: hoy, fin: sumarMeses(hoy, 5), vacantes: 3 }] });
  const otra = await voluntario([[mixteco, varianteB]]);
  const r = await postular(otra, c.etapas[0]);
  assert.equal(r.status, 422); assert.equal(r.datos.code, 'LENGUA_NO_COMPATIBLE');
  assert.equal((await postular(await voluntario([[mixteco, null]]), c.etapas[0])).status, 422, 'solo la lengua no basta');
  assert.equal((await postular(await voluntario([[mixteco, varianteA]]), c.etapas[0])).status, 201);
});

test('cerrar una etapa guarda totales sin nombres; cancelar rechaza pendientes y da de baja a los activos', { skip: omitir }, async () => {
  const c = await crearPublicado();
  const [a, b] = [await voluntario(), await voluntario()];
  await postular(a, c.etapas[0]);
  const pa = await idPostulacion(a, c.etapas[0]);
  await aceptar(pa); await nav.pedir('PATCH', panel(`/postulaciones-asesor/${pa}/formacion`), { horas: 24 });
  await nav.pedir('PATCH', `${ruta}/${c.id}/estado`, { accion: 'iniciar' });
  await postular(b, c.etapas[0]);
  const cancelar = await nav.pedir('PATCH', `${ruta}/${c.id}/estado`, { accion: 'cancelar', motivo: 'La sede comunitaria dejó de estar disponible.' });
  assert.equal(cancelar.status, 200);
  const estados = (await pool.query('SELECT voluntario_id::text, estado FROM postulaciones_asesor WHERE etapa_id=$1 ORDER BY id', [c.etapas[0]])).rows;
  assert.deepEqual(estados, [{ voluntario_id: a.id, estado: 'baja' }, { voluntario_id: b.id, estado: 'rechazada' }]);

  const c2 = await crearPublicado();
  const d = await voluntario();
  await postular(d, c2.etapas[0]);
  const pd = await idPostulacion(d, c2.etapas[0]);
  await aceptar(pd); await nav.pedir('PATCH', panel(`/postulaciones-asesor/${pd}/formacion`), { horas: 24 });
  await nav.pedir('PATCH', `${ruta}/${c2.id}/estado`, { accion: 'iniciar' });
  const cierre = await nav.pedir('PATCH', panel(`/etapas/${c2.etapas[0]}/cerrar`), { personasActivas: 9, personasConcluyeron: 7 });
  assert.equal(cierre.status, 200);
  assert.equal((await pool.query('SELECT estado FROM postulaciones_asesor WHERE id=$1', [pd])).rows[0].estado, 'concluida');
  // La persona puede reutilizar su formación en otro círculo de la misma institución y tipo.
  const c3 = await crearPublicado();
  await postular(d, c3.etapas[0]);
  const p3 = await idPostulacion(d, c3.etapas[0]);
  await aceptar(p3);
  const reutiliza = await nav.pedir('PATCH', panel(`/postulaciones-asesor/${p3}/formacion`), { reutilizar: true });
  assert.equal(reutiliza.status, 200); assert.equal(reutiliza.datos.postulacion.formacionHoras, 24);
});

test('público sin datos personales; permisos de voluntariado, representante y otra institución', { skip: omitir }, async () => {
  const c = await crearPublicado();
  const visitante = navegador(base);
  const lista = await visitante.pedir('GET', '/api/circulos');
  assert.equal(lista.status, 200);
  const uno = lista.datos.circulos.find((x) => String(x.id) === c.id);
  assert.ok(uno && uno.etapas[0].libres === 2);
  assert.ok(!JSON.stringify(lista.datos).includes('@'), 'no aparece ningún correo');
  assert.equal((await visitante.pedir('GET', `/api/circulos/${c.id}`)).status, 200);
  const borrador = await nav.pedir('POST', ruta, circulo());
  assert.equal((await visitante.pedir('GET', `/api/circulos/${borrador.datos.circulo.id}`)).status, 404, 'el borrador no es público');

  assert.equal((await visitante.pedir('POST', '/api/postulaciones-asesor', { etapaId: c.etapas[0] })).status, 401);
  assert.equal((await nav.pedir('POST', '/api/postulaciones-asesor', { etapaId: c.etapas[0] })).status, 403, 'el representante no se postula');
  const sinAceptar = await crearCuenta(pool, { roles: ['voluntario'], aceptado: false });
  const ns = navegador(base); await entrar(ns, sinAceptar);
  assert.equal((await ns.pedir('POST', '/api/postulaciones-asesor', { etapaId: c.etapas[0] })).datos.code, 'ACEPTACION_PENDIENTE');

  const otro = await crearCuenta(pool, { roles: ['representante'], tipo: 'institucion' });
  await crearInstitucion(pool, { representante: otro.id });
  const no = navegador(base); await entrar(no, otro);
  assert.equal((await no.pedir('GET', ruta)).status, 403, 'otra institución no ve estos círculos');
  assert.equal((await no.pedir('PATCH', `${ruta}/${c.id}/estado`, { accion: 'cancelar', motivo: 'Intento desde otra institución.' })).status, 403);
  const v = await voluntario();
  assert.equal((await v.nav.pedir('GET', ruta)).status, 403);
});

test('Ajuste 2026-12-09: la administración revisa el círculo: devolver con observaciones, corregir, aprobar y publicar', { skip: omitir }, async () => {
  const c = await nav.pedir('POST', ruta, circulo());
  const id = c.datos.circulo.id, rev = `/api/admin/circulos/${id}`;
  assert.equal((await nav.pedir('PATCH', `${ruta}/${id}/estado`, { accion: 'enviar' })).status, 200);
  assert.equal((await nav.pedir('PUT', `${ruta}/${id}`, circulo())).status, 409, 'en revisión no se edita');
  const visitante = navegador(base);
  assert.equal((await visitante.pedir('GET', `/api/circulos/${id}`)).status, 404, 'en revisión todavía no es público');
  // Quitar el lugar de un círculo en revisión no se permite (CHECK de la 016).
  assert.equal((await nav.pedir('PUT', `/api/ubicaciones/instituciones/${inst}/circulos/${id}`, {})).status, 409);

  assert.equal((await nav.pedir('GET', '/api/admin/circulos')).status, 403, 'el representante no revisa');
  const lista = await adminNav.pedir('GET', '/api/admin/circulos');
  const enLista = lista.datos.circulos.find((x) => String(x.id) === String(id));
  assert.ok(enLista && enLista.puedeRevisar && enLista.ubicacionLat === 17.27, 'la administración ve el punto exacto');
  assert.equal((await adminNav.pedir('PATCH', rev, { decision: 'devolver', motivo: 'corto' })).status, 400);
  assert.equal((await adminNav.pedir('PATCH', rev, { decision: 'devolver', motivo: 'Corrige el horario: no coincide con las horas.' })).status, 200);
  const devuelto = (await nav.pedir('GET', ruta)).datos.circulos.find((x) => String(x.id) === String(id));
  assert.equal(devuelto.estado, 'borrador'); assert.match(devuelto.observacionRevision, /horario/);
  assert.equal((await nav.pedir('PUT', `${ruta}/${id}`, circulo({ horario: 'Martes y jueves de 16:00 a 18:00' }))).status, 200, 'se corrige');
  assert.equal((await nav.pedir('PATCH', `${ruta}/${id}/estado`, { accion: 'enviar' })).status, 200);
  assert.equal((await adminNav.pedir('PATCH', rev, { decision: 'aprobar' })).status, 200);
  assert.equal((await adminNav.pedir('PATCH', rev, { decision: 'aprobar' })).datos.code, 'ESTADO_INVALIDO', 'no se aprueba dos veces');
  const publico = await visitante.pedir('GET', `/api/circulos/${id}`);
  assert.equal(publico.status, 200); assert.equal(publico.datos.circulo.lugar, 'Coicoyán de las Flores');
  assert.ok(!('ubicacion_lat' in publico.datos.circulo) && !JSON.stringify(publico.datos).includes('17.27'), 'el punto exacto no es público');

  // Conflicto de interés: una cuenta de administración vinculada a la institución no decide.
  const c2 = await nav.pedir('POST', ruta, circulo());
  await nav.pedir('PATCH', `${ruta}/${c2.datos.circulo.id}/estado`, { accion: 'enviar' });
  await pool.query("INSERT INTO usuario_rol (usuario_id, rol_id) SELECT $1, id FROM roles WHERE codigo='administrador'", [rep.id]);
  const propio = await nav.pedir('PATCH', `/api/admin/circulos/${c2.datos.circulo.id}`, { decision: 'aprobar' });
  await pool.query("DELETE FROM usuario_rol WHERE usuario_id=$1 AND rol_id=(SELECT id FROM roles WHERE codigo='administrador')", [rep.id]);
  assert.equal(propio.status, 403); assert.equal(propio.datos.code, 'CONFLICTO_INTERES');
});
