import { useCallback, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getMisPostulaciones } from '../../api.js';
import { Icon } from '../Icons.jsx';
import PanelLayout from './PanelLayout.jsx';
import { navAdmin, navInstitucion, navVoluntariado, panelDe, rolPrincipal } from './navegacion.js';
import { esVigente } from '../../utils/postulaciones.js';

const SECCIONES = [['/mi-espacio/jornadas', 'Jornadas'], ['/mi-espacio/circulos', 'Círculos de estudio'], ['/mi-espacio/sedes', 'Sedes en el mapa'],
  ['/mis-postulaciones', 'Mis postulaciones'], ['/mi-perfil-voluntario', 'Mi perfil'], ['/mis-avances', 'Mis avances']];
const seccionDe = (ruta) => SECCIONES.find(([r]) => ruta.startsWith(r))?.[1] || 'Inicio';

// Avisos del voluntariado: cada respuesta de una institución a una postulación.
function avisosDe(filas) {
  return filas.filter((p) => ['aceptada', 'rechazada'].includes(p.estado))
    .sort((a, b) => new Date(b.actualizadaEn || 0) - new Date(a.actualizadaEn || 0)).slice(0, 15)
    .map((p) => ({ id: `p${p.id}-${p.estado}`, texto: p.estado === 'aceptada' ? 'Te aceptaron en una jornada' : 'No te aceptaron en una jornada',
      sub: p.titulo, to: `/mi-espacio/jornadas/${p.jornadaId}` }));
}

// Marco de las páginas de cuenta. Mi espacio, Mis postulaciones y Mi perfil son solo de voluntariado.
export default function CuentaShell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const rol = rolPrincipal(user);
  const esVoluntario = rol === 'voluntario';
  const [post, setPost] = useState({ cargando: esVoluntario, error: '', filas: [] });

  const recargar = useCallback(async () => {
    if (!esVoluntario) { setPost({ cargando: false, error: '', filas: [] }); return; }
    setPost((x) => ({ ...x, cargando: true, error: '' }));
    try {
      const r = await getMisPostulaciones();
      setPost({ cargando: false, error: '', filas: r.postulaciones || [] });
    } catch (e) { setPost({ cargando: false, error: e.message, filas: [] }); }
  }, [esVoluntario]);
  useEffect(() => { recargar(); }, [recargar]);

  const pendientes = post.filas.filter((p) => p.estado === 'pendiente' && esVigente(p)).length;
  const comun = { titulo: seccionDe(pathname) };

  if (rol === 'institucion') {
    return <PanelLayout rol="institucion" nav={navInstitucion()} {...comun}
      identidad={<div className="p-ident"><span className="p-ident-logo" aria-hidden="true"><Icon name="building" size={20} /></span>
        <span className="p-ident-txt"><strong>Área institucional</strong><small><i className="p-punto" aria-hidden="true" /> Representación autorizada</small></span></div>}>
      <Outlet context={{ postulaciones: post, recargar }} />
    </PanelLayout>;
  }
  if (rol === 'admin') {
    return <PanelLayout rol="admin" nav={navAdmin()} {...comun}
      identidad={<div className="p-ident"><span className="p-ident-logo p-ident-logo--admin" aria-hidden="true"><Icon name="shield" size={20} /></span>
        <span className="p-ident-txt"><strong>Administración general</strong><small><i className="p-punto" aria-hidden="true" /> Permisos de administración</small></span></div>}>
      <Outlet context={{ postulaciones: post, recargar }} />
    </PanelLayout>;
  }
  return <PanelLayout rol="voluntario" nav={navVoluntariado({ esVoluntario, pendientes })} {...comun}
    cuenta={esVoluntario ? [{ to: '/mi-perfil-voluntario', label: 'Mi perfil', icon: 'user' }] : []}
    buscar={{ placeholder: 'Jornada, comunidad o municipio', onSubmit: (q) => navigate(q ? `/mi-espacio/jornadas?buscar=${encodeURIComponent(q)}` : '/mi-espacio/jornadas') }}
    avisos={esVoluntario ? avisosDe(post.filas) : undefined}>
    <Outlet context={{ postulaciones: post, recargar }} />
  </PanelLayout>;
}

// Mi espacio y sus páginas existen solo para voluntariado: cualquier otro rol va a su propio panel.
export function SoloVoluntariado({ children }) {
  const { user } = useAuth();
  return rolPrincipal(user) === 'voluntario' ? children : <Navigate to={panelDe(user)} replace />;
}

// /panel lleva a cada quien a su panel (lo usa el regreso del acceso con Google).
export function IrAlPanel() {
  const { user } = useAuth();
  return <Navigate to={panelDe(user)} replace />;
}

// El panel institucional es solo para representantes autorizados.
export function SoloRepresentantes({ children }) {
  const { user } = useAuth();
  return user?.roles?.includes('representante') ? children : <Navigate to={panelDe(user)} replace />;
}
