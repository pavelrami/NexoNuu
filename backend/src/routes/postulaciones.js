import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { limitRequests, sameOriginWrite } from '../lib/limits.js';
import { allowDemo, canApplyToJornada, telefonoObligatorio, validId } from '../lib/postulacionesRules.js';
import { aceptacionesPendientes } from '../lib/aceptaciones.js';
import { situacionJornada } from '../lib/jornadaLifecycle.js';

const router = Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code:'BASE_NO_CONFIGURADA', message:'Base de datos no disponible.' });
  next();
});
// Cada peticion identifica al voluntario a partir de su sesion; no aceptar usuario_id del cliente.
// Sesión vigente de una cuenta con acceso (RN-14) y con el rol voluntario: 401 sin sesión, 403 sin permiso.
router.use(exigirSesion({ rol: 'voluntario' }), (req, _res, next) => { req.voluntario = { id: req.cuenta.id, telefono_verificado: Boolean(req.cuenta.telefono_verificado_en), aviso_version: req.cuenta.aviso_version, mayor_edad_declarada_en: req.cuenta.mayor_edad_declarada_en, tipo_registro: req.cuenta.tipo_registro }; next(); });
router.use((req,res,next) => ['POST','PUT','PATCH','DELETE'].includes(req.method) ? sameOriginWrite(req,res,next) : next());

router.get('/mias', async (req,res) => {
  try {
    const result = await pool.query(`
      SELECT p.id, p.jornada_id AS "jornadaId", p.estado, p.creada_en AS "creadaEn",
             p.actualizada_en AS "actualizadaEn", j.titulo, j.inicio, j.fin,
             j.es_demo AS "esDemo", i.nombre AS institucion,
             c.nombre AS comunidad, c.municipio,
             j.estado AS "estadoJornada", (i.estado_verificacion='verificada') AS verificada
      FROM postulaciones p JOIN jornadas j ON j.id=p.jornada_id
      JOIN instituciones i ON i.id=j.institucion_id
      JOIN comunidades c ON c.id=j.comunidad_id
      WHERE p.voluntario_id=$1 ORDER BY p.creada_en DESC, p.id DESC LIMIT 100`, [req.voluntario.id]);
    // Misma regla que la lista pública: el panel solo trata como vigente lo que cualquier visitante ve.
    const ahora = Date.now();
    const postulaciones = result.rows.map(({ verificada, ...p }) => ({
      ...p, situacion: situacionJornada({ estado: p.estadoJornada, verificada, inicio: p.inicio, fin: p.fin }, ahora),
    }));
    res.json({ postulaciones });
  } catch (error) {
    console.error('Error consultar postulaciones:', error.code || error.message);
    res.status(500).json({code:'POSTULACIONES_FALLIDAS',message:'No se pudieron consultar las solicitudes.'});
  }
});

