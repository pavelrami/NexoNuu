// Revisión de círculos por la administración (ajuste del incremento K, 2026-12-09).
// La institución envía el círculo a revisión; aquí la administración lo publica o lo devuelve con observaciones.
// Igual que en materiales (RN-24): nadie decide sobre un círculo de una institución con la que tiene vínculo.
import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { transaccion, Rechazo } from './comun.js';
import { sameOriginWrite, limitRequests } from '../lib/limits.js';
import { decisionRevisionCirculo } from '../lib/circulos.js';
import { sendCirculoRevisadoEmail } from '../services/email.js';

const router = Router();
const validId = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'Base de datos no disponible.' });
  next();
});
router.use(exigirSesion({ rol: 'administrador' }));

// Los círculos en revisión con todo lo que hay que comprobar, incluido el punto exacto en el mapa.
router.get('/', async (req, res) => {
  try {
    const r = await pool.query(`SELECT ci.id, ci.titulo, ci.descripcion, ci.tipo, ci.inicio::text, ci.fin::text, ci.horario,
        ci.horas_semana::float AS "horasSemana", ci.apoyo_ofrecido AS "apoyoOfrecido", ci.apoyo_detalle AS "apoyoDetalle",
        ci.motivo_prorroga AS "motivoProrroga", ci.lugar, ci.ubicacion_lat::float AS "ubicacionLat", ci.ubicacion_lng::float AS "ubicacionLng",
        ci.ubicacion_ref AS "ubicacionRef", ci.enviado_revision_en AS "enviadoEn", i.nombre AS institucion,
        l.nombre AS lengua, v.nombre AS variante,
        NOT EXISTS (SELECT 1 FROM institucion_usuario iu WHERE iu.institucion_id=ci.institucion_id AND iu.usuario_id=$1) AS "puedeRevisar",
        COALESCE((SELECT json_agg(json_build_object('orden', e.orden, 'modulo', e.modulo, 'inicio', e.inicio, 'fin', e.fin, 'vacantes', e.vacantes) ORDER BY e.orden)
          FROM circulo_etapas e WHERE e.circulo_id=ci.id), '[]'::json) AS etapas
      FROM circulos ci JOIN instituciones i ON i.id=ci.institucion_id
      LEFT JOIN lenguas l ON l.id=ci.lengua_id LEFT JOIN variantes v ON v.id=ci.variante_id
      WHERE ci.estado='en_revision' ORDER BY ci.enviado_revision_en NULLS FIRST, ci.id LIMIT 100`, [req.cuenta.id]);
    res.json({ circulos: r.rows });
  } catch (error) {
    console.error('Error circulos en revision:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar los círculos por revisar.' });
  }
});

router.patch('/:id', sameOriginWrite, limitRequests({ prefix: 'revision-circulo', max: 60, windowMs: 15 * 60_000 }), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Círculo inválido.' });
  let avisos = [];
  const r = await transaccion(res, async (client) => {
    const c = (await client.query('SELECT id, titulo, estado, institucion_id FROM circulos WHERE id=$1 FOR UPDATE', [req.params.id])).rows[0];
    if (!c) throw new Rechazo({ status: 404, code: 'NO_ENCONTRADO', message: 'Círculo no encontrado.' });
    const vinculo = await client.query('SELECT 1 FROM institucion_usuario WHERE institucion_id=$1 AND usuario_id=$2', [c.institucion_id, req.cuenta.id]);
    if (vinculo.rowCount) throw new Rechazo({ status: 403, code: 'CONFLICTO_INTERES', message: 'No puedes revisar un círculo de una institución con la que tienes vínculo.' });
    const d = decisionRevisionCirculo({ estado: c.estado, decision: req.body?.decision, motivo: req.body?.motivo });
    if (!d.ok) throw new Rechazo(d);
    await client.query(`UPDATE circulos SET estado=$2, observacion_revision=$3, revisado_por=$4, revisado_en=now() WHERE id=$1`,
      [c.id, d.estado, d.observacion, req.cuenta.id]);
    avisos = (await client.query(`SELECT u.correo, u.nombre FROM institucion_usuario iu JOIN usuarios u ON u.id=iu.usuario_id
      WHERE iu.institucion_id=$1 AND iu.estado='activo'`, [c.institucion_id])).rows.map((u) => ({ ...u, circulo: c.titulo, aprobado: d.estado === 'publicado', observacion: d.observacion }));
    return { id: c.id, estado: d.estado };
  }, 'revisión de círculos');
  if (!r) return;
  for (const a of avisos) sendCirculoRevisadoEmail(a.correo, a).catch((e) => console.error('No se pudo avisar la revisión del círculo:', e.message));
  res.json({ message: r.estado === 'publicado' ? 'Círculo publicado. Ya recibe solicitudes de asesoría.' : 'Círculo devuelto a la institución con tus observaciones.', circulo: r });
});

export default router;
