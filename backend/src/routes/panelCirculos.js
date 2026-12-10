// Círculos de estudio en el panel institucional (Incremento G: DEC-06, DEC-07).
// Se monta en /api/panel-institucional/instituciones/:id. Cada ruta exige: sesión de representante (RN-14),
// pertenencia activa a una institución verificada y, en escrituras, mismo origen.
import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { exigirInstitucion, municipioDeComunidad, hoyEnOaxaca, transaccion, Rechazo, falla } from './comun.js';
import { sameOriginWrite, limitRequests } from '../lib/limits.js';
import { revisarMunicipio } from '../lib/municipioPrioritario.js';
import { validarUbicacion, traeUbicacion } from '../lib/ubicacion.js';

/** Incremento K: guarda el lugar exacto si el formulario lo trae. */
async function guardarLugar(client, circuloId, body) {
  if (!traeUbicacion(body)) return;
  const lugar = validarUbicacion(body);
  if (!lugar.ok) throw new Rechazo(lugar);
  await client.query('UPDATE circulos SET ubicacion_lat=$1, ubicacion_lng=$2, ubicacion_ref=$3 WHERE id=$4', [lugar.value.lat, lugar.value.lng, lugar.value.ref, circuloId]);
}
import { validarCirculo, transicionCirculo, etapaAdmite, cumpleLengua, validarDecisionAsesor, validarFormacion,
  validarCierreEtapa, OCUPAN_VACANTE, LIMITES } from '../lib/circulos.js';
import { sendAsesorDecisionEmail, sendAsesorBajaEmail, sendCirculoCanceladoEmail } from '../services/email.js';

const router = Router({ mergeParams: true });
const validId = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
const sinCache = (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };
const lectura = [sinCache, exigirSesion({ rol: 'representante' }), exigirInstitucion];
const escritura = [sinCache, exigirSesion({ rol: 'representante' }), sameOriginWrite, limitRequests({ prefix: 'panel-circulos', max: 60, windowMs: 15 * 60_000 }), exigirInstitucion];
const enTransaccion = (res, fn) => transaccion(res, fn, 'círculos');

// ----- Consultas -----
const SELECT_PANEL = `SELECT ci.id, ci.titulo, ci.descripcion, ci.tipo, ci.inicio::text, ci.fin::text, ci.horario,
    ci.horas_semana::float AS "horasSemana", ci.apoyo_ofrecido AS "apoyoOfrecido", ci.apoyo_detalle AS "apoyoDetalle",
    ci.estado, ci.motivo_sin_jornada AS "motivoSinJornada", ci.motivo_prorroga AS "motivoProrroga", ci.motivo_cancelacion AS "motivoCancelacion",
    ci.jornada_id::text AS "jornadaId", ci.comunidad_id::text AS "comunidadId", ci.lengua_id::text AS "lenguaId", ci.variante_id::text AS "varianteId",
    l.nombre AS lengua, v.nombre AS variante, c.nombre AS comunidad, c.municipio, c.region,
    -- Lugar público: la localidad que escribe la institución; en círculos anteriores, su comunidad.
    COALESCE(ci.lugar, c.nombre || ', ' || c.municipio) AS lugar, ci.lugar AS "lugarTexto",
    ci.ubicacion_lat::float AS "ubicacionLat", ci.ubicacion_lng::float AS "ubicacionLng", ci.ubicacion_ref AS "ubicacionRef",
    ci.observacion_revision AS "observacionRevision", ci.enviado_revision_en AS "enviadoRevisionEn",
    COALESCE((SELECT json_agg(json_build_object('id', e.id, 'orden', e.orden, 'modulo', e.modulo, 'inicio', e.inicio, 'fin', e.fin,
        'vacantes', e.vacantes, 'cerradaEn', e.cerrada_en, 'personasActivas', e.personas_activas, 'personasConcluyeron', e.personas_concluyeron,
        'pendientes', (SELECT COUNT(*) FROM postulaciones_asesor pa WHERE pa.etapa_id=e.id AND pa.estado='pendiente'),
        'ocupadas', (SELECT COUNT(*) FROM postulaciones_asesor pa WHERE pa.etapa_id=e.id AND pa.estado IN ('aceptada','activa')),
        'activos', (SELECT COUNT(*) FROM postulaciones_asesor pa WHERE pa.etapa_id=e.id AND pa.estado='activa'),
        'porConfirmar', (SELECT COUNT(*) FROM postulaciones_asesor pa WHERE pa.etapa_id=e.id AND pa.estado='aceptada')) ORDER BY e.orden)
      FROM circulo_etapas e WHERE e.circulo_id=ci.id), '[]'::json) AS etapas
  FROM circulos ci LEFT JOIN comunidades c ON c.id=ci.comunidad_id
  LEFT JOIN lenguas l ON l.id=ci.lengua_id LEFT JOIN variantes v ON v.id=ci.variante_id`;

