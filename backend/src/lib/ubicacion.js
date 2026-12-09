// Ubicación real de una jornada o un círculo (incremento K). Es opcional; si llega, van las dos coordenadas.
// El recuadro cubre Oaxaca con margen (latitud 15 a 19, longitud -99 a -93), igual que el CHECK de la migración 015.
const err = (message) => ({ ok: false, status: 400, code: 'UBICACION_INVALIDA', message });
const numero = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

/** Devuelve { ok: true, value: { lat, lng, ref } } con null cuando no se indicó ubicación. */
export function validarUbicacion(body = {}) {
  const lat = numero(body.ubicacionLat), lng = numero(body.ubicacionLng);
  const ref = typeof body.ubicacionRef === 'string' ? body.ubicacionRef.trim() : '';
  if (lat === null && lng === null) {
    if (ref) return err('Marca el punto en el mapa además de la referencia.');
    return { ok: true, value: { lat: null, lng: null, ref: null } };
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return err('La ubicación no es válida.');
  if (lat < 15 || lat > 19 || lng < -99 || lng > -93) return err('El punto debe estar dentro de Oaxaca.');
  if (ref.length > 200) return err('La referencia admite hasta 200 caracteres.');
  return { ok: true, value: { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, ref: ref || null } };
}

// Estados de postulación con los que la persona ya puede ver dónde es.
export const ACEPTADA_JORNADA = ['aceptada'];
export const ACEPTADA_CIRCULO = ['aceptada', 'activa', 'concluida'];

/** ¿El formulario trae el lugar? Si no trae ninguno de los tres campos, la ubicación guardada no se toca. */
export const traeUbicacion = (body = {}) => ['ubicacionLat', 'ubicacionLng', 'ubicacionRef'].some((k) => body[k] !== undefined);
