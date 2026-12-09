// Reglas de la capacitación, la revisión de contenido y la evaluación de asesores (DEC-08, DEC-09).
// Funciones puras: sin base de datos. Las rutas consultan la base y llaman a estas funciones.
import { youtubeId } from './youtube.js';
import { documentoOficial } from './documento.js';

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const idValido = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
const err = (status, code, message) => ({ ok: false, status, code, message });

// ---------- Contenido ----------

/**
 * Propuesta de contenido de una institución. `cuerpo` es un resumen en texto, siempre visible
 * aunque el video no cargue. `autor` es obligatorio. El video (solo YouTube) y el documento (solo gob.mx) son opcionales (RN-23).
 */
export function validarContenido(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return err(400, 'DATOS_INVALIDOS', 'Formulario inválido.');
  const titulo = texto(body.titulo), cuerpo = texto(body.cuerpo), autor = texto(body.autor), enlace = texto(body.enlace);
  if (titulo.length < 8 || titulo.length > 220) return err(400, 'DATOS_INVALIDOS', 'El título debe tener entre 8 y 220 caracteres.');
  if (cuerpo.length < 30 || cuerpo.length > 5000) return err(400, 'DATOS_INVALIDOS', 'Escribe un resumen de 30 a 5000 caracteres: se muestra aunque el video no cargue.');
  if (autor.length < 3 || autor.length > 200) return err(400, 'DATOS_INVALIDOS', 'Indica quién es el autor o la fuente del material (3 a 200 caracteres).');
  let youtube = null;
  if (enlace) {
    const r = youtubeId(enlace);
    if (!r.ok) return r;
    youtube = r.id;
  }
  // Incremento K: también un documento oficial (PDF u otra página de gob.mx).
  let documento = null;
  const doc = texto(body.documento);
  if (doc) {
    const d = documentoOficial(doc);
    if (!d.ok) return d;
    documento = d.url;
  }
  return { ok: true, value: { titulo, cuerpo, autor, youtubeId: youtube, documento } };
}

/**
 * Decisiones del revisor: en_revision → aprobado | devuelto; aprobado → retirado.
 * Devolver o retirar exige un comentario de 10 caracteres o más. Aprobar exige la lista de comprobación
 * completa (abre, se reproduce, tiene autor, es adecuado); sin video, «se reproduce» no aplica.
 */
export function decisionRevision({ estado, accion, comentario, lista, conVideo, visibilidad }) {
  const c = texto(comentario);
  if (accion === 'aprobar') {
    if (estado !== 'en_revision') return err(409, 'ESTADO_INVALIDO', 'Solo se aprueba un contenido en revisión.');
    const l = lista || {};
    if (l.abre !== true || l.autor !== true || l.adecuado !== true || (conVideo && l.reproduce !== true)) {
      return err(422, 'LISTA_INCOMPLETA', 'Marca toda la lista de comprobación antes de aprobar.');
    }
    if (visibilidad !== undefined && !['publica', 'institucional'].includes(visibilidad)) return err(400, 'DATOS_INVALIDOS', 'Visibilidad inválida.');
    return { ok: true, estado: 'aprobado', visibilidad: visibilidad || 'institucional', comentario: c || null };
  }
  if (accion === 'devolver' || accion === 'retirar') {
    const desde = accion === 'devolver' ? 'en_revision' : 'aprobado';
    if (estado !== desde) return err(409, 'ESTADO_INVALIDO', accion === 'devolver' ? 'Solo se devuelve un contenido en revisión.' : 'Solo se retira un contenido aprobado.');
    if (c.length < 10 || c.length > 1000) return err(400, 'DATOS_INVALIDOS', 'Escribe un comentario de 10 a 1000 caracteres para la institución.');
    return { ok: true, estado: accion === 'devolver' ? 'devuelto' : 'retirado', comentario: c };
  }
  return err(400, 'DATOS_INVALIDOS', 'Acción no permitida.');
}

/** RN-24: nadie revisa lo que creó ni lo de una institución con la que tiene vínculo. Desde el incremento K revisa la administración. */
export function puedeRevisar({ revisorId, creadoPor, institucionId, institucionesDelRevisor = [] }) {
  if (String(revisorId) === String(creadoPor)) return false;
  if (institucionId != null && institucionesDelRevisor.map(String).includes(String(institucionId))) return false;
  return true;
}

/** La institución solo edita lo que está en revisión o devuelto; editar lo devuelto lo reenvía a revisión. */
export function edicionContenido(estado) {
  if (!['en_revision', 'devuelto'].includes(estado)) return err(409, 'ESTADO_INVALIDO', 'Solo se edita un contenido en revisión o devuelto. Un contenido aprobado no se cambia: propón uno nuevo.');
  return { ok: true, estado: 'en_revision' };
}

