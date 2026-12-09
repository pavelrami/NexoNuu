// Biblioteca pública (Incremento H). Solo contenido aprobado y público. Sin datos de quién lo propuso ni lo revisó.
import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { sameOriginWrite, limitRequests } from '../lib/limits.js';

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

// ----- Avance de lectura (incremento K): la persona voluntaria marca un material como terminado -----
const soloVoluntariado = exigirSesion({ rol: 'voluntario' });
const limiteAvance = limitRequests({ prefix: 'material-terminado', max: 120, windowMs: 15 * 60_000 });
const idOk = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));

router.get('/mios/terminados', soloVoluntariado, async (req, res) => {
  try {
    const r = await pool.query(`SELECT c.id, c.titulo, g.terminado_en AS "terminadoEn" FROM contenido_progreso g
      JOIN contenidos c ON c.id=g.contenido_id WHERE g.usuario_id=$1 ORDER BY g.terminado_en DESC`, [req.cuenta.id]);
    res.json({ terminados: r.rows });
  } catch (error) {
    console.error('Error avance de materiales:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar tu avance.' });
  }
});

// Solo se marca un material que está aprobado y es público.
router.post('/:id/terminado', soloVoluntariado, sameOriginWrite, limiteAvance, async (req, res) => {
  if (!idOk(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Identificador no válido.' });
  try {
    const r = await pool.query(`INSERT INTO contenido_progreso (usuario_id, contenido_id)
      SELECT $1, c.id FROM contenidos c WHERE c.id=$2 AND c.estado='aprobado' AND c.visibilidad='publica'
      ON CONFLICT DO NOTHING RETURNING contenido_id`, [req.cuenta.id, req.params.id]);
    if (!r.rowCount) {
      const existe = await pool.query(`SELECT 1 FROM contenido_progreso WHERE usuario_id=$1 AND contenido_id=$2`, [req.cuenta.id, req.params.id]);
      if (!existe.rowCount) return res.status(404).json({ code: 'CONTENIDO_NO_DISPONIBLE', message: 'El material no está disponible.' });
    }
    res.json({ message: 'Material marcado como terminado.', terminado: true });
  } catch (error) {
    console.error('Error marcar material:', error.code || error.message);
    res.status(500).json({ message: 'No se pudo guardar tu avance.' });
  }
});

router.delete('/:id/terminado', soloVoluntariado, sameOriginWrite, limiteAvance, async (req, res) => {
  if (!idOk(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Identificador no válido.' });
  try {
    await pool.query('DELETE FROM contenido_progreso WHERE usuario_id=$1 AND contenido_id=$2', [req.cuenta.id, req.params.id]);
    res.json({ message: 'Marca quitada.', terminado: false });
  } catch (error) {
    console.error('Error desmarcar material:', error.code || error.message);
    res.status(500).json({ message: 'No se pudo guardar tu avance.' });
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
