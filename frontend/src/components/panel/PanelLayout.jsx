import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Isotipo } from '../Brand.jsx';
import { Icon } from '../Icons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { lockScroll } from '../../motion/motion.js';
import { Avisos, Buscador, MenuCuenta } from '../Desplegable.jsx';
import AvisoAceptaciones from './AvisoAceptaciones.jsx';

// Estructura común de los paneles: menú lateral que se desliza (celular) o se contrae (escritorio),
// barra superior con título, lupa, campana de avisos y menú de cuenta, y el contenido.

const LLAVE = 'nexo-panel-contraido';
function leerContraido() { try { return window.localStorage.getItem(LLAVE) === '1'; } catch { return false; } }
function guardarContraido(v) { try { window.localStorage.setItem(LLAVE, v ? '1' : '0'); } catch { /* sin almacenamiento local */ } }
const MQ = '(max-width: 1023px)';
const esCelular = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.(MQ).matches);

const AREA = { voluntario: 'Panel de voluntariado', institucion: 'Área institucional', admin: 'Administración del sistema', revisor: 'Revisión de contenido' };

function Item({ item, contraido }) {
  const { pathname } = useLocation();
  const activo = item.activo ?? (item.end ? pathname === item.to : pathname.startsWith(item.to));
  return <li>
    <Link to={item.to} className={`p-nav-link${activo ? ' is-activo' : ''}`} aria-current={activo ? 'page' : undefined}
      title={contraido ? `${item.label}${item.sub ? ` · ${item.sub}` : ''}${item.badge ? ` · ${item.badgeSr || item.badge}` : ''}` : (item.badgeSr ? `${item.label} · ${item.badgeSr}` : undefined)}>
      <span className="p-nav-icono"><Icon name={item.icon} size={19} /></span>
      <span className="p-nav-txt">{item.label}{item.sub && <small className="p-nav-sub">{item.sub}</small>}</span>
      {item.badge && <span className={`p-nav-badge p-nav-badge--${item.tono || 'suave'}`} aria-hidden={item.badgeSr ? true : undefined}>{item.badge}</span>}
      {item.badge && item.badgeSr && <span className="sr-only">: {item.badgeSr}</span>}
      {item.externo && <Icon name="arrowUpRight" size={14} className="p-nav-ext" />}
    </Link>
  </li>;
}

