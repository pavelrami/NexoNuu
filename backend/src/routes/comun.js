// Comprobaciones compartidas por las rutas del panel institucional (jornadas y círculos).
// Se extrajeron de panelInstitucional.js para no copiarlas en panelCirculos.js.
import { pool } from '../db.js';
import { validInstitutionId } from '../lib/panelInstitucionalValidation.js';

/** La institución existe, está verificada y la cuenta la representa con vínculo activo. Si no, null. */
export async function institucionAutorizada(db, institucionId, usuarioId) {
  const result = await db.query(`SELECT i.id, i.nombre, i.estado_verificacion
    FROM instituciones i JOIN institucion_usuario iu ON iu.institucion_id=i.id
    WHERE i.id=$1 AND iu.usuario_id=$2 AND iu.estado='activo'
      AND i.estado_verificacion='verificada'`, [institucionId, usuarioId]);
  return result.rows[0] || null;
}

/**
 * Middleware: va después de exigirSesion({ rol: 'representante' }). Comprueba que :id sea una institución
 * que la cuenta representa (RN-02 de la versión 1: cada representante actúa solo en su institución).
 */
export async function exigirInstitucion(req, res, next) {
  if (!validInstitutionId(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Institución inválida.' });
  try {
    const inst = await institucionAutorizada(pool, req.params.id, req.cuenta.id);
    if (!inst) return res.status(403).json({ code: 'SIN_PERMISO', message: 'No tienes autorización sobre esta institución.' });
    req.institucion = inst;
    next();
  } catch (error) {
    console.error('Error al comprobar institución:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible comprobar tus permisos.' });
  }
}

/** RN-13: municipio de la comunidad y su tasa según la fuente vigente. */
export async function municipioDeComunidad(db, comunidadId) {
  const r = await db.query(`SELECT c.id, c.municipio_id, mt.tasa, f.tasa_estatal
    FROM comunidades c
    LEFT JOIN fuentes_indicador f ON f.vigente
    LEFT JOIN municipio_tasa mt ON mt.municipio_id=c.municipio_id AND mt.fuente_id=f.id
    WHERE c.id=$1`, [comunidadId]);
  return r.rows[0] || null;
}

/** Hoy en Oaxaca, como AAAA-MM-DD (para comparar con columnas DATE). */
export const hoyEnOaxaca = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
