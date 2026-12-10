// Buscador de direcciones (ajuste del incremento K, 2026-12-09). Usa Nominatim, el buscador de OpenStreetMap,
// el mismo proyecto que ya da el mapa. Aquí solo hay funciones puras: armar la dirección de consulta y resumir
// la respuesta. La llamada real la hace routes/ubicaciones.js, de una en una y con un segundo de espera mínimo,
// como pide la política de uso de Nominatim (https://operations.osmfoundation.org/policies/nominatim/).
export const NOMINATIM = 'https://nominatim.openstreetmap.org';
// Recuadro de Oaxaca con margen: igual que el CHECK de la migración 015 (latitud 15 a 19, longitud -99 a -93).
const RECUADRO = '-99,19,-93,15'; // izquierda, arriba, derecha, abajo

const texto = (v) => (typeof v === 'string' ? v.trim() : '');

/** Valida lo que escribe la institución. Devuelve { ok, q } o un error 400. */
export function validarBusqueda(q) {
  const t = texto(q).replace(/\s+/g, ' ');
  if (t.length < 3 || t.length > 150) return { ok: false, status: 400, code: 'DATOS_INVALIDOS', message: 'Escribe de 3 a 150 caracteres para buscar.' };
  return { ok: true, q: t };
}

/** Dirección de búsqueda: solo México, solo dentro del recuadro de Oaxaca, en español, hasta 5 resultados. */
export function urlBusqueda(q) {
  const p = new URLSearchParams({ q, format: 'jsonv2', addressdetails: '1', limit: '5', countrycodes: 'mx',
    viewbox: RECUADRO, bounded: '1', 'accept-language': 'es' });
  return `${NOMINATIM}/search?${p}`;
}

/** Dirección inversa: de un punto a la localidad y el municipio. */
export function urlInversa(lat, lng) {
  const p = new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'jsonv2', addressdetails: '1', zoom: '16', 'accept-language': 'es' });
  return `${NOMINATIM}/reverse?${p}`;
}

/**
 * Lugar corto para mostrar a todas las personas: localidad y municipio (sin calle ni número).
 * En México Nominatim suele poner el municipio en `county` o `municipality`.
 */
export function lugarCorto(address = {}) {
  const localidad = address.village || address.town || address.city || address.hamlet || address.suburb || address.neighbourhood || '';
  const municipio = address.municipality || address.county || '';
  const partes = [localidad, municipio].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
  if (!partes.length && address.state) partes.push(address.state);
  return partes.join(', ').slice(0, 200);
}

/** Resume un resultado de Nominatim; descarta lo que cae fuera de Oaxaca. */
export function resumirResultado(item) {
  const lat = Math.round(Number(item?.lat) * 1e6) / 1e6, lng = Math.round(Number(item?.lon) * 1e6) / 1e6;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 15 || lat > 19 || lng < -99 || lng > -93) return null;
  return { lat, lng, nombre: texto(item.display_name).slice(0, 300), lugar: lugarCorto(item.address) };
}
