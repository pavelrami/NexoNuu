import { FUENTES, OTRAS_PUERTAS, PROGRAMAS } from '../data/fuentes.js';
import { Icon } from '../components/Icons.jsx';

// Otros programas públicos de alfabetización. Antes estaban repartidos en Inicio, Voluntariado e Instituciones.
function Enlace({ url, texto }) {
  return <a className="fuente" href={url} target="_blank" rel="noopener noreferrer">{texto} <Icon name="arrowUpRight" size={13} /></a>;
}

export default function Programas() {
  return <section className="container pagina-simple">
    <h1>Otros programas</h1>
    <p className="pagina-nota">Información pública. Nexo Ñuu no tiene convenio con estas instituciones.</p>

    <h2>Programas de alfabetización</h2>
    <ul className="lista-simple">{PROGRAMAS.map((p) => {
      const f = FUENTES[p.fuente];
      return <li key={p.id}>
        <strong>{p.titulo}</strong>
        <small>{p.quien}</small>
        <Enlace url={p.enlace?.url || f.url} texto={p.enlace?.texto || f.nombre} />
      </li>;
    })}</ul>

    <h2>Si quieres sumarte directamente</h2>
    <ul className="lista-simple">{OTRAS_PUERTAS.map((p) => {
      const f = FUENTES[p.fuente];
      return <li key={p.titulo}>
        <strong>{p.titulo}</strong>
        <small>{p.texto}</small>
        <Enlace url={f.url} texto={f.nombre} />
      </li>;
    })}</ul>
  </section>;
}
