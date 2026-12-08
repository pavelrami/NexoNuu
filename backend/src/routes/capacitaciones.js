// «Mi capacitación» del voluntariado (Incremento H). Solo capacitaciones activas de instituciones verificadas
// y solo pasos con contenido aprobado. La capacitación ORIENTA: no sustituye la formación inicial, no activa
// a una persona asesora y no genera constancia.
import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { sameOriginWrite, limitRequests } from '../lib/limits.js';
import { avance } from '../lib/capacitacion.js';

const router = Router();
const validId = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'Base de datos no disponible.' });
  next();
});
router.use(exigirSesion({ rol: 'voluntario' }));

const VISIBLE = `k.activa AND i.estado_verificacion='verificada'`;
// Pasos que la persona puede ver: aprobados, y los retirados (como «No disponible»). Los que nunca se aprobaron no aparecen.
const pasosDe = (capacitacionId, usuarioId) => pool.query(`SELECT p.id, p.orden, c.estado,
    CASE WHEN c.estado='aprobado' THEN c.titulo END AS titulo, CASE WHEN c.estado='aprobado' THEN c.cuerpo END AS cuerpo,
    CASE WHEN c.estado='aprobado' THEN c.autor END AS autor, CASE WHEN c.estado='aprobado' THEN c.youtube_id END AS "youtubeId",
    CASE WHEN c.estado='aprobado' THEN c.fuente_url END AS "fuenteUrl",
    EXISTS (SELECT 1 FROM capacitacion_progreso g WHERE g.paso_id=p.id AND g.usuario_id=$2) AS visto
  FROM capacitacion_pasos p JOIN contenidos c ON c.id=p.contenido_id
  WHERE p.capacitacion_id=$1 AND c.estado IN ('aprobado','retirado') ORDER BY p.orden`, [capacitacionId, usuarioId]).then((r) => r.rows);

router.get('/', async (req, res) => {
  try {
    const r = await pool.query(`SELECT k.id, k.titulo, k.descripcion, i.nombre AS institucion
      FROM capacitaciones k JOIN instituciones i ON i.id=k.institucion_id WHERE ${VISIBLE} ORDER BY k.creado_en DESC LIMIT 100`);
    const lista = await Promise.all(r.rows.map(async (k) => ({ ...k, avance: avance(await pasosDe(k.id, req.cuenta.id)) })));
    res.json({ capacitaciones: lista.filter((k) => k.avance.total > 0) });
  } catch (error) {
    console.error('Error capacitaciones:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar las capacitaciones.' });
  }
});

router.get('/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Capacitación inválida.' });
  try {
    const k = (await pool.query(`SELECT k.id, k.titulo, k.descripcion, i.nombre AS institucion
      FROM capacitaciones k JOIN instituciones i ON i.id=k.institucion_id WHERE k.id=$1 AND ${VISIBLE}`, [req.params.id])).rows[0];
    if (!k) return res.status(404).json({ code: 'NO_ENCONTRADA', message: 'La capacitación no existe o no está disponible.' });
    const pasos = await pasosDe(k.id, req.cuenta.id);
    res.json({ capacitacion: { ...k, pasos: pasos.map((p) => ({ ...p, disponible: p.estado === 'aprobado' })), avance: avance(pasos) } });
  } catch (error) {
    console.error('Error detalle de capacitacion:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar la capacitación.' });
  }
});

router.post('/:id/pasos/:pasoId/visto', sameOriginWrite, limitRequests({ prefix: 'capacitacion-visto', max: 120, windowMs: 15 * 60_000 }), async (req, res) => {
  if (!validId(req.params.id) || !validId(req.params.pasoId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Paso inválido.' });
  try {
    const paso = (await pool.query(`SELECT p.id FROM capacitacion_pasos p JOIN contenidos c ON c.id=p.contenido_id
      JOIN capacitaciones k ON k.id=p.capacitacion_id JOIN instituciones i ON i.id=k.institucion_id
      WHERE p.id=$1 AND k.id=$2 AND c.estado='aprobado' AND ${VISIBLE}`, [req.params.pasoId, req.params.id])).rows[0];
    if (!paso) return res.status(404).json({ code: 'PASO_NO_DISPONIBLE', message: 'Este paso no está disponible.' });
    await pool.query('INSERT INTO capacitacion_progreso (paso_id, usuario_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [paso.id, req.cuenta.id]);
    res.json({ message: 'Paso marcado como visto.' });
  } catch (error) {
    console.error('Error marcar paso:', error.code || error.message);
    res.status(500).json({ message: 'No se pudo guardar tu avance.' });
  }
});

export default router;
