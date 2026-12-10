// Ubicación real de jornadas y círculos (incremento K).
// - Leerla: solo la persona ACEPTADA (jornada: postulación aceptada; círculo: asesoría aceptada, activa o concluida)
//   o quien representa a la institución organizadora. Cualquier otra cuenta recibe 403, sin pistas del lugar.
// - Guardarla: solo la institución organizadora, en una jornada o círculo que no esté cancelado.
import { Router } from 'express';
import { pool } from '../db.js';
import { exigirSesion } from './sesion.js';
import { exigirInstitucion } from './comun.js';
import { sameOriginWrite, limitRequests } from '../lib/limits.js';
import { validarUbicacion, ACEPTADA_JORNADA, ACEPTADA_CIRCULO } from '../lib/ubicacion.js';
import { validarBusqueda, urlBusqueda, urlInversa, resumirResultado, lugarCorto } from '../lib/geocodificar.js';

const router = Router();
const idOk = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'Base de datos no disponible.' });
  next();
});

const SIN_PERMISO = { code: 'SIN_PERMISO', message: 'La ubicación solo la ven las personas aceptadas.' };
const responder = (res, fila) => {
  if (!fila) return res.status(404).json({ code: 'NO_ENCONTRADO', message: 'No encontrado.' });
  if (!fila.permitido) return res.status(403).json(SIN_PERMISO);
  if (fila.lat === null) return res.json({ ubicacion: null });
  return res.json({ ubicacion: { lat: Number(fila.lat), lng: Number(fila.lng), referencia: fila.ref } });
};
const esRepresentante = `EXISTS (SELECT 1 FROM institucion_usuario iu WHERE iu.institucion_id=x.institucion_id AND iu.usuario_id=$2 AND iu.estado='activo')`;

