import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getBiblioteca, getRecurso, getMisTerminados, marcarTerminado } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import Nuu from '../components/Nuu.jsx';
import { Topo } from '../components/Adornos.jsx';
import VideoYoutube from '../components/VideoYoutube.jsx';
import VisorDocumento from '../components/material/VisorDocumento.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMotion } from '../motion/useMotion.js';
import { nombreInstitucion } from '../utils/jornadaTexto.js';
import '../capacitacion.css';

// Biblioteca pública: solo materiales aprobados por la administración (incremento K).
export default function Biblioteca() {
  const [estado, setEstado] = useState({ fase: 'loading', items: [], error: '' });
  const ref = useRef(null);
  useEffect(() => {
    const c = new AbortController();
    getBiblioteca({ signal: c.signal })
      .then((d) => setEstado({ fase: 'done', items: d.contenidos || [], error: '' }))
      .catch((e) => { if (!c.signal.aborted) setEstado({ fase: 'error', items: [], error: e.message }); });
    return () => c.abort();
  }, []);
  useMotion(ref, null, [estado.fase]);

  return <div className="jornadas-page" ref={ref}>
    <section className="page-hero">
      <Topo className="page-hero-topo" seed={8} centros={[[0.85, 0.2, 7]]} />
      <div className="container">
        <h1 data-split>Biblioteca de materiales</h1>
        <p className="page-intro" data-reveal>Documentos y videos oficiales para quienes acompañan a personas adultas.</p>
      </div>
    </section>
    <div className="container jornadas-cuerpo">
      {estado.fase === 'loading' && <p className="p-cargando" role="status">Consultando la biblioteca…</p>}
      {estado.fase === 'error' && <div className="notice notice-warning" role="alert">{estado.error}</div>}
      {estado.fase === 'done' && estado.items.length === 0 && <div className="vacio"><Nuu className="vacio-nuu" />
        <div><h2>Todavía no hay materiales aprobados</h2><p>Cuando la administración apruebe un material, aparecerá aquí.</p></div></div>}
      {estado.items.length > 0 && <div className="j-grid j-grid--2">{estado.items.map((c) => <div className="j-card-wrap" key={c.id} data-reveal>
        <article className="j-card circulo-card"><div className="j-card-body">
          <ul className="j-tags" aria-label="Datos clave">
            <li className="tag">{c.youtubeId ? <><Icon name="eye" size={14} />Video</> : <><Icon name="book" size={14} />Documento</>}</li>
          </ul>
          <h3 className="j-title"><Link to={`/biblioteca/${c.id}`}>{c.titulo}</Link></h3>
          <p className="j-desc">{c.cuerpo}</p>
          <p className="j-org"><Icon name="user" size={15} /> Autor: {c.autor}</p>
          <div className="j-actions"><Link className="btn btn-primary btn-sm" to={`/biblioteca/${c.id}`}>Abrir material <Icon name="arrow" size={16} /></Link></div>
        </div></article>
      </div>)}</div>}
    </div>
  </div>;
}

export function RecursoBiblioteca() {
  const { id } = useParams();
  const [estado, setEstado] = useState({ fase: 'loading', c: null, error: '' });
  const ref = useRef(null);
  useEffect(() => {
    const ctl = new AbortController();
    getRecurso(id, { signal: ctl.signal })
      .then((d) => setEstado({ fase: 'done', c: d.contenido, error: '' }))
      .catch((e) => { if (!ctl.signal.aborted) setEstado({ fase: 'error', c: null, error: e.message }); });
    return () => ctl.abort();
  }, [id]);
  useMotion(ref, null, [estado.fase]);
  const c = estado.c;
  return <section className="container inner-page detalle-jornada" ref={ref}>
    <Link className="detalle-volver" to="/biblioteca"><Icon name="arrowLeft" size={17} /> Regresar a la biblioteca</Link>
    {estado.fase === 'loading' && <p className="p-cargando" role="status">Cargando el material…</p>}
    {estado.fase === 'error' && <div role="alert" className="vacio"><Nuu className="vacio-nuu" />
      <div><h1 className="detalle-error-titulo">Material no disponible</h1><p>{estado.error}</p></div></div>}
    {c && <article className="recurso">
      <h1>{c.titulo}</h1>
      <p className="recurso-meta">Autor: <strong>{c.autor}</strong>{c.institucion ? ` · Propuesto por ${nombreInstitucion(c.institucion)}` : ''}</p>
      <VideoYoutube id={c.youtubeId} titulo={c.titulo} />
      <h2>Resumen</h2>
      <p className="recurso-cuerpo">{c.cuerpo}</p>
      <VisorDocumento url={c.fuenteUrl} titulo={c.titulo} />
      <LoTermine id={c.id} />
    </article>}
  </section>;
}

// «Lo terminé» (incremento K): solo para cuentas de voluntariado. Queda en Mis avances.
function LoTermine({ id }) {
  const { user } = useAuth();
  const esVoluntario = Boolean(user?.roles?.includes('voluntario'));
  const [hecho, setHecho] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!esVoluntario) return;
    getMisTerminados().then((r) => setHecho((r.terminados || []).some((t) => String(t.id) === String(id)))).catch(() => setHecho(false));
  }, [esVoluntario, id]);
  if (!esVoluntario || hecho === null) return null;
  async function cambiar() {
    setError('');
    try { await marcarTerminado(id, !hecho); setHecho(!hecho); } catch (e) { setError(e.message); }
  }
  return <div className="lo-termine">
    <button type="button" className={`btn btn-sm ${hecho ? 'btn-outline' : 'btn-primary'}`} onClick={cambiar} aria-pressed={hecho}>
      <Icon name="check" size={15} /> {hecho ? 'Terminado · quitar marca' : 'Lo terminé'}</button>
    {error && <p className="p-msg p-msg--error" role="alert">{error}</p>}
  </div>;
}
