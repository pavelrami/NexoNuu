import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';

const router = Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'PostgreSQL no esta configurado.' });
  next();
});

// Versión 2 (DEC-01): las instituciones se registran en un proceso separado, con su propia cuenta
// (POST /api/auth/registro-institucion). Esta ruta ya no crea solicitudes.
router.post('/solicitudes', (_req, res) => res.status(410).json({
  code: 'REGISTRO_SEPARADO',
  message: 'Las instituciones ahora se registran con su propia cuenta desde Crear cuenta → Institución.',
}));

// Estado de las solicitudes asociadas a la cuenta (por ejemplo, para un representante con varias instituciones).
router.get('/mis-solicitudes', exigirSesion(), async (req, res) => {
  try {
    const rows = await pool.query(`SELECT i.id, i.nombre, i.tipo, i.descripcion, i.sitio_web,
      i.estado_verificacion, iu.estado AS estado_vinculo, i.creado_en
      FROM institucion_usuario iu JOIN instituciones i ON i.id=iu.institucion_id
      WHERE iu.usuario_id=$1 ORDER BY i.creado_en DESC LIMIT 20`, [req.cuenta.id]);
    return res.json({ solicitudes: rows.rows.map(r => ({
      id: r.id, nombre: r.nombre, tipo: r.tipo, descripcion: r.descripcion,
      sitioWeb: r.sitio_web, estadoVerificacion: r.estado_verificacion,
      estadoVinculo: r.estado_vinculo, creadoEn: r.creado_en
    })) });
  } catch (error) {
    console.error('Error de consulta institucional:', error.code || error.message);
    return res.status(500).json({ code: 'SOLICITUDES_FALLIDAS', message: 'No fue posible consultar tus solicitudes.' });
  }
});

export default router;