// ---------- Capacitación ----------

export const PASOS_MAX = 30;

/** Capacitación con sus pasos: lista ordenada de identificadores de contenido, sin repetir. */
export function validarCapacitacion(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return err(400, 'DATOS_INVALIDOS', 'Formulario inválido.');
  const titulo = texto(body.titulo), descripcion = texto(body.descripcion);
  if (titulo.length < 8 || titulo.length > 220) return err(400, 'DATOS_INVALIDOS', 'El título debe tener entre 8 y 220 caracteres.');
  if (descripcion.length > 2000) return err(400, 'DATOS_INVALIDOS', 'La descripción admite hasta 2000 caracteres.');
  if (!Array.isArray(body.pasos) || body.pasos.length > PASOS_MAX) return err(400, 'DATOS_INVALIDOS', `Indica los pasos como una lista de hasta ${PASOS_MAX} recursos.`);
  const pasos = body.pasos.map(String);
  if (!pasos.every(idValido)) return err(400, 'DATOS_INVALIDOS', 'Hay un recurso inválido en los pasos.');
  if (new Set(pasos).size !== pasos.length) return err(400, 'DATOS_INVALIDOS', 'Un recurso no puede repetirse en la misma capacitación.');
  if (body.activa === true && pasos.length === 0) return err(422, 'SIN_PASOS', 'Agrega al menos un paso antes de activar la capacitación.');
  return { ok: true, value: { titulo, descripcion: descripcion || null, activa: body.activa === true, pasos } };
}

/** Un contenido sirve como paso si es propio (cualquier estado) o de la biblioteca pública aprobada. */
export function contenidoUsable({ institucionId }, c) {
  if (String(c.institucion_id ?? '') === String(institucionId)) return true;
  return c.visibilidad === 'publica' && c.estado === 'aprobado';
}

/**
 * Avance de la persona: solo cuentan los pasos con contenido aprobado. Un recurso retirado aparece
 * como «No disponible», no cuenta y su progreso se conserva en la base.
 */
export function avance(pasos) {
  const disponibles = pasos.filter((p) => p.estado === 'aprobado');
  const vistos = disponibles.filter((p) => p.visto).length;
  return { total: disponibles.length, vistos, porcentaje: disponibles.length ? Math.round((vistos / disponibles.length) * 100) : 0 };
}

// ---------- Evaluación ----------

export const CRITERIOS = ['asistencia', 'trato', 'cumplimiento'];
export const ESCALA = { 1: 'Necesita mejorar', 2: 'Cumple', 3: 'Destaca' };

/** RN-25: tres criterios de 1 a 3. Sin texto libre: cualquier otro campo se rechaza. */
export function validarEvaluacion(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return err(400, 'DATOS_INVALIDOS', 'Formulario inválido.');
  const extra = Object.keys(body).filter((k) => !CRITERIOS.includes(k));
  if (extra.length) return err(400, 'DATOS_INVALIDOS', 'La evaluación solo admite asistencia, trato y cumplimiento, sin comentarios.');
  const value = {};
  for (const c of CRITERIOS) {
    if (!Number.isInteger(body[c]) || body[c] < 1 || body[c] > 3) return err(422, 'ESCALA_INVALIDA', `«${c}» va de 1 (necesita mejorar) a 3 (destaca).`);
    value[c] = body[c];
  }
  return { ok: true, value };
}

/** Participación que se puede evaluar: concluida y sin evaluación previa. */
export function puedeEvaluar({ estado, yaEvaluada }) {
  if (estado !== 'concluida') return err(409, 'ESTADO_INVALIDO', 'Solo se evalúa una participación concluida (al cerrar la etapa).');
  if (yaEvaluada) return err(409, 'YA_EVALUADA', 'Esta participación ya fue evaluada.');
  return { ok: true };
}

/**
 * RN-26: otra institución ve el resumen solo si la persona dio su consentimiento Y tiene una solicitud
 * pendiente, aceptada o activa en uno de sus círculos. Si no, solo { compartido: false }: no se dice
 * si existen evaluaciones.
 */
export function resumenParaInstitucion({ consentimiento, solicitudVigente, evaluaciones = [] }) {
  if (!consentimiento || !solicitudVigente) return { compartido: false };
  const n = evaluaciones.length;
  const promedio = (c) => (n ? Math.round((evaluaciones.reduce((s, e) => s + e[c], 0) / n) * 10) / 10 : null);
  return { compartido: true, evaluaciones: n, asistencia: promedio('asistencia'), trato: promedio('trato'), cumplimiento: promedio('cumplimiento') };
}