router.get('/circulos', lectura, async (req, res) => {
  try {
    const circulos = await pool.query(`${SELECT_PANEL} WHERE ci.institucion_id=$1
      ORDER BY CASE ci.estado WHEN 'en_curso' THEN 0 WHEN 'publicado' THEN 1 WHEN 'en_revision' THEN 2 WHEN 'borrador' THEN 3 ELSE 4 END, ci.inicio DESC LIMIT 100`, [req.params.id]);
    res.json({ circulos: circulos.rows, limites: LIMITES });
  } catch (error) {
    console.error('Error listar circulos:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar los círculos.' });
  }
});

router.get('/circulos/:circuloId', lectura, async (req, res) => {
  if (!validId(req.params.circuloId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Círculo inválido.' });
  const r = await pool.query(`${SELECT_PANEL} WHERE ci.id=$1 AND ci.institucion_id=$2`, [req.params.circuloId, req.params.id]).catch(() => null);
  if (!r) return res.status(500).json({ message: 'No fue posible consultar el círculo.' });
  if (!r.rowCount) return res.status(404).json({ code: 'NO_ENCONTRADO', message: 'Círculo no encontrado.' });
  res.json({ circulo: r.rows[0] });
});

// ----- Crear y editar (las etapas van dentro del círculo y se guardan en la misma transacción) -----
async function comprobarCirculo(client, institucionId, v) {
  if (v.comunidadId) { // Solo si llega (círculos anteriores): RN-13. Desde el 2026-12-09 el lugar se marca en el mapa.
    const municipio = revisarMunicipio(await municipioDeComunidad(client, v.comunidadId));
    if (!municipio.ok) throw new Rechazo(municipio);
  }
  if (v.jornadaId) { // RN-17: la jornada de origen es de la misma institución y está finalizada.
    const j = await client.query("SELECT 1 FROM jornadas WHERE id=$1 AND institucion_id=$2 AND estado='finalizada'", [v.jornadaId, institucionId]);
    if (!j.rowCount) throw new Rechazo({ status: 422, code: 'JORNADA_ORIGEN_INVALIDA', message: 'La jornada de origen debe ser de tu institución y estar finalizada.' });
  }
  if (v.tipo === 'bilingue') { // RN-20: la lengua no es español y la variante es de esa lengua.
    const l = await client.query(`SELECT 1 FROM variantes v JOIN lenguas l ON l.id=v.lengua_id
      WHERE v.id=$1 AND v.lengua_id=$2 AND lower(l.nombre) NOT IN ('español','espanol')`, [v.varianteId, v.lenguaId]);
    if (!l.rowCount) throw new Rechazo({ status: 422, code: 'LENGUA_REQUERIDA', message: 'Elige una lengua originaria y una variante de esa lengua.' });
  }
}
async function guardarEtapas(client, circuloId, tipo, etapas) {
  await client.query('DELETE FROM circulo_etapas WHERE circulo_id=$1', [circuloId]);
  for (const e of etapas) {
    await client.query(`INSERT INTO circulo_etapas (circulo_id, tipo, orden, modulo, inicio, fin, vacantes) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [circuloId, tipo, e.orden, e.modulo, e.inicio, e.fin, e.vacantes]);
  }
}
const columnas = (v) => [v.comunidadId, v.jornadaId, v.motivoSinJornada, v.titulo, v.descripcion, v.tipo, v.lenguaId, v.varianteId,
  v.inicio, v.fin, v.motivoProrroga, v.horario, v.horasSemana, v.apoyoOfrecido, v.apoyoDetalle, v.lugar];

router.post('/circulos', escritura, async (req, res) => {
  const checked = validarCirculo(req.body);
  if (!checked.ok) return falla(res, checked);
  const v = checked.value;
  const r = await enTransaccion(res, async (client) => {
    await comprobarCirculo(client, req.params.id, v);
    const c = (await client.query(`INSERT INTO circulos (institucion_id, creado_por, comunidad_id, jornada_id, motivo_sin_jornada, titulo, descripcion,
        tipo, lengua_id, variante_id, inicio, fin, motivo_prorroga, horario, horas_semana, apoyo_ofrecido, apoyo_detalle, lugar)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id, titulo, estado`, [req.params.id, req.cuenta.id, ...columnas(v)])).rows[0];
    await guardarEtapas(client, c.id, v.tipo, v.etapas);
    await guardarLugar(client, c.id, req.body);
    return c;
  });
  if (r) res.status(201).json({ message: 'Círculo guardado como borrador.', circulo: r });
});

router.put('/circulos/:circuloId', escritura, async (req, res) => {
  if (!validId(req.params.circuloId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Círculo inválido.' });
  const checked = validarCirculo(req.body);
  if (!checked.ok) return falla(res, checked);
  const v = checked.value;
  const r = await enTransaccion(res, async (client) => {
    const actual = (await client.query('SELECT estado FROM circulos WHERE id=$1 AND institucion_id=$2 FOR UPDATE', [req.params.circuloId, req.params.id])).rows[0];
    if (!actual) throw new Rechazo({ status: 404, code: 'NO_ENCONTRADO', message: 'Círculo no encontrado.' });
    if (actual.estado !== 'borrador') throw new Rechazo({ status: 409, code: 'ESTADO_INVALIDO', message: 'Solo se edita un círculo en borrador.' });
    await comprobarCirculo(client, req.params.id, v);
    const c = (await client.query(`UPDATE circulos SET comunidad_id=$3, jornada_id=$4, motivo_sin_jornada=$5, titulo=$6, descripcion=$7, tipo=$8,
        lengua_id=$9, variante_id=$10, inicio=$11, fin=$12, motivo_prorroga=$13, horario=$14, horas_semana=$15, apoyo_ofrecido=$16, apoyo_detalle=$17, lugar=$18
      WHERE id=$1 AND institucion_id=$2 RETURNING id, titulo, estado`, [req.params.circuloId, req.params.id, ...columnas(v)])).rows[0];
    await guardarEtapas(client, c.id, v.tipo, v.etapas);
    await guardarLugar(client, c.id, req.body);
    return c;
  });
  if (r) res.json({ message: 'Borrador actualizado.', circulo: r });
});

// ----- Estados del círculo -----
router.patch('/circulos/:circuloId/estado', escritura, async (req, res) => {
  if (!validId(req.params.circuloId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Círculo inválido.' });
  const avisos = [];
  const r = await enTransaccion(res, async (client) => {
    const c = (await client.query(`SELECT id, titulo, estado, (ubicacion_lat IS NOT NULL AND char_length(trim(coalesce(lugar,''))) >= 3) AS con_lugar
      FROM circulos WHERE id=$1 AND institucion_id=$2 FOR UPDATE`,
      [req.params.circuloId, req.params.id])).rows[0];
    if (!c) throw new Rechazo({ status: 404, code: 'NO_ENCONTRADO', message: 'Círculo no encontrado.' });
    const conteo = (await client.query(`SELECT COUNT(*)::int AS etapas,
        COALESCE(SUM((SELECT COUNT(*) FROM postulaciones_asesor pa WHERE pa.etapa_id=e.id AND pa.estado='activa')) FILTER (WHERE e.orden=1), 0)::int AS activos
      FROM circulo_etapas e WHERE e.circulo_id=$1`, [c.id])).rows[0];
    const t = transicionCirculo({ estado: c.estado, accion: req.body?.accion, etapas: conteo.etapas, conLugar: c.con_lugar,
      activosPrimeraEtapa: conteo.activos, motivo: req.body?.motivo });
    if (!t.ok) throw new Rechazo(t);
    if (t.estado === 'en_revision') { // la administración lo revisa y lo publica (o lo devuelve con observaciones)
      await client.query('UPDATE circulos SET enviado_revision_en=now(), observacion_revision=NULL, revisado_por=NULL, revisado_en=NULL WHERE id=$1', [c.id]);
    }
    if (t.estado === 'cancelado') {
      // Las solicitudes pendientes se rechazan; los asesores aceptados o activos pasan a baja. Todos reciben aviso.
      const afectadas = (await client.query(`UPDATE postulaciones_asesor pa SET estado=CASE WHEN pa.estado='pendiente' THEN 'rechazada' ELSE 'baja' END, actualizada_en=now()
        FROM circulo_etapas e, usuarios u WHERE e.id=pa.etapa_id AND e.circulo_id=$1 AND u.id=pa.voluntario_id AND pa.estado IN ('pendiente','aceptada','activa')
        RETURNING u.correo, u.nombre`, [c.id])).rows;
      for (const a of afectadas) avisos.push({ ...a, circulo: c.titulo, institucion: req.institucion.nombre, motivo: t.motivo });
    }
    await client.query('UPDATE circulos SET estado=$2, motivo_cancelacion=COALESCE($3, motivo_cancelacion) WHERE id=$1', [c.id, t.estado, t.motivo || null]);
    return { id: c.id, estado: t.estado };
  });
  if (!r) return;
  for (const a of avisos) sendCirculoCanceladoEmail(a.correo, a).catch((e) => console.error('No se pudo avisar la cancelación:', e.message));
  const mensajes = { en_revision: 'Círculo enviado a revisión. Cuando la administración lo apruebe se publicará y podrá recibir solicitudes.', en_curso: 'El círculo inició.', concluido: 'Círculo concluido.', cancelado: 'Círculo cancelado. Se avisó por correo a las personas postuladas.' };
  res.json({ message: mensajes[r.estado], circulo: r });
});

// ----- Etapas -----
async function etapaPropia(client, etapaId, institucionId, bloquear = false) {
  return (await client.query(`SELECT e.id, e.orden, e.modulo, e.vacantes, e.fin::text, e.cerrada_en, ci.id AS circulo_id, ci.titulo, ci.estado AS estado_circulo,
      ci.tipo, ci.lengua_id, ci.variante_id
    FROM circulo_etapas e JOIN circulos ci ON ci.id=e.circulo_id WHERE e.id=$1 AND ci.institucion_id=$2 ${bloquear ? 'FOR UPDATE OF e' : ''}`,
  [etapaId, institucionId])).rows[0] || null;
}

router.patch('/etapas/:etapaId/cerrar', escritura, async (req, res) => {
  if (!validId(req.params.etapaId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Etapa inválida.' });
  const totales = validarCierreEtapa(req.body);
  if (!totales.ok) return falla(res, totales);
  const r = await enTransaccion(res, async (client) => {
    const e = await etapaPropia(client, req.params.etapaId, req.params.id, true);
    if (!e) throw new Rechazo({ status: 404, code: 'NO_ENCONTRADA', message: 'Etapa no encontrada.' });
    if (e.cerrada_en) throw new Rechazo({ status: 409, code: 'ESTADO_INVALIDO', message: 'Esta etapa ya se cerró.' });
    if (e.estado_circulo !== 'en_curso') throw new Rechazo({ status: 409, code: 'ESTADO_INVALIDO', message: 'Solo se cierran etapas de un círculo en curso.' });
    await client.query('UPDATE circulo_etapas SET personas_activas=$2, personas_concluyeron=$3, cerrada_en=now() WHERE id=$1', [e.id, totales.personasActivas, totales.personasConcluyeron]);
    const concluidas = await client.query("UPDATE postulaciones_asesor SET estado='concluida', actualizada_en=now() WHERE etapa_id=$1 AND estado='activa'", [e.id]);
    return { asesores: concluidas.rowCount };
  });
  if (r) res.json({ message: `Etapa cerrada. ${r.asesores} persona(s) asesora(s) concluyeron su participación.` });
});

router.get('/etapas/:etapaId/postulaciones', lectura, async (req, res) => {
  if (!validId(req.params.etapaId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Etapa inválida.' });
  try {
    const e = await etapaPropia(pool, req.params.etapaId, req.params.id);
    if (!e) return res.status(404).json({ code: 'NO_ENCONTRADA', message: 'Etapa no encontrada.' });
    const r = await pool.query(`SELECT pa.id, pa.estado, pa.creada_en AS "creadaEn", u.nombre AS voluntario,
        CASE WHEN pa.estado IN ('aceptada','activa','concluida') THEN u.correo END AS correo,
        u.mayor_edad_declarada_en IS NOT NULL AS "mayorEdadDeclarada",
        pa.requisitos_confirmados_en AS "requisitosConfirmadosEn", pa.formacion_horas AS "formacionHoras", pa.formacion_confirmada_en AS "formacionConfirmadaEn",
        pv.biografia, pv.disponibilidad, c.nombre AS comunidad,
        COALESCE((SELECT json_agg(json_build_object('lengua', l.nombre, 'variante', v.nombre, 'nivel', vl.nivel) ORDER BY l.nombre)
          FROM voluntario_lengua vl JOIN lenguas l ON l.id=vl.lengua_id LEFT JOIN variantes v ON v.id=vl.variante_id WHERE vl.usuario_id=pa.voluntario_id), '[]'::json) AS lenguas,
        -- Formación ya confirmada por esta institución para el mismo tipo de círculo: se puede reutilizar con un clic.
        (SELECT MAX(p2.formacion_horas) FROM postulaciones_asesor p2 JOIN circulo_etapas e2 ON e2.id=p2.etapa_id JOIN circulos c2 ON c2.id=e2.circulo_id
          WHERE p2.voluntario_id=pa.voluntario_id AND p2.id<>pa.id AND p2.formacion_confirmada_en IS NOT NULL
            AND c2.institucion_id=$2 AND c2.tipo=$3) AS "formacionPrevia",
        -- Incremento H: la evaluación que ESTA institución hizo de la participación (si existe).
        (SELECT json_build_object('asistencia', ev.asistencia, 'trato', ev.trato, 'cumplimiento', ev.cumplimiento, 'fecha', ev.fecha)
          FROM evaluaciones_asesor ev WHERE ev.postulacion_asesor_id=pa.id) AS evaluacion
      FROM postulaciones_asesor pa JOIN usuarios u ON u.id=pa.voluntario_id
      LEFT JOIN perfiles_voluntario pv ON pv.usuario_id=pa.voluntario_id LEFT JOIN comunidades c ON c.id=pv.comunidad_id
      WHERE pa.etapa_id=$1 ORDER BY pa.creada_en, pa.id`, [e.id, req.params.id, e.tipo]);
    const ocupadas = r.rows.filter((p) => OCUPAN_VACANTE.includes(p.estado)).length;
    res.json({ etapa: { id: e.id, orden: e.orden, modulo: e.modulo, vacantes: e.vacantes, ocupadas, tipo: e.tipo, referenciaHoras: LIMITES[e.tipo].formacionHoras }, postulaciones: r.rows });
  } catch (error) {
    console.error('Error postulaciones de etapa:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar las postulaciones.' });
  }
});

// ----- Postulaciones de asesor -----
// Bloquea primero la ETAPA y luego la postulación: dos aceptaciones simultáneas no rebasan las vacantes.
async function postulacionPropia(client, postulacionId, institucionId) {
  const etapa = (await client.query(`SELECT e.id FROM postulaciones_asesor pa JOIN circulo_etapas e ON e.id=pa.etapa_id JOIN circulos ci ON ci.id=e.circulo_id
    WHERE pa.id=$1 AND ci.institucion_id=$2`, [postulacionId, institucionId])).rows[0];
  if (!etapa) return null;
  const e = await etapaPropia(client, etapa.id, institucionId, true);
  const p = (await client.query(`SELECT pa.id, pa.estado, pa.voluntario_id, u.nombre, u.correo FROM postulaciones_asesor pa JOIN usuarios u ON u.id=pa.voluntario_id
    WHERE pa.id=$1 FOR UPDATE OF pa`, [postulacionId])).rows[0];
  return { e, p };
}
const sinPostulacion = { status: 404, code: 'NO_ENCONTRADA', message: 'Postulación no encontrada.' };

router.patch('/postulaciones-asesor/:postulacionId/decision', escritura, async (req, res) => {
  if (!validId(req.params.postulacionId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Postulación inválida.' });
  const d = validarDecisionAsesor(req.body);
  if (!d.ok) return falla(res, d);
  let aviso = null;
  const r = await enTransaccion(res, async (client) => {
    const x = await postulacionPropia(client, req.params.postulacionId, req.params.id);
    if (!x) throw new Rechazo(sinPostulacion);
    const { e, p } = x;
    if (p.estado !== 'pendiente') throw new Rechazo({ status: 409, code: 'ESTADO_INVALIDO', message: 'Solo se decide una postulación pendiente.' });
    if (d.estado === 'aceptada') {
      const ocupadas = Number((await client.query('SELECT COUNT(*) FROM postulaciones_asesor WHERE etapa_id=$1 AND estado = ANY($2)', [e.id, OCUPAN_VACANTE])).rows[0].count);
      const admite = etapaAdmite({ estadoCirculo: e.estado_circulo, etapa: e, ocupadas, hoy: hoyEnOaxaca() }); // RN-22
      if (!admite.ok) throw new Rechazo(admite);
      const lenguas = (await client.query('SELECT lengua_id::text, variante_id::text FROM voluntario_lengua WHERE usuario_id=$1', [p.voluntario_id])).rows;
      if (!cumpleLengua({ tipo: e.tipo, lenguaId: e.lengua_id, varianteId: e.variante_id }, lenguas)) { // RN-20
        throw new Rechazo({ status: 422, code: 'LENGUA_NO_COMPATIBLE', message: 'La persona no declara la lengua y la variante del grupo.' });
      }
      await client.query(`UPDATE postulaciones_asesor SET estado='aceptada', requisitos_confirmados_por=$2, requisitos_confirmados_en=now(), actualizada_en=now()
        WHERE id=$1`, [p.id, req.cuenta.id]);
    } else {
      await client.query("UPDATE postulaciones_asesor SET estado='rechazada', actualizada_en=now() WHERE id=$1", [p.id]);
    }
    aviso = { correo: p.correo, nombre: p.nombre, circulo: e.titulo, etapa: e.modulo, estado: d.estado, institucion: req.institucion.nombre };
    return { id: p.id, estado: d.estado };
  });
  if (!r) return;
  sendAsesorDecisionEmail(aviso.correo, aviso).catch((er) => console.error('No se pudo avisar la decisión:', er.message));
  res.json({ message: r.estado === 'aceptada' ? 'Persona aceptada. Confirma su formación inicial para que pueda comenzar.' : 'Postulación rechazada. Le avisamos por correo.', postulacion: r });
});

// RN-21: la institución confirma las horas de formación inicial y entonces la persona queda activa.
router.patch('/postulaciones-asesor/:postulacionId/formacion', escritura, async (req, res) => {
  if (!validId(req.params.postulacionId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Postulación inválida.' });
  let aviso = null;
  const r = await enTransaccion(res, async (client) => {
    const x = await postulacionPropia(client, req.params.postulacionId, req.params.id);
    if (!x) throw new Rechazo(sinPostulacion);
    const { e, p } = x;
    if (p.estado !== 'aceptada') throw new Rechazo({ status: 409, code: 'ESTADO_INVALIDO', message: 'Solo se confirma la formación de una persona aceptada.' });
    let horas = req.body?.horas;
    if (req.body?.reutilizar === true) { // formación previa con la misma institución y el mismo tipo de círculo
      horas = (await client.query(`SELECT MAX(p2.formacion_horas) AS h FROM postulaciones_asesor p2 JOIN circulo_etapas e2 ON e2.id=p2.etapa_id
        JOIN circulos c2 ON c2.id=e2.circulo_id WHERE p2.voluntario_id=$1 AND p2.id<>$2 AND p2.formacion_confirmada_en IS NOT NULL
          AND c2.institucion_id=$3 AND c2.tipo=$4`, [p.voluntario_id, p.id, req.params.id, e.tipo])).rows[0].h;
      if (!horas) throw new Rechazo({ status: 409, code: 'SIN_FORMACION_PREVIA', message: 'No hay una formación previa para reutilizar.' });
    }
    const f = validarFormacion(horas, e.tipo);
    if (!f.ok) throw new Rechazo(f);
    await client.query(`UPDATE postulaciones_asesor SET estado='activa', formacion_horas=$2, formacion_confirmada_por=$3, formacion_confirmada_en=now(), actualizada_en=now()
      WHERE id=$1`, [p.id, f.horas, req.cuenta.id]);
    aviso = f.aviso;
    return { id: p.id, estado: 'activa', formacionHoras: f.horas };
  });
  if (r) res.json({ message: `Formación confirmada: la persona ya está activa.${aviso ? ` Aviso: ${aviso}` : ''}`, postulacion: r, aviso });
});

router.patch('/postulaciones-asesor/:postulacionId/baja', escritura, async (req, res) => {
  if (!validId(req.params.postulacionId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Postulación inválida.' });
  const motivo = typeof req.body?.motivo === 'string' ? req.body.motivo.trim() : '';
  if (motivo.length < 12 || motivo.length > 500) return res.status(400).json({ code: 'DATOS_INVALIDOS', message: 'Escribe el motivo de la baja (12 a 500 caracteres): se envía por correo.' });
  let aviso = null;
  const r = await enTransaccion(res, async (client) => {
    const x = await postulacionPropia(client, req.params.postulacionId, req.params.id);
    if (!x) throw new Rechazo(sinPostulacion);
    const { e, p } = x;
    if (!OCUPAN_VACANTE.includes(p.estado)) throw new Rechazo({ status: 409, code: 'ESTADO_INVALIDO', message: 'Solo se da de baja a una persona aceptada o activa.' });
    await client.query("UPDATE postulaciones_asesor SET estado='baja', actualizada_en=now() WHERE id=$1", [p.id]);
    aviso = { correo: p.correo, nombre: p.nombre, circulo: e.titulo, institucion: req.institucion.nombre, motivo };
    return { id: p.id, estado: 'baja' };
  });
  if (!r) return;
  sendAsesorBajaEmail(aviso.correo, aviso).catch((er) => console.error('No se pudo avisar la baja:', er.message));
  res.json({ message: 'Baja registrada: la vacante queda libre y se avisó por correo.', postulacion: r });
});

export default router;
