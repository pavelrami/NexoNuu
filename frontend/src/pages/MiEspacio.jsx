import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { getVolunteerProfile, getMisCapacitaciones } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import { EstadoPostulacion, Vacio, diaCorto, hora } from '../components/panel/piezas.jsx';
import { esVigente } from '../utils/postulaciones.js';

// Inicio del voluntariado: cuatro pasos con su estado y un botón cada uno, y las próximas jornadas.
export default function MiEspacio() {
  const { postulaciones } = useOutletContext();
  const [perfil, setPerfil] = useState({ cargando: true, completo: false });
  const [cap, setCap] = useState({ cargando: true, vistos: 0, total: 0 });

  useEffect(() => {
    let ok = true;
    getVolunteerProfile()
      .then((r) => {
        const d = r.perfil;
        const completo = Boolean(r.perfilCreado && d?.comunidadId && d?.habilidades?.length && d?.lenguas?.length);
        if (ok) setPerfil({ cargando: false, completo });
      })
      .catch(() => ok && setPerfil({ cargando: false, completo: false }));
    getMisCapacitaciones()
      .then((r) => {
        const lista = r.capacitaciones || [];
        if (ok) setCap({ cargando: false, vistos: lista.reduce((n, c) => n + c.avance.vistos, 0), total: lista.reduce((n, c) => n + c.avance.total, 0) });
      })
      .catch(() => ok && setCap({ cargando: false, vistos: 0, total: 0 }));
    return () => { ok = false; };
  }, []);

  const filas = postulaciones.filas;
  const activas = filas.filter((p) => ['pendiente', 'aceptada'].includes(p.estado) && esVigente(p))
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
  const aceptadas = activas.filter((p) => p.estado === 'aceptada').length;

  const pasos = [
    { t: 'Completa tu perfil', hecho: perfil.completo, nota: perfil.completo ? 'Listo' : 'Comunidad, habilidades y lenguas',
      to: '/mi-perfil-voluntario', boton: perfil.completo ? 'Editar' : 'Completar' },
    { t: 'Capacítate', hecho: cap.total > 0 && cap.vistos >= cap.total, nota: cap.total ? `${cap.vistos} de ${cap.total} pasos vistos` : 'Sin capacitaciones por ahora',
      to: '/mis-avances', boton: cap.vistos ? 'Continuar' : 'Empezar' },
    { t: 'Postúlate a una jornada', hecho: filas.length > 0, nota: filas.length ? `${filas.length} ${filas.length === 1 ? 'postulación' : 'postulaciones'}` : 'Elige una jornada cerca de ti',
      to: '/mi-espacio/jornadas', boton: 'Buscar jornadas' },
    { t: 'Participa', hecho: aceptadas > 0, nota: aceptadas ? `Aceptada en ${aceptadas} ${aceptadas === 1 ? 'jornada' : 'jornadas'}` : 'Cuando la institución te acepte',
      to: '/mis-postulaciones', boton: 'Mis postulaciones' },
  ];

  return <div>
    <h1 className="sr-only">Inicio</h1>
    {postulaciones.error && <p className="p-msg p-msg--error" role="alert"><Icon name="info" size={17} />{postulaciones.error}</p>}

    <ol className="p-pasos" aria-label="Tus pasos">
      {pasos.map((p, i) => <li key={p.t} className={p.hecho ? 'is-hecho' : ''}>
        <span className="p-paso-n" aria-hidden="true">{p.hecho ? <Icon name="check" size={18} /> : i + 1}</span>
        <strong>{p.t}</strong>
        <small>{p.nota}<span className="sr-only">{p.hecho ? ' (hecho)' : ''}</span></small>
        <Link className={`btn btn-sm ${p.hecho ? 'btn-outline' : 'btn-primary'}`} to={p.to}>{p.boton}</Link>
      </li>)}
    </ol>

    <section className="p-card" aria-labelledby="proximas-t">
      <header className="p-card-head"><h2 id="proximas-t">Mis próximas jornadas</h2></header>
      {postulaciones.cargando ? <p className="p-cargando" role="status">Consultando…</p>
        : activas.length === 0 ? <Vacio icono="calendar" titulo="Todavía no tienes jornadas"
          accion={<Link className="btn btn-primary btn-sm" to="/mi-espacio/jornadas">Buscar jornadas</Link>} />
        : <ul className="p-lista p-lista--apilada">{activas.slice(0, 5).map((p) => <li key={p.id}>
          <span className="p-agenda-cuando">{diaCorto(p.inicio)}<small>{hora(p.inicio)}</small></span>
          <span className="p-lista-txt"><strong>{p.titulo}</strong><small>{p.comunidad}, {p.municipio}</small></span>
          <span className="p-lista-acc"><EstadoPostulacion estado={p.estado} />
            <Link className="p-link" to={`/mi-espacio/jornadas/${p.jornadaId}`}>Ver<span className="sr-only">: {p.titulo}</span></Link></span>
        </li>)}</ul>}
    </section>
  </div>;
}