router.post('/', limitRequests({prefix:'postular',max:12,windowMs:15*60_000}), async (req,res) => {
  const id = req.body?.jornadaId;
  if (!validId(String(id || ''))) return res.status(400).json({code:'JORNADA_INVALIDA',message:'Selecciona una jornada valida.'});
  // RN-19 y RN-27: solo se postula quien declaró 18 años o más y aceptó el aviso vigente.
  const faltan = aceptacionesPendientes({ roles: ['voluntario'], tipoRegistro: req.voluntario.tipo_registro,
    avisoVersion: req.voluntario.aviso_version, mayorEdadEn: req.voluntario.mayor_edad_declarada_en });
  if (!faltan.completas) return res.status(403).json({ code: 'ACEPTACION_PENDIENTE', message: 'Antes de postularte declara que tienes 18 años o más y acepta el aviso de privacidad desde Mi espacio.' });
  if (telefonoObligatorio() && !req.voluntario.telefono_verificado) return res.status(403).json({code:'TELEFONO_PENDIENTE',message:'Verifica tu teléfono antes de postularte.'});
  const client = await pool.connect().catch(() => null);
  if (!client) return res.status(503).json({code:'BASE_NO_DISPONIBLE',message:'Base de datos no disponible.'});
  try {
    await client.query('BEGIN');
    const profile = await client.query('SELECT usuario_id FROM perfiles_voluntario WHERE usuario_id=$1', [req.voluntario.id]);
    const jornada = await client.query(`SELECT j.id,j.estado,j.inicio,j.cupo,j.es_demo,j.postulaciones_habilitadas,
                    i.estado_verificacion FROM jornadas j JOIN instituciones i ON i.id=j.institucion_id
                    WHERE j.id=$1 FOR UPDATE OF j`, [id]);
    if (!profile.rowCount) {
      // Perfil básico para no bloquear la postulación; la institución verá que está incompleto.
      await client.query(`INSERT INTO perfiles_voluntario (usuario_id, disponibilidad) VALUES ($1,'variable') ON CONFLICT DO NOTHING`, [req.voluntario.id]);
    }
    if (!canApplyToJornada(jornada.rows[0],{demo:allowDemo()})) {
      await client.query('ROLLBACK');
      return res.status(403).json({code:'JORNADA_NO_ADMITE_SOLICITUDES',message:'Esta jornada no admite postulaciones.'});
    }
    const already = await client.query('SELECT id FROM postulaciones WHERE jornada_id=$1 AND voluntario_id=$2', [id,req.voluntario.id]);
    if (already.rowCount) {await client.query('ROLLBACK'); return res.status(409).json({code:'SOLICITUD_DUPLICADA',message:'Ya existe una solicitud para esta jornada.'});}
    const capacity = await client.query("SELECT COUNT(*)::integer AS ocupados FROM postulaciones WHERE jornada_id=$1 AND estado='aceptada'", [id]);
    if (capacity.rows[0].ocupados >= jornada.rows[0].cupo) { await client.query('ROLLBACK'); return res.status(409).json({code:'CUPO_AGOTADO',message:'No hay cupos disponibles.'}); }
    const created = await client.query(`INSERT INTO postulaciones(jornada_id,voluntario_id,estado)
      VALUES ($1,$2,'pendiente') RETURNING id, estado`, [id,req.voluntario.id]);
    await client.query('COMMIT');
    res.status(201).json({postulacion:created.rows[0],message:'Solicitud registrada como pendiente.'});
  } catch(error) {
    await client.query('ROLLBACK').catch(()=>{});
    if (error.code==='23505') return res.status(409).json({code:'SOLICITUD_DUPLICADA',message:'Ya existe una solicitud para esta jornada.'});
    console.error('Error registrar postulacion:',error.code||error.message);
    res.status(500).json({code:'POSTULACION_FALLIDA',message:'No se pudo registrar la solicitud.'});
  } finally {client.release();}
});

router.patch('/:id/retirar', limitRequests({prefix:'retirar',max:20,windowMs:15*60_000}), async (req,res) => {
  if (!validId(req.params.id)) return res.status(400).json({code:'ID_INVALIDO',message:'Solicitud invalida.'});
  try {
    const changed = await pool.query(`UPDATE postulaciones SET estado='retirada', actualizada_en=now()
      WHERE id=$1 AND voluntario_id=$2 AND estado='pendiente'
      RETURNING id,estado`,[req.params.id,req.voluntario.id]);
    if (!changed.rowCount) return res.status(409).json({code:'NO_SE_PUEDE_RETIRAR',message:'La solicitud no existe o ya fue resuelta o retirada.'});
    res.json({postulacion:changed.rows[0],message:'Solicitud retirada.'});
  } catch(error) {
    console.error('Error retiro de postulacion:',error.code||error.message);
    res.status(500).json({code:'RETIRO_FALLIDO',message:'No se pudo retirar la solicitud.'});
  }
});
export default router;
