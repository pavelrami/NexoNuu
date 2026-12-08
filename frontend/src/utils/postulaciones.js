// Situación de la jornada de cada postulación (la calcula el servidor con la misma regla de la lista pública).
// Solo «proxima» y «en_curso» cuentan como vigentes; lo demás pasa al historial.
export const esVigente = (p) => p.situacion === 'proxima' || p.situacion === 'en_curso';

export const SITUACION = {
  en_curso: ['Sucede ahora', 'ok'],
  cancelada: ['Jornada cancelada', 'alerta'],
  terminada: ['Ya terminó', 'neutro'],
  no_disponible: ['Ya no está disponible', 'neutro'],
};
