// Biblioteca pública (Incremento H). Solo contenido aprobado y público. Sin datos de quién lo propuso ni lo revisó.
import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'La base de datos no está configurada.' });
  next();
});

const CAMPOS = `c.id, c.titulo, c.cuerpo, c.autor, c.youtube_id AS "youtubeId", c.fuente_url AS "fuenteUrl", c.revisado_en AS "revisadoEn", i.nombre AS institucion`;
const PUBLICO = `FROM contenidos c LEFT JOIN instituciones i ON i.id=c.institucion_id WHERE c.estado='aprobado' AND c.visibilidad='publica'`;

router.get('/', async (_req, res) => {
  try {
    const r = await pool.query(`SELECT ${CAMPOS} ${PUBLICO} ORDER BY c.revisado_en DESC NULLS LAST, c.id DESC LIMIT 200`);
    res.json({ contenidos: r.rows });
  } catch (error) {
    console.error('Error biblioteca:', error.code || error.message);
    res.status(500).json({ code: 'BIBLIOTECA_FALLIDA', message: 'No fue posible consultar la biblioteca.' });
  }
});

router.get('/:id', async (req, res) => {
  if (!/^[1-9]\d{0,14}$/.test(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Identificador no válido.' });
  try {
    const r = await pool.query(`SELECT ${CAMPOS} ${PUBLICO} AND c.id=$1`, [req.params.id]);
    if (!r.rowCount) return res.status(404).json({ code: 'CONTENIDO_NO_DISPONIBLE', message: 'El recurso no existe o no está disponible.' });
    res.json({ contenido: r.rows[0] });
  } catch (error) {
    console.error('Error recurso de biblioteca:', error.code || error.message);
    res.status(500).json({ code: 'BIBLIOTECA_FALLIDA', message: 'No fue posible consultar el recurso.' });
  }
});

export default router;
