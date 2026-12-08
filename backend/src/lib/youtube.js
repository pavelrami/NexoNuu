// RN-23: de un enlace de YouTube solo se guarda el IDENTIFICADOR de 11 caracteres; nunca la URL ni HTML.
// Se analiza con new URL() y se compara el dominio EXACTO: "youtube.com.malo.mx" no es YouTube.
// Formatos aceptados (con o sin "www." en youtube.com):
//   https://www.youtube.com/watch?v=ID   https://youtu.be/ID   https://www.youtube.com/embed/ID

const ID = /^[A-Za-z0-9_-]{11}$/;
const DOMINIOS_YOUTUBE = new Set(['youtube.com', 'www.youtube.com']);

const error = { ok: false, status: 422, code: 'ENLACE_NO_VALIDO', message: 'Solo se aceptan enlaces de YouTube (youtube.com/watch?v=…, youtu.be/… o youtube.com/embed/…).' };

/** Devuelve { ok: true, id } o el error 422. */
export function youtubeId(entrada) {
  if (typeof entrada !== 'string' || entrada.length > 300) return error;
  let u;
  try { u = new URL(entrada.trim()); } catch { return error; }
  // Solo https, sin usuario ni contraseña (https://usuario@youtube.com/...) y sin puerto.
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return error;
  let id = null;
  if (u.hostname === 'youtu.be') {
    const partes = u.pathname.split('/').filter(Boolean);
    if (partes.length === 1) id = partes[0];
  } else if (DOMINIOS_YOUTUBE.has(u.hostname)) {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const partes = u.pathname.split('/').filter(Boolean);
      if (partes.length === 2 && partes[0] === 'embed') id = partes[1];
    }
  }
  return id && ID.test(id) ? { ok: true, id } : error;
}

/** Dirección del reproductor sin cookies de seguimiento. Se arma aquí, a partir del identificador validado. */
export const urlReproductor = (id) => (ID.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}` : null);
