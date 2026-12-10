// Postulaciones como persona asesora de un círculo (Incremento G). Solo voluntariado con edad y aviso registrados.
// El compromiso es por ETAPA: para continuar, la persona se postula a la siguiente.
import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { hoyEnOaxaca } from './comun.js';
import { limitRequests, sameOriginWrite } from '../lib/limits.js';
import { aceptacionesPendientes } from '../lib/aceptaciones.js';
import { cumpleLengua, etapaAdmite, OCUPAN_VACANTE } from '../lib/circulos.js';

const router = Router();
const validId = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'Base de datos no disponible.' });
  next();
});
router.use(exigirSesion({ rol: 'voluntario' }));
router.use((req, res, next) => (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? sameOriginWrite(req, res, next) : next()));

router.get('/mias', async (req, res) => {
  try {
    const r = await pool.query(`SELECT pa.id, pa.estado, pa.creada_en AS "creadaEn", pa.formacion_confirmada_en IS NOT NULL AS "formacionConfirmada",
        e.id AS "etapaId", e.orden, e.modulo, e.inicio::text AS "etapaInicio", e.fin::text AS "etapaFin",
        ci.id AS "circuloId", ci.titulo, ci.tipo, ci.estado AS "estadoCirculo", i.nombre AS institucion, c.nombre AS comunidad, c.municipio,
        COALESCE(ci.lugar, c.nombre || ', ' || c.municipio) AS lugar
      FROM postulaciones_asesor pa JOIN circulo_etapas e ON e.id=pa.etapa_id JOIN circulos ci ON ci.id=e.circulo_id
      JOIN instituciones i ON i.id=ci.institucion_id LEFT JOIN comunidades c ON c.id=ci.comunidad_id
      WHERE pa.voluntario_id=$1 ORDER BY pa.creada_en DESC, pa.id DESC LIMIT 100`, [req.cuenta.id]);
    res.json({ postulaciones: r.rows });
  } catch (error) {
    console.error('Error postulaciones de asesor:', error.code || error.message);
    res.status(500).json({ message: 'No se pudieron consultar tus postulaciones.' });
  }
});

router.post('/', limitRequests({ prefix: 'postular-asesor', max: 12, windowMs: 15 * 60_000 }), async (req, res) => {
  const etapaId = req.body?.etapaId;
  if (!validId(etapaId)) return res.status(400).json({ code: 'DATOS_INVALIDOS', message: 'Selecciona una etapa válida.' });
  // RN-19 y RN-27: igual que en las jornadas.
  const faltan = aceptacionesPendientes({ roles: ['voluntario'], tipoRegistro: req.cuenta.tipo_registro,
    avisoVersion: req.cuenta.aviso_version, mayorEdadEn: req.cuenta.mayor_edad_declarada_en });
  if (!faltan.completas) return res.status(403).json({ code: 'ACEPTACION_PENDIENTE', message: 'Antes de postularte declara que tienes 18 años o más y acepta el aviso de privacidad desde Mi espacio.' });
  const client = await pool.connect().catch(() => null);
  if (!client) return res.status(503).json({ message: 'Base de datos no disponible.' });
  try {
    await client.query('BEGIN');
    // Bloquea la etapa: así el conteo de vacantes no cambia mientras se decide.
    const e = (await client.query(`SELECT e.id, e.vacantes, e.fin::text, e.cerrada_en, ci.estado AS estado_circulo, ci.tipo,
        ci.lengua_id, ci.variante_id, i.estado_verificacion
      FROM circulo_etapas e JOIN circulos ci ON ci.id=e.circulo_id JOIN instituciones i ON i.id=ci.institucion_id
      WHERE e.id=$1 FOR UPDATE OF e`, [etapaId])).rows[0];
    if (!e || e.estado_verificacion !== 'verificada') { await client.query('ROLLBACK'); return res.status(404).json({ code: 'NO_ENCONTRADA', message: 'La etapa no existe.' }); }
    const ocupadas = Number((await client.query('SELECT COUNT(*) FROM postulaciones_asesor WHERE etapa_id=$1 AND estado = ANY($2)', [etapaId, OCUPAN_VACANTE])).rows[0].count);
    const admite = etapaAdmite({ estadoCirculo: e.estado_circulo, etapa: e, ocupadas, hoy: hoyEnOaxaca() }); // RN-22
    if (!admite.ok) { await client.query('ROLLBACK'); return res.status(admite.status).json({ code: admite.code, message: admite.message }); }
    // Perfil básico si no existe (igual que en las jornadas); la institución verá que está incompleto.
    await client.query(`INSERT INTO perfiles_voluntario (usuario_id, disponibilidad) VALUES ($1,'variable') ON CONFLICT DO NOTHING`, [req.cuenta.id]);
    const lenguas = (await client.query('SELECT lengua_id::text, variante_id::text FROM voluntario_lengua WHERE usuario_id=$1', [req.cuenta.id])).rows;
    if (!cumpleLengua({ tipo: e.tipo, lenguaId: e.lengua_id, varianteId: e.variante_id }, lenguas)) { // RN-20
      await client.query('ROLLBACK');
      return res.status(422).json({ code: 'LENGUA_NO_COMPATIBLE', message: 'Este círculo es bilingüe: tu perfil debe declarar la misma lengua y la misma variante del grupo.' });
    }
    const r = await client.query(`INSERT INTO postulaciones_asesor (etapa_id, voluntario_id) VALUES ($1,$2)
      ON CONFLICT (etapa_id, voluntario_id) DO NOTHING RETURNING id, estado`, [etapaId, req.cuenta.id]);
    if (!r.rowCount) { await client.query('ROLLBACK'); return res.status(409).json({ code: 'YA_POSTULADO', message: 'Ya te postulaste a esta etapa.' }); }
    await client.query('COMMIT');
    res.status(201).json({ message: 'Postulación enviada. La institución revisará tus requisitos y te avisará por correo.', postulacion: r.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error postular asesor:', error.code || error.message);
    res.status(500).json({ message: 'No se pudo enviar la postulación.' });
  } finally { client.release(); }
});

// La persona retira una postulación pendiente, o se da de baja si ya estaba aceptada o activa (libera la vacante).
async function cambiarPropia(req, res, desde, hacia, mensaje) {
  if (!validId(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Postulación inválida.' });
  try {
    const r = await pool.query(`UPDATE postulaciones_asesor SET estado=$1, actualizada_en=now()
      WHERE id=$2 AND voluntario_id=$3 AND estado = ANY($4) RETURNING id, estado`, [hacia, req.params.id, req.cuenta.id, desde]);
    if (!r.rowCount) return res.status(409).json({ code: 'ESTADO_INVALIDO', message: 'Esta postulación no admite ese cambio.' });
    res.json({ message: mensaje, postulacion: r.rows[0] });
  } catch (error) {
    console.error('Error cambiar postulacion de asesor:', error.code || error.message);
    res.status(500).json({ message: 'No se pudo actualizar la postulación.' });
  }
}
router.patch('/:id/retirar', (req, res) => cambiarPropia(req, res, ['pendiente'], 'retirada', 'Retiraste tu postulación.'));
router.patch('/:id/baja', (req, res) => cambiarPropia(req, res, ['aceptada', 'activa'], 'baja', 'Te diste de baja de la etapa. Gracias por avisar: la vacante queda libre.'));

export default router;
