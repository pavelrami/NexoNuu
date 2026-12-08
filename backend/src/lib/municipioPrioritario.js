// DEC-03 · RN-13: solo se trabaja en municipios cuya tasa de analfabetismo es MAYOR que la estatal.
// La tasa estatal NO se escribe aquí: se lee de la fuente vigente (tabla fuentes_indicador).
//
//   muy_alta       tasa >= 2 × estatal  (criterio propio: el doble de la tasa estatal)
//   alta           estatal < tasa < 2 × estatal
//   sin_prioridad  tasa <= estatal      (igual a la estatal NO es prioritario)
//   sin_dato       falta la cifra oficial: no se puede elegir hasta cargarla

const numero = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/** Devuelve 'muy_alta', 'alta', 'sin_prioridad' o 'sin_dato'. Acepta números o textos de PostgreSQL (NUMERIC). */
export function prioridad(tasa, tasaEstatal) {
  const t = numero(tasa), e = numero(tasaEstatal);
  if (t === null || e === null || !Number.isFinite(t) || !Number.isFinite(e)) return 'sin_dato';
  // Se compara en centésimas enteras para evitar errores de redondeo (11.8 × 2 = 23.6).
  const tc = Math.round(t * 100), ec = Math.round(e * 100);
  if (tc >= ec * 2) return 'muy_alta';
  if (tc > ec) return 'alta';
  return 'sin_prioridad';
}

export const esPrioritario = (p) => p === 'muy_alta' || p === 'alta';

export const ETIQUETA_PRIORIDAD = { muy_alta: 'Muy alta', alta: 'Alta', sin_prioridad: 'Sin prioridad', sin_dato: 'Sin dato' };

/**
 * Decide si una comunidad permite crear o publicar una jornada.
 * `fila` viene de la consulta: { municipio_id, tasa, tasa_estatal }.
 * Devuelve { ok: true, prioridad } o { ok: false, status: 422, code, message }.
 */
export function revisarMunicipio(fila) {
  if (!fila || !fila.municipio_id) {
    return { ok: false, status: 422, code: 'MUNICIPIO_SIN_DATO', message: 'La comunidad no está vinculada a un municipio con dato oficial de analfabetismo. Elige otra comunidad.' };
  }
  const p = prioridad(fila.tasa, fila.tasa_estatal);
  if (p === 'sin_dato') {
    return { ok: false, status: 422, code: 'MUNICIPIO_SIN_DATO', message: 'Falta la tasa oficial de analfabetismo de este municipio: no se puede elegir hasta cargarla.' };
  }
  if (!esPrioritario(p)) {
    return { ok: false, status: 422, code: 'MUNICIPIO_NO_PRIORITARIO', message: 'Este municipio tiene una tasa de analfabetismo igual o menor que la estatal: Nexo Ñuu solo trabaja en municipios prioritarios.' };
  }
  return { ok: true, prioridad: p };
}
