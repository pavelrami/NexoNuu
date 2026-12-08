import { Icon } from './Icons.jsx';

// Enlace al documento original (PDF o página oficial) de un material de la biblioteca.
// Solo se muestra si la dirección empieza con https:// para no abrir enlaces inseguros.
export default function EnlaceFuente({ url }) {
  if (typeof url !== 'string' || !url.startsWith('https://')) return null;
  return <p className="recurso-fuente">
    <a className="btn btn-outline btn-sm" href={url} target="_blank" rel="noopener noreferrer">
      Abrir el documento original <Icon name="arrowUpRight" size={14} /></a>
  </p>;
}
