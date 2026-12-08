// Reglas de la versión 2 para jornadas (DEC-04, DEC-05).
// Funciones puras: no tocan la base de datos, por eso se prueban solas.

export const ZONA_OAXACA = 'America/Mexico_City';
export const DIAS_MAX_JORNADA = 3;   // RN-11: la jornada difunde e invita; no enseña a leer.
export const LENGUAS_MAX_JORNADA = 6;

const fechaLocal = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_OAXACA, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Día del calendario en Oaxaca, como número de días desde 1970 (para restar fechas sin horas). */
function diaLocal(fecha) {
  const [a, m, d] = fechaLocal.format(fecha).split('-').map(Number);
  return Date.UTC(a, m - 1, d) / 86_400_000;
}

/**
 * RN-11: días NATURALES que ocupa la jornada, contados en hora de Oaxaca.
 * Lunes 8:00 → miércoles 20:00 = 3 días (válido). Lunes 8:00 → jueves 7:00 = 4 días (no válido),
 * aunque sean menos de 72 horas.
 */
export function diasNaturales(inicio, fin) {
  return diaLocal(new Date(fin)) - diaLocal(new Date(inicio)) + 1;
}

export function revisarDuracion(inicio, fin) {
  const a = new Date(inicio), b = new Date(fin);
  if (!Number.isFinite(a.getTime()) || !Number.isFinite(b.getTime()) || b <= a) {
    return { ok: false, status: 400, code: 'DATOS_INVALIDOS', message: 'La fecha de término debe ser posterior al inicio.' };
  }
  if (diasNaturales(a, b) > DIAS_MAX_JORNADA) {
    return { ok: false, status: 422, code: 'DURACION_JORNADA', message: `Una jornada dura como máximo ${DIAS_MAX_JORNADA} días naturales: difunde e invita.` };
  }
  return { ok: true };
}

const idValido = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));

/**
 * Lenguas de una jornada: de 0 a 6 combinaciones { lenguaId, varianteId (opcional), prioridad }.
 * Solo valida la forma; que la lengua exista y la variante le pertenezca lo comprueba la ruta.
 */
export function validarLenguasJornada(lista) {
  if (lista === undefined || lista === null) return { ok: true, value: [] };
  if (!Array.isArray(lista)) return { ok: false, message: 'Las lenguas deben enviarse como una lista.' };
  if (lista.length > LENGUAS_MAX_JORNADA) return { ok: false, message: `Indica como máximo ${LENGUAS_MAX_JORNADA} lenguas.` };
  const vistos = new Set();
  const value = [];
  for (const item of lista) {
    if (!item || typeof item !== 'object') return { ok: false, message: 'Lengua inválida.' };
    if (!idValido(item.lenguaId)) return { ok: false, message: 'Selecciona una lengua válida.' };
    const varianteId = item.varianteId === undefined || item.varianteId === null || item.varianteId === '' ? null : item.varianteId;
    if (varianteId !== null && !idValido(varianteId)) return { ok: false, message: 'Selecciona una variante válida.' };
    if (!['deseable', 'requerida'].includes(item.prioridad)) return { ok: false, message: 'Indica si la lengua es deseable o requerida.' };
    const clave = `${item.lenguaId}-${varianteId ?? ''}`;
    if (vistos.has(clave)) return { ok: false, message: 'No repitas la misma lengua y variante.' };
    vistos.add(clave);
    value.push({ lenguaId: String(item.lenguaId), varianteId: varianteId === null ? null : String(varianteId), prioridad: item.prioridad });
  }
  return { ok: true, value };
}

/** RF-26: al finalizar se registra cuántas personas mostraron interés. Solo un total, sin nombres. */
export function validarPersonasInteresadas(v) {
  if (!Number.isInteger(v) || v < 0 || v > 100000) {
    return { ok: false, message: 'Indica cuántas personas mostraron interés (un número entero de 0 o más).' };
  }
  return { ok: true, value: v };
}
