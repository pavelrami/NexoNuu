import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Brand from './Brand.jsx';
import { Icon } from './Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { panelDe, rolPrincipal } from './panel/navegacion.js';
import { Buscador, MenuCuenta } from './Desplegable.jsx';

// Cuatro secciones públicas. Lo demás (perfil, postulaciones, capacitación) vive dentro de cada panel.
const links = [
  ['/', 'Inicio'],
  ['/jornadas', 'Jornadas'],
  ['/circulos', 'Círculos'],
  ['/biblioteca', 'Materiales'],
];

export default function Header() {
  const [abierto, setAbierto] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => { setAbierto(false); }, [pathname]);

  const enlacesCuenta = user ? [
    { to: panelDe(user), label: 'Mi panel', icon: 'grid' },
    rolPrincipal(user) === 'voluntario' && { to: '/mi-perfil-voluntario', label: 'Mi perfil', icon: 'user' },
  ].filter(Boolean) : [];

  return <header className="site-header">
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    <div className="container nav-wrapper">
      <Brand />
      <nav aria-label="Navegación principal" className="nav-links">
        {links.map(([path, label]) => <NavLink key={path} end={path === '/'} to={path}
          className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>{label}</NavLink>)}
      </nav>
      <div className="header-actions">
        <Buscador placeholder="Jornada, comunidad o municipio"
          onBuscar={(q) => navigate(q ? `/jornadas?buscar=${encodeURIComponent(q)}` : '/jornadas')} />
        {user ? <MenuCuenta enlaces={enlacesCuenta} /> : <>
          <Link to="/iniciar-sesion" className="header-entrar">Iniciar sesión</Link>
          <Link to="/registro" className="header-login">Regístrate</Link>
        </>}
        <button className="mobile-menu icon-btn" aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={abierto} aria-controls="menu-movil" onClick={() => setAbierto((v) => !v)}>
          <Icon name={abierto ? 'close' : 'menu'} size={22} />
        </button>
      </div>
    </div>
    {abierto && <nav id="menu-movil" className="menu-movil" aria-label="Menú">
      {links.map(([path, label]) => <NavLink key={path} end={path === '/'} to={path}
        className={({ isActive }) => (isActive ? 'active' : undefined)}>{label}</NavLink>)}
      {!user && <Link to="/iniciar-sesion">Iniciar sesión</Link>}
    </nav>}
  </header>;
}