router.get('/jornadas/:id', exigirSesion(), async (req, res) => {
  if (!idOk(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Identificador no válido.' });
  try {
    const r = await pool.query(`SELECT x.ubicacion_lat AS lat, x.ubicacion_lng AS lng, x.ubicacion_ref AS ref,
        (${esRepresentante} OR EXISTS (SELECT 1 FROM postulaciones p WHERE p.jornada_id=x.id AND p.voluntario_id=$2 AND p.estado = ANY($3))) AS permitido
      FROM jornadas x WHERE x.id=$1`, [req.params.id, req.cuenta.id, ACEPTADA_JORNADA]);
    responder(res, r.rows[0]);
  } catch (error) {
    console.error('Error ubicacion de jornada:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar la ubicación.' });
  }
});

router.get('/circulos/:id', exigirSesion(), async (req, res) => {
  if (!idOk(req.params.id)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Identificador no válido.' });
  try {
    const r = await pool.query(`SELECT x.ubicacion_lat AS lat, x.ubicacion_lng AS lng, x.ubicacion_ref AS ref,
        (${esRepresentante} OR EXISTS (SELECT 1 FROM postulaciones_asesor pa JOIN circulo_etapas e ON e.id=pa.etapa_id
          WHERE e.circulo_id=x.id AND pa.voluntario_id=$2 AND pa.estado = ANY($3))) AS permitido
      FROM circulos x WHERE x.id=$1`, [req.params.id, req.cuenta.id, ACEPTADA_CIRCULO]);
    responder(res, r.rows[0]);
  } catch (error) {
    console.error('Error ubicacion de circulo:', error.code || error.message);
    res.status(500).json({ message: 'No fue posible consultar la ubicación.' });
  }
});

// ----- Buscador de direcciones (ajuste del 2026-12-09) -----
// Solo para quien crea jornadas o círculos (representantes) y para la administración. El servidor consulta
// Nominatim de una en una, con al menos 1.1 segundos entre consultas, y guarda en memoria las respuestas recientes.
const AGENTE = process.env.GEOCODER_USER_AGENT || 'NexoNuu/1.0 (alfabetizacion en Oaxaca)';
const memoria = new Map();
let cola = Promise.resolve();
let ultima = 0;
function consultar(url) {
  if (memoria.has(url)) return Promise.resolve(memoria.get(url));
  const turno = cola.then(async () => {
    const espera = ultima + 1100 - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    ultima = Date.now();
    const r = await fetch(url, { headers: { 'User-Agent': AGENTE, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`Nominatim ${r.status}`);
    const datos = await r.json();
    if (memoria.size > 300) memoria.delete(memoria.keys().next().value);
    memoria.set(url, datos);
    return datos;
  });
  cola = turno.catch(() => {});
  return turno;
}
const puedeBuscar = (req, res, next) => (req.cuenta.roles?.some((r) => ['representante', 'administrador'].includes(r))
  ? next() : res.status(403).json({ code: 'SIN_PERMISO', message: 'El buscador es para instituciones.' }));
const buscador = [exigirSesion(), puedeBuscar, limitRequests({ prefix: 'buscar-lugar', max: 40, windowMs: 15 * 60_000 })];

router.get('/buscar', buscador, async (req, res) => {
  const b = validarBusqueda(req.query.q);
  if (!b.ok) return res.status(b.status).json({ code: b.code, message: b.message });
  try {
    const lista = await consultar(urlBusqueda(b.q));
    res.json({ resultados: (Array.isArray(lista) ? lista : []).map(resumirResultado).filter(Boolean) });
  } catch (error) {
    console.error('Error del buscador de lugares:', error.message);
    res.status(502).json({ code: 'BUSCADOR_NO_DISPONIBLE', message: 'El buscador de direcciones no respondió. Marca el lugar tocando el mapa.' });
  }
});

router.get('/inverso', buscador, async (req, res) => {
  const v = validarUbicacion({ ubicacionLat: req.query.lat, ubicacionLng: req.query.lng });
  if (!v.ok || v.value.lat === null) return res.status(400).json({ code: 'UBICACION_INVALIDA', message: v.message || 'Punto inválido.' });
  try {
    const d = await consultar(urlInversa(v.value.lat, v.value.lng));
    res.json({ lugar: lugarCorto(d?.address) || null });
  } catch (error) {
    console.error('Error del buscador inverso:', error.message);
    res.status(502).json({ code: 'BUSCADOR_NO_DISPONIBLE', message: 'No se pudo saber la localidad. Escríbela a mano.' });
  }
});

// Guardar o quitar la ubicación. :id es la institución (exigirInstitucion lo comprueba).
const escritura = [exigirSesion({ rol: 'representante' }), sameOriginWrite, limitRequests({ prefix: 'ubicacion', max: 60, windowMs: 15 * 60_000 }), exigirInstitucion];
const TABLAS = { jornadas: { tabla: 'jornadas', cancelado: 'cancelada' }, circulos: { tabla: 'circulos', cancelado: 'cancelado' } };

router.put('/instituciones/:id/:tipo/:elementoId', escritura, async (req, res) => {
  const t = TABLAS[req.params.tipo];
  if (!t || !idOk(req.params.elementoId)) return res.status(400).json({ code: 'ID_INVALIDO', message: 'Identificador no válido.' });
  const v = validarUbicacion(req.body);
  if (!v.ok) return res.status(v.status).json({ code: v.code, message: v.message });
  try {
    // t.tabla viene de la lista fija TABLAS, nunca del usuario.
    const r = await pool.query(`UPDATE ${t.tabla} SET ubicacion_lat=$1, ubicacion_lng=$2, ubicacion_ref=$3
      WHERE id=$4 AND institucion_id=$5 AND estado<>$6 RETURNING id`,
    [v.value.lat, v.value.lng, v.value.ref, req.params.elementoId, req.params.id, t.cancelado]);
    if (!r.rowCount) return res.status(404).json({ code: 'NO_ENCONTRADO', message: 'No encontrado o cancelado.' });
    res.json({ message: v.value.lat === null ? 'Ubicación quitada.' : 'Ubicación guardada. Solo la verán las personas aceptadas.' });
  } catch (error) {
    if (error.code === '23514') return res.status(409).json({ code: 'LUGAR_REQUERIDO', message: 'Un círculo en revisión necesita su lugar: cámbialo, pero no lo quites.' });
    console.error('Error guardar ubicacion:', error.code || error.message);
    res.status(500).json({ message: 'No se pudo guardar la ubicación.' });
  }
});

export default router;
