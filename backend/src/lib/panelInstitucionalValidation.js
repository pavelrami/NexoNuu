import { revisarDuracion, validarLenguasJornada } from './reglasJornada.js';

export const validInstitutionId =(value) => typeof value === 'string' && /^[1-9]\d{0,14}$/.test(value);

export function validateNewJornada(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, message: 'Formulario invalido.' };
  const titulo = typeof body.titulo === 'string' ? body.titulo.trim() : '';
  const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
  if (titulo.length < 8 || titulo.length > 220) return { ok: false, message: 'El titulo debe tener entre 8 y 220 caracteres.' };
  if (descripcion.length < 30 || descripcion.length > 2000) return { ok: false, message: 'La descripcion debe tener entre 30 y 2000 caracteres.' };
  if (!validInstitutionId(String(body.comunidadId ?? ''))) return { ok: false, message: 'Selecciona una comunidad valida.' };
  if (!Number.isInteger(body.cupo) || body.cupo < 1 || body.cupo > 500) return { ok: false, message: 'El cupo debe estar entre 1 y 500.' };
  if (typeof body.inicio !== 'string' || typeof body.fin !== 'string' || !/T\d{2}:\d{2}/.test(body.inicio) || !/T\d{2}:\d{2}/.test(body.fin)) return { ok: false, message: 'Indica fecha y horario de inicio y termino.' };
  const inicio = new Date(body.inicio), fin = new Date(body.fin);
  if (!Number.isFinite(inicio.getTime()) || !Number.isFinite(fin.getTime()) || inicio.getTime() <= Date.now()) return { ok: false, message: 'La jornada debe comenzar en una fecha futura.' };
  // RN-11 (versión 2): 3 días naturales en hora de Oaxaca. Antes eran 7 días sin fuente.
  const duracion = revisarDuracion(inicio, fin);
  if (!duracion.ok) return duracion;
  const lenguas = validarLenguasJornada(body.lenguas);
  if (!lenguas.ok) return lenguas;
  const esDemo = body.esDemo === true;
  return { ok: true, value: { titulo, descripcion, comunidadId: String(body.comunidadId), cupo: body.cupo, inicio: inicio.toISOString(), fin: fin.toISOString(), esDemo, lenguas: lenguas.value } };
}

/** Las jornadas de demostracion se gestionan solo si el servidor lo permite (ALLOW_DEMO_POSTULACIONES=1). */
export function demoHabilitado(env = process.env) {
  return env.ALLOW_DEMO_POSTULACIONES === '1';
}

/**
 * Una jornada real siempre es gestionable por su institucion verificada.
 * Una jornada de demostracion, solo con el modo demo activo.
 * La pertenencia a la institucion y su verificacion se comprueban en la ruta.
 */
export function puedeGestionarJornada(j, { demo = false } = {}) {
  return Boolean(j) && (j.es_demo !== true || demo === true);
}