// avisos: lista [{ id, texto, sub, to }] · cuenta: enlaces extra del menú del avatar.
export default function PanelLayout({ rol, nav = [], identidad, titulo, buscar, avisos, cuenta = [], estado, cifras, children }) {
  const { user } = useAuth();
  const location = useLocation();
  const [contraido, setContraido] = useState(leerContraido);
  const [abierto, setAbierto] = useState(false);
  const [celular, setCelular] = useState(esCelular);
  const sideRef = useRef(null);
  const btnRef = useRef(null);
  // Incremento H: quien también revisa contenido ve un enlace a /revision en su menú.
  const navConRevision = rol !== 'revisor' && user?.roles?.includes('revisor_contenido') && !nav.some((i) => i.to === '/revision')
    ? [...nav, { to: '/revision', label: 'Revisión de contenido', icon: 'eye' }] : nav;

  useEffect(() => {
    const mq = window.matchMedia?.(MQ);
    if (!mq) return undefined;
    const cambio = () => { setCelular(mq.matches); if (!mq.matches) setAbierto(false); };
    mq.addEventListener?.('change', cambio);
    return () => mq.removeEventListener?.('change', cambio);
  }, []);

  // Al elegir una sección, el menú del celular se cierra solo.
  useEffect(() => { setAbierto(false); }, [location.pathname, location.search]);

  useEffect(() => {
    if (!abierto) return undefined;
    lockScroll(true);
    requestAnimationFrame(() => sideRef.current?.querySelector('.p-nav-link')?.focus());
    const onKey = (e) => { if (e.key === 'Escape') { setAbierto(false); btnRef.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); lockScroll(false); };
  }, [abierto]);

  const alternar = () => {
    const nuevo = !contraido;
    guardarContraido(nuevo);
    setContraido(nuevo);
  };

  const roles = user?.roles || [];
  const otros = [
    rol !== 'institucion' && roles.includes('representante') && { to: '/panel-institucional', label: 'Panel institucional', icon: 'building' },
    rol !== 'admin' && roles.includes('administrador') && { to: '/admin', label: 'Administración', icon: 'shield' },
  ].filter(Boolean);
  const rail = contraido && !celular;

  return <div className={`p-app p-app--${rol}${rail ? ' is-contraido' : ''}${abierto ? ' is-abierto' : ''}`}>
    <a className="skip-link" href="#contenido-panel">Saltar al contenido</a>

    <aside id="panel-menu" className="p-side" ref={sideRef} aria-label="Menú del panel" inert={celular && !abierto ? true : undefined}>
      <div className="p-side-cabeza">
        <Link to="/" className="p-side-marca" aria-label="Nexo Ñuu, ir al sitio público">
          <span className="p-side-iso"><Isotipo /></span>
          <span className="p-side-nombre"><strong>Nexo Ñuu</strong><small>{AREA[rol]}</small></span>
        </Link>
        <button type="button" className="p-side-cerrar" aria-label="Cerrar menú"
          onClick={() => { setAbierto(false); btnRef.current?.focus(); }}><Icon name="close" size={20} /></button>
      </div>

      {identidad && <div className="p-side-identidad">{identidad}</div>}

      <nav className="p-side-nav" aria-label="Secciones del panel" data-lenis-prevent>
        <ul>{navConRevision.map((it) => <Item key={`${it.to}-${it.label}`} item={it} contraido={rail} />)}</ul>
        {otros.length > 0 && <>
          <p className="p-side-grupo">Cambiar de panel</p>
          <ul>{otros.map((it) => <Item key={it.to} item={{ ...it, activo: false }} contraido={rail} />)}</ul>
        </>}
      </nav>

      <div className="p-side-pie">
        <button type="button" className="p-nav-link p-side-contraer" onClick={alternar} aria-pressed={contraido}
          title={rail ? 'Expandir menú' : undefined}>
          <span className="p-nav-icono"><Icon name={contraido ? 'expand' : 'collapse'} size={19} /></span>
          <span className="p-nav-txt">{contraido ? 'Expandir menú' : 'Contraer menú'}</span>
        </button>
      </div>
    </aside>

    <div className="p-velo" aria-hidden="true" onClick={() => setAbierto(false)} />

    <div className="p-cuerpo" inert={celular && abierto ? true : undefined}>
      <header className="p-top">
        <button ref={btnRef} type="button" className="p-top-menu" aria-label="Abrir menú" aria-expanded={abierto}
          aria-controls="panel-menu" onClick={() => setAbierto(true)}><Icon name="menu" size={22} /></button>
        <div className="p-top-titulo">{titulo && <p className="p-top-h">{titulo}</p>}</div>
        {cifras?.length > 0 && <dl className="p-top-cifras">{cifras.map((c) => <div key={c.etiqueta}><dt>{c.etiqueta}</dt><dd>{c.valor.toLocaleString('es-MX')}</dd></div>)}</dl>}
        <div className="p-top-acciones">
          {estado}
          {buscar && <Buscador placeholder={buscar.placeholder} onBuscar={buscar.onSubmit} />}
          {avisos && <Avisos items={avisos} />}
          <MenuCuenta enlaces={cuenta} />
        </div>
      </header>
      <main id="contenido-panel" className="p-main" tabIndex={-1}>
        <AvisoAceptaciones />
        {children}
      </main>
    </div>
  </div>;
}

// Pantalla de espera con la marca mientras se comprueba la sesión.
export function PanelEspera({ texto = 'Comprobando sesión…' }) {
  return <div className="p-espera" role="status"><span className="p-espera-iso"><Isotipo /></span><p>{texto}</p></div>;
}

// Entrada de las tarjetas del panel cuando llegan los datos. Sin movimiento si así se pidió.
// Vista sencilla: las tarjetas aparecen sin animación. Se conserva la función para no tocar cada página.
export function entradaPanel() {}
