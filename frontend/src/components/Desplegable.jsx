import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icons.jsx';
import { Avatar } from './panel/piezas.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// Menú que se abre con un botón y se cierra al tocar fuera, con Escape o al cambiar de página.
function useAbierto() {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);
  const { pathname, search } = useLocation();
  useEffect(() => { setAbierto(false); }, [pathname, search]);
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', tecla);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', tecla); };
  }, [abierto]);
  return [abierto, setAbierto, caja];
}

// Avatar con menú de cuenta: nombre, correo, enlaces y "Salir".
export function MenuCuenta({ enlaces = [] }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [abierto, setAbierto, caja] = useAbierto();
  const [saliendo, setSaliendo] = useState(false);
  async function salir() {
    setSaliendo(true);
    try { await logout(); navigate('/'); }
    catch { window.alert('No se pudo cerrar sesión. Intenta de nuevo.'); setSaliendo(false); }
  }
  return <div className="desp" ref={caja}>
    <button type="button" className="desp-btn desp-btn--avatar" aria-expanded={abierto} aria-haspopup="true"
      aria-label="Mi cuenta" onClick={() => setAbierto((v) => !v)}>
      <Avatar nombre={user?.nombre || ''} size={36} />
    </button>
    {abierto && <div className="desp-caja desp-caja--cuenta">
      <div className="desp-yo">
        <Avatar nombre={user?.nombre || ''} size={48} />
        <strong>{user?.nombre}</strong>
        <small>{user?.correo}</small>
      </div>
      {enlaces.map((e) => <Link key={e.to} to={e.to} className="desp-item"><Icon name={e.icon} size={17} />{e.label}</Link>)}
      <button type="button" className="desp-item" onClick={salir} disabled={saliendo}>
        <Icon name="logout" size={17} />{saliendo ? 'Saliendo…' : 'Salir'}
      </button>
    </div>}
  </div>;
}

// Campana: lista de avisos. Los avisos ya vistos se recuerdan en este navegador.
const LLAVE = 'nexo-avisos-vistos';
const leerVistos = () => { try { return new Set(JSON.parse(window.localStorage.getItem(LLAVE) || '[]')); } catch { return new Set(); } };
const guardarVistos = (s) => { try { window.localStorage.setItem(LLAVE, JSON.stringify([...s].slice(-200))); } catch { /* sin almacenamiento */ } };

export function Avisos({ items = [] }) {
  const [abierto, setAbierto, caja] = useAbierto();
  const [vistos, setVistos] = useState(leerVistos);
  const nuevos = items.filter((a) => !vistos.has(a.id)).length;
  function alternar() {
    const abrir = !abierto;
    setAbierto(abrir);
    if (abrir && nuevos) { const s = new Set([...vistos, ...items.map((a) => a.id)]); guardarVistos(s); setVistos(s); }
  }
  return <div className="desp" ref={caja}>
    <button type="button" className="desp-btn" aria-expanded={abierto} aria-haspopup="true"
      aria-label={nuevos ? `Avisos: ${nuevos} nuevos` : 'Avisos'} onClick={alternar}>
      <Icon name="bell" size={20} />{nuevos > 0 && <span className="desp-n">{nuevos > 9 ? '9+' : nuevos}</span>}
    </button>
    {abierto && <div className="desp-caja desp-caja--avisos">
      <p className="desp-titulo">Avisos</p>
      {items.length === 0 ? <p className="desp-vacio"><Icon name="bell" size={22} />No tienes avisos</p>
        : <ul className="desp-lista">{items.map((a) => <li key={a.id}>
          <Link to={a.to} className="desp-aviso">
            <strong>{a.texto}</strong>{a.sub && <small>{a.sub}</small>}
          </Link>
        </li>)}</ul>}
    </div>}
  </div>;
}

// Lupa que se abre en un campo: "¿Qué quieres buscar?".
export function Buscador({ placeholder = 'Buscar jornadas', onBuscar }) {
  const [abierto, setAbierto, caja] = useAbierto();
  const [q, setQ] = useState('');
  const input = useRef(null);
  useEffect(() => { if (abierto) input.current?.focus(); }, [abierto]);
  return <div className="desp" ref={caja}>
    <button type="button" className="desp-btn" aria-expanded={abierto} aria-label="Buscar" onClick={() => setAbierto((v) => !v)}>
      <Icon name={abierto ? 'close' : 'search'} size={20} />
    </button>
    {abierto && <form className="desp-caja desp-caja--buscar" role="search"
      onSubmit={(e) => { e.preventDefault(); onBuscar(q.trim()); setQ(''); setAbierto(false); }}>
      <label htmlFor="buscador-desp">¿Qué quieres buscar?</label>
      <input ref={input} id="buscador-desp" type="search" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
    </form>}
  </div>;
}
