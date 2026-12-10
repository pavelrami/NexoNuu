// Círculos de estudio públicos (Incremento G). Solo publicados y en curso de instituciones verificadas.
// Nunca devuelve datos personales: de cada etapa solo se dice cuántas vacantes quedan.
import { Router } from 'express';
import { pool } from '../db.js';
import { hoyEnOaxaca } from './comun.js';

const router = Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'La base de datos no está configurada.' });
  next();
});

// Una sola consulta para la lista y el detalle. Las vacantes libres descuentan las postulaciones
// aceptadas y activas (RN-22). `abierta`: la etapa todavía admite postulaciones.
export const SELECT_CIRCULO = `
  SELECT ci.id, ci.titulo, ci.descripcion, ci.tipo, ci.inicio::text, ci.fin::text, ci.horario, ci.horas_semana::float AS horas_semana,
         ci.apoyo_ofrecido, ci.apoyo_detalle, ci.estado, ci.es_demo, (ci.motivo_prorroga IS NOT NULL) AS con_prorroga,
         ci.lengua_id::text, ci.variante_id::text, l.nombre AS lengua, v.nombre AS variante,
         c.nombre AS comunidad, c.municipio, c.region, COALESCE(ci.lugar, c.nombre || ', ' || c.municipio) AS lugar,
         mt.tasa AS tasa_municipio, f.nombre AS tasa_fuente, f.anio AS tasa_anio,
         i.nombre AS institucion,
         COALESCE((SELECT json_agg(json_build_object('id', e.id, 'orden', e.orden, 'modulo', e.modulo,
             'inicio', e.inicio, 'fin', e.fin, 'vacantes', e.vacantes,
             'libres', GREATEST(e.vacantes - (SELECT COUNT(*) FROM postulaciones_asesor pa
                WHERE pa.etapa_id=e.id AND pa.estado IN ('aceptada','activa')), 0),
             'abierta', e.cerrada_en IS NULL AND e.fin >= $1::date) ORDER BY e.orden)
           FROM circulo_etapas e WHERE e.circulo_id=ci.id), '[]'::json) AS etapas
  FROM circulos ci
  JOIN instituciones i ON i.id=ci.institucion_id
  LEFT JOIN comunidades c ON c.id=ci.comunidad_id
  LEFT JOIN lenguas l ON l.id=ci.lengua_id
  LEFT JOIN variantes v ON v.id=ci.variante_id
  LEFT JOIN fuentes_indicador f ON f.vigente
  LEFT JOIN municipio_tasa mt ON mt.municipio_id=c.municipio_id AND mt.fuente_id=f.id`;

router.get('/', async (_req, res) => {
  try {
    const r = await pool.query(`${SELECT_CIRCULO}
      WHERE ci.estado IN ('publicado','en_curso') AND i.estado_verificacion='verificada'
      ORDER BY ci.inicio, ci.id LIMIT 100`, [hoyEnOaxaca()]);
    res.json({ circulos: r.rows });
  } catch (error) {
    console.error('Error de circulos publicos:', error.code || error.message);
    res.status(500).json({ code: 'CIRCULOS_FALLIDOS', message: 'No fue posible consultar los círculos de estudio.' });
  }
});

router.get('/:id', async (req, res) => {
  if (!/^[1-9]\d{0,14}$/.test(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Identificador no válido.' });
  try {
    const r = await pool.query(`${SELECT_CIRCULO}
      WHERE ci.id=$2 AND ci.estado IN ('publicado','en_curso') AND i.estado_verificacion='verificada'`, [hoyEnOaxaca(), req.params.id]);
    if (!r.rowCount) return res.status(404).json({ code: 'CIRCULO_NO_DISPONIBLE', message: 'El círculo no existe o no está disponible.' });
    res.json({ circulo: r.rows[0] });
  } catch (error) {
    console.error('Error de detalle de circulo:', error.code || error.message);
    res.status(500).json({ code: 'DETALLE_FALLIDO', message: 'No fue posible consultar este círculo.' });
  }
});

export default router;
