import { Icon } from '../Icons.jsx';

// Lector de documentos (incremento K). Un PDF se muestra dentro del sitio; si el sitio de origen
// no permite mostrarlo aquí, siempre queda el botón para abrir el documento original.
// Solo se aceptan direcciones https de gob.mx (el servidor ya lo validó; aquí se vuelve a comprobar).
export const documentoSeguro = (url) => {
  try { const u = new URL(url); return u.protocol === 'https:' && (u.hostname === 'gob.mx' || u.hostname.endsWith('.gob.mx')); }
  catch { return false; }
};

export default function VisorDocumento({ url, titulo, compacto = false }) {
  if (typeof url !== 'string' || !documentoSeguro(url)) return null;
  const pdf = /\.pdf$/i.test(new URL(url).pathname);
  return <div className={`visor-doc${compacto ? ' visor-doc--compacto' : ''}`}>
    {pdf && <iframe src={url} title={`Documento: ${titulo}`} loading="lazy" referrerPolicy="no-referrer" />}
    <a className="btn btn-outline btn-sm" href={url} target="_blank" rel="noopener noreferrer">
      Abrir documento original <Icon name="arrowUpRight" size={14} /></a>
  </div>;
}
