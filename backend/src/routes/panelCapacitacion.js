// Contenido, capacitaciones y evaluación de asesores en el panel institucional (Incremento H: DEC-08, DEC-09).
// Se monta en /api/panel-institucional/instituciones/:id. Cada ruta exige sesión de representante (RN-14),
// pertenencia activa a una institución verificada y, en escrituras, mismo origen y límite de peticiones.
import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { exigirInstitucion, transaccion, Rechazo, falla } from './comun.js';
import { sameOriginWrite, limitRequests } from '../lib/limits.js';
import { validarContenido, edicionContenido, validarCapacitacion, contenidoUsable, validarEvaluacion, puedeEvaluar,
  resumenParaInstitucion } from '../lib/capacitacion.js';

const router = Router({ mergeParams: true });
const validId = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
const sinCache = (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };
const lectura = [sinCache, exigirSesion({ rol: 'representante' }), exigirInstitucion];
const escritura = [sinCache, exigirSesion({ rol: 'representante' }), sameOriginWrite, limitRequests({ prefix: 'panel-capacitacion', max: 60, windowMs: 15 * 60_000 }), exigirInstitucion];
const enTransaccion = (res, fn) => transaccion(res, fn, 'capacitación');

const CAMPOS_CONTENIDO = `c.id, c.titulo, c.cuerpo, c.autor, c.youtube_id AS "youtubeId", c.fuente_url AS "documento", c.estado, c.visibilidad,
  c.comentario_revision AS "comentarioRevision", c.revisado_en AS "revisadoEn", c.creado_en AS "creadoEn"`;

// ----- Contenido propuesto por la institución -----

router.get('/contenidos', lectura, async (req, res) => {
  try {
    const [propios, biblioteca] = await Promise.all([
      pool.query(`SELECT ${CAMPOS_CONTENIDO} FROM contenidos c WHERE c.institucion_id=$1 ORDER BY c.creado_en DESC LIMIT 200`, [req.params.id]),
      pool.query(`SELECT ${CAMPOS_CONTENIDO} FROM contenidos c WHERE c.estado='aprobado' AND c.visibilidad='publica'
        AND c.institucion_id IS DISTINCT FROM $1 ORDER BY c.titulo LIMIT 200`, [req.params.id]),
    ]);
    res.json({ propios: propios.rows, biblioteca: biblioteca.rows });
  } catch (error) {
    console.error('Error contenidos del panel:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar los contenidos.' });
  }
});

// RN-23: todo contenido nace en revisión y como institucional; solo la administración lo hace público (incremento K).
router.post('/contenidos', escritura, async (req, res) => {
  const v = validarContenido(req.body);
  if (!v.ok) return falla(res, v);
  try {
    const r = await pool.query(`INSERT INTO contenidos (creado_por, titulo, cuerpo, autor, youtube_id, fuente_url, estado, visibilidad, institucion_id)
      VALUES ($1,$2,$3,$4,$5,$6,'en_revision','institucional',$7) RETURNING id, estado`,
    [req.cuenta.id, v.value.titulo, v.value.cuerpo, v.value.autor, v.value.youtubeId, v.value.documento, req.params.id]);
    res.status(201).json({ message: 'Material enviado. La administración lo aprobará o te lo devolverá con comentarios.', contenido: r.rows[0] });
  } catch (error) {
    console.error('Error crear contenido:', error.code || error.message);
    res.status(500).json({ message: 'No se pudo guardar el contenido.' });
  }
});

