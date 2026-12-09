import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icons.jsx';
import JornadaCard from '../components/JornadaCard.jsx';
import { getJornadasConFiltros } from '../api.js';
import { BRECHA, FUENTES } from '../data/fuentes.js';
import { useAuth } from '../context/AuthContext.jsx';
import { panelDe } from '../components/panel/navegacion.js';

const nf1 = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Inicio: qué es (una frase), cómo empezar (4 pasos), a dónde ir (4 mosaicos) y las próximas jornadas.
const PASOS = [
  { n: 1, t: 'Regístrate', to: '/registro' },
  { n: 2, t: 'Completa tu perfil', to: '/mi-perfil-voluntario' },
  { n: 3, t: 'Capacítate', to: '/mis-avances' },
  { n: 4, t: 'Postúlate', to: '/jornadas' },
];
const MOSAICOS = [
  { t: 'Jornadas', icon: 'calendar', to: '/jornadas' },
  { t: 'Círculos de estudio', icon: 'users', to: '/circulos' },
  { t: 'Materiales', icon: 'book', to: '/biblioteca' },
  { t: 'Sedes en el mapa', icon: 'map', to: '/sedes' },
];

export default function Home() {
  const { user } = useAuth();
  const [proximas, setProximas] = useState({ fase: 'loading', items: [] });

  useEffect(() => {
    const controller = new AbortController();
    getJornadasConFiltros({ signal: controller.signal })
      .then((data) => setProximas({ fase: 'done', items: data.jornadas.slice(0, 3) }))
      .catch(() => { if (!controller.signal.aborted) setProximas({ fase: 'error', items: [] }); });
    return () => controller.abort();
  }, []);

  const f = FUENTES.inegiOax;
  return <div className="inicio">
    <section className="container inicio-portada">
      <h1>Apoya la alfabetización en Oaxaca</h1>
      <p>Las instituciones publican jornadas. Tú te sumas como voluntaria o voluntario.</p>
      <div className="inicio-botones">
        {user ? <Link to={panelDe(user)} className="btn btn-primary btn-lg">Ir a mi panel <Icon name="arrow" size={18} /></Link> : <>
          <Link to="/registro" className="btn btn-primary btn-lg">Quiero ser voluntario</Link>
          <Link to="/registro?tipo=institucion" className="btn btn-outline btn-lg">Soy una institución</Link>
        </>}
      </div>
    </section>

    <nav className="inicio-pasos" aria-label="Cómo participar">
      <ol className="container">
        {PASOS.map((p) => <li key={p.n}><Link to={user || p.n === 1 || p.n === 4 ? p.to : '/registro'}>
          <span className="inicio-paso-n">{p.n}</span>{p.t}</Link></li>)}
      </ol>
    </nav>

    <section className="container inicio-mosaicos" aria-label="Secciones">
      {MOSAICOS.map((m) => <Link key={m.to} to={m.to} className="mosaico"><Icon name={m.icon} size={34} /><span>{m.t}</span></Link>)}
    </section>

    <section className="container inicio-proximas">
      <div className="inicio-fila">
        <h2>Próximas jornadas</h2>
        <Link to="/jornadas" className="p-link">Ver todas <Icon name="arrow" size={16} /></Link>
      </div>
      {proximas.fase === 'loading' && <p role="status">Buscando jornadas…</p>}
      {proximas.fase === 'error' && <p role="alert">No pudimos consultar las jornadas. Intenta en unos minutos.</p>}
      {proximas.fase === 'done' && proximas.items.length === 0 && <p>Todavía no hay jornadas publicadas.</p>}
      {proximas.items.length > 0 && <div className="j-grid">{proximas.items.map((j) => <JornadaCard key={j.id} j={j} />)}</div>}
    </section>

    <p className="container inicio-dato">
      En Oaxaca, {nf1.format(BRECHA.oaxaca2025)} % de las personas de 15 años y más no sabe leer ni escribir.{' '}
      <a className="fuente" href={f.url} target="_blank" rel="noopener noreferrer">{f.nombre}, {f.fecha}</a>
    </p>
  </div>;
}
