// RN-23 (incremento K): un material puede enlazar un documento oficial, solo de sitios de gobierno de México.
// Se analiza con new URL() y se compara el dominio: "gob.mx.malo.com" no es gob.mx.
// Ampliar la lista requiere revisar que cada dominio sea una fuente oficial. [verificar] otros dominios oficiales.
const DOMINIOS = ['gob.mx'];

const error = { ok: false, status: 422, code: 'DOCUMENTO_NO_VALIDO', message: 'El documento debe ser un enlace https de un sitio oficial del gobierno de México (terminado en gob.mx).' };

/** Devuelve { ok: true, url, pdf } o el error 422. `pdf` indica si se puede mostrar dentro del sitio. */
export function documentoOficial(entrada) {
  if (typeof entrada !== 'string' || entrada.length > 500) return error;
  let u;
  try { u = new URL(entrada.trim()); } catch { return error; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return error;
  const host = u.hostname.toLowerCase();
  if (!DOMINIOS.some((d) => host === d || host.endsWith(`.${d}`))) return error;
  return { ok: true, url: u.href, pdf: /\.pdf$/i.test(u.pathname) };
}
