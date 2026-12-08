import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCirculos, getVolunteerProfile } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Icon } from '../components/Icons.jsx';
import Nuu from '../components/Nuu.jsx';
import { Topo } from '../components/Adornos.jsx';
import { useMotion } from '../motion/useMotion.js';
import { nombreInstitucion } from '../utils/jornadaTexto.js';
import { TIPO, COMPROMISO, dia, esCompatible, libresTotal } from '../utils/circulos.js';
import '../circulos.css';

// Círculos de estudio publicados o en curso. La jornada encuentra e invita; el círculo enseña.
export default function Circulos() {
  const { user } = useAuth();
  const esVoluntario = Boolean(user?.roles?.includes('voluntario'));
  const [estado, setEstado] = useState({ fase: 'loading', items: [], error: '' });
  const [lenguasPerfil, setLenguasPerfil] = useState(null);
  const [soloCompatibles, setSoloCompatibles] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getCirculos({ signal: controller.signal })
      .then((d) => setEstado({ fase: 'done', items: d.circulos || [], error: '' }))
      .catch((e) => { if (!controller.signal.aborted) setEstado({ fase: 'error', items: [], error: e.message }); });
    return () => controller.abort();
  }, []);
  // Voluntariado: se leen sus lenguas para marcar las vacantes compatibles (RN-20).
  useEffect(() => {
    if (!esVoluntario) return;
    getVolunteerProfile().then((d) => setLenguasPerfil(d.perfil?.lenguas || [])).catch(() => setLenguasPerfil([]));
  }, [esVoluntario]);

  useMotion(ref, null, [estado.fase]);
  const visibles = estado.items.filter((c) => !soloCompatibles || (lenguasPerfil && esCompatible(c, lenguasPerfil) && libresTotal(c) > 0));

  return <div className="jornadas-page circulos-page" ref={ref}>
    <section className="page-hero">
      <Topo className="page-hero-topo" seed={5} centros={[[0.85, 0.2, 7]]} />
      <div className="container">
        <span className="kicker" data-reveal>Conectar · Círculos de estudio</span>
        <h1 data-split>Círculos de estudio</h1>
        <p className="page-intro" data-reveal>La jornada encuentra e invita; el círculo enseña. Cada círculo lo organiza una institución verificada y se divide en etapas con vacantes para personas asesoras.</p>
        <p className="page-intro circulos-compromiso" data-reveal><Icon name="info" size={17} /> {COMPROMISO}</p>
        {esVoluntario && <label className="casilla circulos-filtro" data-reveal>
          <input type="checkbox" checked={soloCompatibles} onChange={(e) => setSoloCompatibles(e.target.checked)} />
          <span>Mostrar solo vacantes compatibles con las lenguas de mi perfil</span>
        </label>}
      </div>
    </section>
    <div className="container jornadas-cuerpo">
      {estado.fase === 'loading' && <p className="p-cargando" role="status">Consultando círculos de estudio…</p>}
      {estado.fase === 'error' && <div className="notice notice-warning" role="alert">{estado.error}</div>}
      {estado.fase === 'done' && visibles.length === 0 && <div className="vacio">
        <Nuu className="vacio-nuu" />
        <div><h2>{estado.items.length ? 'No hay vacantes compatibles por ahora' : 'Todavía no hay círculos publicados'}</h2>
          <p>{estado.items.length ? 'Revisa las lenguas de tu perfil o consulta todos los círculos.' : 'Cuando una institución publique un círculo, aparecerá aquí.'}</p>
          <Link className="btn btn-outline btn-sm" to="/jornadas">Ver jornadas</Link></div>
      </div>}
      {visibles.length > 0 && <div className="j-grid j-grid--2">{visibles.map((c) => {
        const libres = libresTotal(c);
        const compatible = lenguasPerfil ? esCompatible(c, lenguasPerfil) : null;
        return <div className="j-card-wrap" key={c.id} data-reveal><article className="j-card circulo-card">
          <div className="j-card-body">
            <ul className="j-tags" aria-label="Datos clave">
              <li className="tag"><Icon name="pin" size={14} />{c.municipio}</li>
              <li className="tag tag--soft">{TIPO[c.tipo]}{c.lengua ? ` · ${c.lengua}${c.variante ? ` (${c.variante})` : ''}` : ''}</li>
              <li className="tag"><Icon name="calendar" size={14} />{dia(c.inicio)} – {dia(c.fin)}</li>
            </ul>
            <h3 className="j-title"><Link to={`/circulos/${c.id}`}>{c.titulo}</Link></h3>
            <p className="j-desc">{c.descripcion}</p>
            <p className="j-org"><Icon name="building" size={15} /> Organiza: {nombreInstitucion(c.institucion)}</p>
            <p className="circulo-vacantes"><Icon name="users" size={15} />
              {libres ? `${libres} ${libres === 1 ? 'vacante libre' : 'vacantes libres'} en ${c.etapas.filter((e) => e.abierta && e.libres > 0).length} etapa(s)` : 'Sin vacantes libres por ahora'}
              {c.estado === 'en_curso' && ' · el círculo ya está en curso'}
            </p>
            {compatible === false && <p className="p-nota">Tu perfil no declara la lengua y la variante de este grupo.</p>}
            <div className="j-actions"><Link className="btn btn-primary btn-sm" to={`/circulos/${c.id}`}>Ver etapas y requisitos <Icon name="arrow" size={16} /></Link></div>
          </div>
        </article></div>;
      })}</div>}
    </div>
  </div>;
}
