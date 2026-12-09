import { useCallback, useEffect, useRef, useState } from 'react';
import { UbicacionReal } from '../components/mapa/Ubicacion.jsx';
import { Link, useParams } from 'react-router-dom';
import { getCirculo, postularAsesor } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Icon } from '../components/Icons.jsx';
import Nuu from '../components/Nuu.jsx';
import { useMotion } from '../motion/useMotion.js';
import { nombreInstitucion } from '../utils/jornadaTexto.js';
import { TIPO, REQUISITOS, COMPROMISO, dia } from '../utils/circulos.js';
import '../detalle-jornada.css';
import '../circulos.css';
import { useBase } from '../utils/base.js';

// Fecha de hoy en Oaxaca (AAAA-MM-DD) para distinguir una etapa terminada de una que solo cerró sus postulaciones.
const hoyOaxaca = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());

// Detalle público de un círculo: horario, etapas con vacantes, lengua, requisitos, apoyo y tasa municipal.
// Sin datos personales: de cada etapa solo se dice cuántas vacantes quedan.
export default function DetalleCirculo() {
  const base = useBase();
  const { id } = useParams();
  const { user } = useAuth();
  const ref = useRef(null);
  const [state, setState] = useState({ status: 'loading', circulo: null, error: '' });
  const [enviando, setEnviando] = useState(null);
  const [aviso, setAviso] = useState({ etapa: null, texto: '', ok: false });

  const cargar = useCallback((signal) => getCirculo(id, { signal })
    .then((d) => { if (!signal?.aborted) setState({ status: 'done', circulo: d.circulo, error: '' }); })
    .catch((e) => { if (!signal?.aborted) setState({ status: 'error', circulo: null, error: e.message }); }), [id]);
  useEffect(() => { const c = new AbortController(); cargar(c.signal); return () => c.abort(); }, [cargar]);
  useMotion(ref, null, [state.status]);

  async function postular(etapa) {
    if (enviando) return;
    setEnviando(etapa.id); setAviso({ etapa: null, texto: '', ok: false });
    try {
      const r = await postularAsesor(etapa.id);
      setAviso({ etapa: etapa.id, texto: r.message, ok: true });
    } catch (e) { setAviso({ etapa: etapa.id, texto: e.message, ok: false }); }
    finally { setEnviando(null); }
  }

  const c = state.circulo;
  const esVoluntario = Boolean(user?.roles?.includes('voluntario'));
  const pct = (n) => Number(n).toLocaleString('es-MX', { maximumFractionDigits: 2 });
  return <section className="container inner-page detalle-jornada" ref={ref}>
    <Link className="detalle-volver" to={`${base}/circulos`}><Icon name="arrowLeft" size={17} /> Regresar a círculos de estudio</Link>
    {state.status === 'loading' && <p className="p-cargando" role="status">Cargando el círculo…</p>}
    {state.status === 'error' && <div role="alert" className="vacio"><Nuu className="vacio-nuu" />
      <div><h1 className="detalle-error-titulo">Círculo no disponible</h1><p>{state.error}</p>
        <Link className="btn btn-outline btn-sm" to={`${base}/circulos`}>Ver círculos publicados</Link></div></div>}
    {c && <>
      <h1 data-split>{c.titulo}</h1>
      <ul className="j-tags detalle-tags" data-reveal>
        <li className="tag"><Icon name="pin" size={14} />{c.comunidad}, {c.municipio}</li>
        {c.region && <li className="tag tag--soft">{c.region}</li>}
        <li className="tag"><Icon name="building" size={14} />{nombreInstitucion(c.institucion)}</li>
        <li className="tag tag--soft">{TIPO[c.tipo]}</li>
        {c.estado === 'en_curso' && <li className="tag tag--soft">Ya empezó</li>}
      </ul>
      <div className="detalle-grid">
        <article className="detalle-panel" data-reveal>
          <h2>De qué trata</h2>
          <p className="detalle-descripcion">{c.descripcion}</p>
          <h2>Etapas</h2>
          <p className="p-ayuda">{COMPROMISO}</p>
          <ol className="circulo-etapas">{c.etapas.map((e) => <li key={e.id} className={e.abierta ? '' : 'is-cerrada'}>
            <div className="circulo-etapa-cab">
              <strong>Etapa {e.orden}: {e.modulo}</strong>
              <span>{dia(e.inicio)} – {dia(e.fin)}</span>
            </div>
            <p>{!e.abierta ? (String(e.fin).slice(0, 10) < hoyOaxaca() ? 'Esta etapa ya terminó.' : 'Esta etapa ya no recibe postulaciones.') : e.libres > 0 ? `Busca ${e.libres} ${e.libres === 1 ? 'persona asesora' : 'personas asesoras'}.` : 'Ya tiene a sus personas asesoras.'}</p>
            {e.abierta && e.libres > 0 && (
              !user ? <Link className="btn btn-primary btn-sm" to="/iniciar-sesion">Iniciar sesión para postularme</Link>
                : !esVoluntario ? <p className="auth-muted">Para postularte necesitas una cuenta de voluntariado.</p>
                : <button type="button" className="btn btn-primary btn-sm" disabled={enviando !== null || (aviso.ok && aviso.etapa === e.id)} onClick={() => postular(e)}>
                  {enviando === e.id ? 'Enviando…' : aviso.ok && aviso.etapa === e.id ? <><Icon name="check" size={15} /> Postulación enviada</> : `Postularme a la etapa ${e.orden}`}
                </button>)}
            {aviso.etapa === e.id && <p role="status" className={aviso.ok ? 'auth-success' : 'auth-error'}>{aviso.texto}</p>}
          </li>)}</ol>
          <h2>Qué se pide para asesorar</h2>
          <table className="p-tabla circulo-requisitos"><tbody>
            {REQUISITOS[c.tipo].map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{k === 'Lengua' && c.lengua ? `${c.lengua}${c.variante ? `, variante ${c.variante}` : ''}` : v}</td></tr>)}
          </tbody></table>
          <p className="p-ayuda">La institución te entrevista para comprobar estos datos y te da la formación inicial antes de empezar. Requisitos tomados de las reglas del INEA.</p>
          {esVoluntario && <Link className="detalle-mis" to="/mis-postulaciones?tipo=circulos">Ver mis postulaciones a círculos</Link>}
          <UbicacionReal tipo="circulos" id={c.id} />
        </article>
        <aside className="detalle-aside" aria-label="Datos del círculo">
          <div className="detalle-panel" data-reveal>
            <h2>Datos del círculo</h2>
            <dl>
              <dt><Icon name="calendar" size={15} /> Fechas</dt><dd>{dia(c.inicio)} – {dia(c.fin)}{c.con_prorroga ? ' (con prórroga justificada)' : ''}</dd>
              <dt><Icon name="clock" size={15} /> Horario</dt><dd>{c.horario} · {c.horas_semana} h por semana</dd>
              <dt><Icon name="language" size={15} /> Lengua del grupo</dt><dd>{c.tipo === 'bilingue' ? `${c.lengua}${c.variante ? ` (${c.variante})` : ''} y español` : 'Español'}</dd>
              <dt><Icon name="handshake" size={15} /> Apoyo económico</dt><dd>{c.apoyo_ofrecido ? (c.apoyo_detalle || 'Sí. Pregunta los detalles a la institución.') : 'No ofrece.'}</dd>
              {c.tasa_municipio != null && <><dt><Icon name="info" size={15} /> Por qué aquí</dt>
                <dd>En {c.municipio}, {pct(c.tasa_municipio)} de cada 100 personas de 15 años o más no sabían leer ni escribir. <small>Fuente: {c.tasa_fuente || 'INEGI, Censo de Población y Vivienda'}, {c.tasa_anio || 2020}.</small></dd></>}
              <dt><Icon name="building" size={15} /> Institución</dt><dd>{nombreInstitucion(c.institucion)}</dd>
            </dl>
            <p className="detalle-nota">La dirección exacta se comparte solo con las personas aceptadas.</p>
          </div>
        </aside>
      </div>
      <Link className="btn btn-outline" to={`${base}/circulos`}>Explorar otros círculos</Link>
    </>}
  </section>;
}
