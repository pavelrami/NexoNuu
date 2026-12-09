// Materiales: revisión y alta (DEC-08, cambiado en el incremento K). Desde K lo hace la ADMINISTRACIÓN;
// el rol revisor_contenido ya no da acceso (sigue en la base porque la migración 013 lo crea en cada despliegue).
// RN-24: nadie aprueba, devuelve ni retira lo que creó ni lo de una institución con la que tiene vínculo.
import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { transaccion, Rechazo } from './comun.js';
import { sameOriginWrite, limitRequests } from '../lib/limits.js';
import { decisionRevision, puedeRevisar, validarContenido } from '../lib/capacitacion.js';

const router = Router();
const validId = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'Base de datos no disponible.' });
  next();
});
router.use(exigirSesion({ rol: 'administrador' }));

/** Instituciones con las que la cuenta tiene vínculo (en cualquier estado): no puede revisar su contenido. */
const institucionesDe = async (db, usuarioId) => (await db.query('SELECT institucion_id::text FROM institucion_usuario WHERE usuario_id=$1', [usuarioId])).rows.map((r) => r.institucion_id);

// En revisión y aprobados (para retirarlos). `puedeRevisar` dice si esta cuenta puede decidir (RN-24).
router.get('/contenidos', async (req, res) => {
  try {
    const mias = await institucionesDe(pool, req.cuenta.id);
    const r = await pool.query(`SELECT c.id, c.titulo, c.cuerpo, c.autor, c.youtube_id AS "youtubeId", c.fuente_url AS "documento", c.estado, c.visibilidad,
        c.creado_por::text AS "creadoPor", c.institucion_id::text AS "institucionId", i.nombre AS institucion, c.creado_en AS "creadoEn",
        c.comentario_revision AS "comentarioRevision"
      FROM contenidos c LEFT JOIN instituciones i ON i.id=c.institucion_id
      WHERE c.estado IN ('en_revision','aprobado') ORDER BY (c.estado='en_revision') DESC, c.creado_en LIMIT 200`);
    res.json({ contenidos: r.rows.map(({ creadoPor, ...c }) => ({ ...c,
      puedeRevisar: puedeRevisar({ revisorId: req.cuenta.id, creadoPor, institucionId: c.institucionId, institucionesDelRevisor: mias }) })) });
  } catch (error) {
    console.error('Error lista de revision:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar los contenidos por revisar.' });
  }
});

router.patch('/contenidos/:id', sameOriginWrite, limitRequests({ prefix: 'revision', max: 60, windowMs: 15 * 60_000 }), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Contenido inválido.' });
  const r = await transaccion(res, async (client) => {
    const c = (await client.query('SELECT id, estado, creado_por, institucion_id, youtube_id FROM contenidos WHERE id=$1 FOR UPDATE', [req.params.id])).rows[0];
    if (!c) throw new Rechazo({ status: 404, code: 'NO_ENCONTRADO', message: 'Contenido no encontrado.' });
    const mias = await institucionesDe(client, req.cuenta.id);
    if (!puedeRevisar({ revisorId: req.cuenta.id, creadoPor: c.creado_por, institucionId: c.institucion_id, institucionesDelRevisor: mias })) {
      throw new Rechazo({ status: 403, code: 'CONFLICTO_DE_INTERES', message: 'No puedes revisar contenido que creaste o de una institución con la que tienes vínculo.' });
    }
    const d = decisionRevision({ estado: c.estado, accion: req.body?.accion, comentario: req.body?.comentario, lista: req.body?.lista,
      conVideo: Boolean(c.youtube_id), visibilidad: req.body?.visibilidad });
    if (!d.ok) throw new Rechazo(d);
    return (await client.query(`UPDATE contenidos SET estado=$1, visibilidad=COALESCE($2, visibilidad), comentario_revision=$3,
        revisado_por=$4, revisado_en=now() WHERE id=$5 RETURNING id, estado, visibilidad`,
    [d.estado, d.visibilidad || null, d.comentario, req.cuenta.id, c.id])).rows[0];
  }, 'revisión');
  if (r) res.json({ message: { aprobado: 'Contenido aprobado.', devuelto: 'Contenido devuelto a la institución con tu comentario.', retirado: 'Contenido retirado.' }[r.estado], contenido: r });
});

// La administración agrega un material propio: se publica directamente en la biblioteca.
// revisado_por queda vacío porque nadie más lo revisó (el CHECK contenido_revisor_distinto lo permite).
router.post('/contenidos', sameOriginWrite, limitRequests({ prefix: 'revision-alta', max: 30, windowMs: 15 * 60_000 }), async (req, res) => {
  const v = validarContenido(req.body);
  if (!v.ok) return res.status(v.status).json({ code: v.code, message: v.message });
  if (!v.value.youtubeId && !v.value.documento) return res.status(400).json({ code: 'DATOS_INVALIDOS', message: 'Agrega un video de YouTube o un documento oficial.' });
  try {
    const r = await pool.query(`INSERT INTO contenidos (creado_por, titulo, cuerpo, autor, youtube_id, fuente_url, estado, visibilidad, revisado_en)
      VALUES ($1,$2,$3,$4,$5,$6,'aprobado','publica',now()) RETURNING id, estado`,
    [req.cuenta.id, v.value.titulo, v.value.cuerpo, v.value.autor, v.value.youtubeId, v.value.documento]);
    res.status(201).json({ message: 'Material publicado en la biblioteca.', contenido: r.rows[0] });
  } catch (error) {
    console.error('Error alta de material:', error.code || error.message);
    res.status(500).json({ message: 'No se pudo guardar el material.' });
  }
});

export default router;