// Editar un contenido devuelto lo reenvía a revisión. Lo aprobado no se edita (se propone uno nuevo).
router.put('/contenidos/:contenidoId', escritura, async (req, res) => {
  if (!validId(req.params.contenidoId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Contenido inválido.' });
  const v = validarContenido(req.body);
  if (!v.ok) return falla(res, v);
  const r = await enTransaccion(res, async (client) => {
    const actual = (await client.query('SELECT estado FROM contenidos WHERE id=$1 AND institucion_id=$2 FOR UPDATE', [req.params.contenidoId, req.params.id])).rows[0];
    if (!actual) throw new Rechazo({ status: 404, code: 'NO_ENCONTRADO', message: 'Contenido no encontrado.' });
    const e = edicionContenido(actual.estado);
    if (!e.ok) throw new Rechazo(e);
    return (await client.query(`UPDATE contenidos SET titulo=$1, cuerpo=$2, autor=$3, youtube_id=$4, fuente_url=$5, estado='en_revision'
      WHERE id=$6 RETURNING id, estado`, [v.value.titulo, v.value.cuerpo, v.value.autor, v.value.youtubeId, v.value.documento, req.params.contenidoId])).rows[0];
  });
  if (r) res.json({ message: 'Contenido corregido y enviado otra vez a revisión.', contenido: r });
});

// ----- Capacitaciones: pasos ordenados con recursos propios o de la biblioteca pública -----

const SELECT_CAPACITACION = `SELECT k.id, k.titulo, k.descripcion, k.activa, k.creado_en AS "creadoEn",
  COALESCE((SELECT json_agg(json_build_object('id', p.id, 'orden', p.orden, 'contenidoId', c.id, 'titulo', c.titulo,
      'estado', c.estado, 'propio', c.institucion_id = k.institucion_id,
      'vistos', (SELECT COUNT(*) FROM capacitacion_progreso g WHERE g.paso_id=p.id)) ORDER BY p.orden)
    FROM capacitacion_pasos p JOIN contenidos c ON c.id=p.contenido_id WHERE p.capacitacion_id=k.id), '[]'::json) AS pasos
  FROM capacitaciones k`;

router.get('/capacitaciones', lectura, async (req, res) => {
  try {
    const r = await pool.query(`${SELECT_CAPACITACION} WHERE k.institucion_id=$1 ORDER BY k.creado_en DESC LIMIT 100`, [req.params.id]);
    res.json({ capacitaciones: r.rows });
  } catch (error) {
    console.error('Error capacitaciones del panel:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar las capacitaciones.' });
  }
});

/**
 * Guarda los pasos en el orden recibido, en la misma transacción. Conserva los pasos que siguen
 * (y su progreso), cambia su orden y borra los que ya no están. La regla UNIQUE del orden se comprueba
 * al final de la transacción (DEFERRABLE), por eso se puede reordenar.
 */
async function guardarPasos(client, capacitacionId, institucionId, pasos) {
  if (pasos.length) {
    const contenidos = (await client.query('SELECT id::text, institucion_id::text, visibilidad, estado FROM contenidos WHERE id = ANY($1::bigint[])', [pasos])).rows;
    for (const id of pasos) {
      const c = contenidos.find((x) => x.id === id);
      if (!c || !contenidoUsable({ institucionId }, c)) {
        throw new Rechazo({ status: 422, code: 'CONTENIDO_NO_DISPONIBLE', message: 'Solo puedes usar contenido propio o de la biblioteca pública aprobada.' });
      }
    }
  }
  await client.query('DELETE FROM capacitacion_pasos WHERE capacitacion_id=$1 AND NOT (contenido_id = ANY($2::bigint[]))', [capacitacionId, pasos]);
  for (const [i, contenidoId] of pasos.entries()) {
    await client.query(`INSERT INTO capacitacion_pasos (capacitacion_id, contenido_id, orden) VALUES ($1,$2,$3)
      ON CONFLICT (capacitacion_id, contenido_id) DO UPDATE SET orden=EXCLUDED.orden`, [capacitacionId, contenidoId, i + 1]);
  }
}

router.post('/capacitaciones', escritura, async (req, res) => {
  const v = validarCapacitacion(req.body);
  if (!v.ok) return falla(res, v);
  const r = await enTransaccion(res, async (client) => {
    const k = (await client.query(`INSERT INTO capacitaciones (institucion_id, titulo, descripcion, activa) VALUES ($1,$2,$3,$4) RETURNING id`,
      [req.params.id, v.value.titulo, v.value.descripcion, v.value.activa])).rows[0];
    await guardarPasos(client, k.id, req.params.id, v.value.pasos);
    return k;
  });
  if (r) res.status(201).json({ message: 'Capacitación guardada.', capacitacion: r });
});

router.put('/capacitaciones/:capacitacionId', escritura, async (req, res) => {
  if (!validId(req.params.capacitacionId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Capacitación inválida.' });
  const v = validarCapacitacion(req.body);
  if (!v.ok) return falla(res, v);
  const r = await enTransaccion(res, async (client) => {
    const k = (await client.query('SELECT id FROM capacitaciones WHERE id=$1 AND institucion_id=$2 FOR UPDATE', [req.params.capacitacionId, req.params.id])).rows[0];
    if (!k) throw new Rechazo({ status: 404, code: 'NO_ENCONTRADA', message: 'Capacitación no encontrada.' });
    await client.query('UPDATE capacitaciones SET titulo=$1, descripcion=$2, activa=$3 WHERE id=$4', [v.value.titulo, v.value.descripcion, v.value.activa, k.id]);
    await guardarPasos(client, k.id, req.params.id, v.value.pasos);
    return k;
  });
  if (r) res.json({ message: 'Capacitación actualizada.', capacitacion: r });
});

// ----- Evaluación de la persona asesora (RN-25) y resumen para otra institución (RN-26) -----

/** Postulación de asesor en un círculo de ESTA institución, o null. */
const postulacionDeLaInstitucion = (db, postulacionId, institucionId, bloquear = false) => db.query(`SELECT pa.id, pa.estado, pa.voluntario_id,
    (SELECT 1 FROM evaluaciones_asesor ev WHERE ev.postulacion_asesor_id=pa.id) IS NOT NULL AS evaluada
  FROM postulaciones_asesor pa JOIN circulo_etapas e ON e.id=pa.etapa_id JOIN circulos ci ON ci.id=e.circulo_id
  WHERE pa.id=$1 AND ci.institucion_id=$2${bloquear ? ' FOR UPDATE OF pa' : ''}`, [postulacionId, institucionId]).then((r) => r.rows[0] || null);

router.post('/postulaciones-asesor/:postulacionId/evaluacion', escritura, async (req, res) => {
  if (!validId(req.params.postulacionId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Postulación inválida.' });
  const v = validarEvaluacion(req.body);
  if (!v.ok) return falla(res, v);
  const r = await enTransaccion(res, async (client) => {
    const p = await postulacionDeLaInstitucion(client, req.params.postulacionId, req.params.id, true);
    if (!p) throw new Rechazo({ status: 404, code: 'NO_ENCONTRADA', message: 'Postulación no encontrada.' });
    const puede = puedeEvaluar({ estado: p.estado, yaEvaluada: p.evaluada });
    if (!puede.ok) throw new Rechazo(puede);
    return (await client.query(`INSERT INTO evaluaciones_asesor (postulacion_asesor_id, asistencia, trato, cumplimiento, evaluado_por)
      VALUES ($1,$2,$3,$4,$5) RETURNING id, asistencia, trato, cumplimiento, fecha`,
    [p.id, v.value.asistencia, v.value.trato, v.value.cumplimiento, req.cuenta.id])).rows[0];
  });
  if (r) res.status(201).json({ message: 'Evaluación registrada. La persona puede consultarla en «Mis evaluaciones».', evaluacion: r });
});

// La postulación debe ser de un círculo de esta institución. El resumen cuenta solo evaluaciones de OTRAS
// instituciones: las propias la institución ya las ve completas.
router.get('/postulaciones-asesor/:postulacionId/resumen-evaluaciones', lectura, async (req, res) => {
  if (!validId(req.params.postulacionId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Postulación inválida.' });
  try {
    const p = await postulacionDeLaInstitucion(pool, req.params.postulacionId, req.params.id);
    if (!p) return res.status(404).json({ code: 'NO_ENCONTRADA', message: 'Postulación no encontrada.' });
    const consentimiento = Boolean((await pool.query('SELECT comparte_evaluaciones_en FROM perfiles_voluntario WHERE usuario_id=$1', [p.voluntario_id])).rows[0]?.comparte_evaluaciones_en);
    const solicitudVigente = ['pendiente', 'aceptada', 'activa'].includes(p.estado);
    if (!consentimiento || !solicitudVigente) return res.json(resumenParaInstitucion({ consentimiento, solicitudVigente }));
    const evaluaciones = (await pool.query(`SELECT ev.asistencia, ev.trato, ev.cumplimiento FROM evaluaciones_asesor ev
      JOIN postulaciones_asesor pa ON pa.id=ev.postulacion_asesor_id JOIN circulo_etapas e ON e.id=pa.etapa_id JOIN circulos ci ON ci.id=e.circulo_id
      WHERE pa.voluntario_id=$1 AND ci.institucion_id<>$2`, [p.voluntario_id, req.params.id])).rows;
    res.json(resumenParaInstitucion({ consentimiento, solicitudVigente, evaluaciones }));
  } catch (error) {
    console.error('Error resumen de evaluaciones:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar el resumen.' });
  }
});

export default router;
