import { useCallback, useEffect, useRef, useState } from 'react';
import { nombreInstitucion } from '../utils/jornadaTexto.js';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { retirarPostulacion, getMisPostulacionesAsesor, retirarPostulacionAsesor, bajaPostulacionAsesor } from '../api.js';
import { TIPO, COMPROMISO, dia } from '../utils/circulos.js';
import { Icon } from '../components/Icons.jsx';
import { entradaPanel } from '../components/panel/PanelLayout.jsx';
import { PanelCabeza, Tarjeta, Filtros, EstadoPostulacion, Chip, Vacio, Mensajes, fechaCorta, hora } from '../components/panel/piezas.jsx';
import { useMotion } from '../motion/useMotion.js';
import { esVigente, SITUACION } from '../utils/postulaciones.js';

// «En revisión» y «Aceptadas» solo cuentan jornadas vigentes; una jornada cancelada o pasada va a «Cerradas».
const GRUPOS = {
  pendiente: (p) => p.estado === 'pendiente' && esVigente(p),
  aceptada: (p) => p.estado === 'aceptada' && esVigente(p),
  cerradas: (p) => ['rechazada', 'retirada'].includes(p.estado) || !esVigente(p),
};

export default function MisPostulaciones() {
  const { postulaciones, recargar } = useOutletContext();
  const [filtro, setFiltro] = useState('todas');
  const [trabajando, setTrabajando] = useState(null);
  const [aviso, setAviso] = useState({ error: '', exito: '' });
  const ref = useRef(null);
  // Incremento G: la página se separa en jornadas y círculos de estudio (?tipo=circulos).
  const [params, setParams] = useSearchParams();
  const tipo = params.get('tipo') === 'circulos' ? 'circulos' : 'jornadas';
  const [asesor, setAsesor] = useState({ cargando: true, error: '', filas: [] });
  const recargarAsesor = useCallback(() => getMisPostulacionesAsesor()
    .then((r) => setAsesor({ cargando: false, error: '', filas: r.postulaciones || [] }))
    .catch((e) => setAsesor({ cargando: false, error: e.message, filas: [] })), []);
  useEffect(() => { recargarAsesor(); }, [recargarAsesor]);
  useMotion(ref, postulaciones.cargando ? null : entradaPanel, [postulaciones.cargando, tipo]);

  async function cambiarAsesor(p, accion) {
    const pregunta = accion === 'retirar' ? '¿Retirar esta solicitud pendiente?' : '¿Darte de baja de esta etapa? La vacante quedará libre para otra persona.';
    if (!window.confirm(pregunta)) return;
    setTrabajando(`a${p.id}`); setAviso({ error: '', exito: '' });
    try {
      const r = await (accion === 'retirar' ? retirarPostulacionAsesor(p.id) : bajaPostulacionAsesor(p.id));
      await recargarAsesor(); setAviso({ error: '', exito: r.message });
    } catch (e) { setAviso({ error: e.message, exito: '' }); }
    finally { setTrabajando(null); }
  }

  async function retirar(id) {
    if (!window.confirm('¿Retirar esta solicitud pendiente? No podrás volver a postularte a la misma jornada.')) return;
    setTrabajando(id); setAviso({ error: '', exito: '' });
    try { await retirarPostulacion(id); await recargar(); setAviso({ error: '', exito: 'Solicitud retirada.' }); }
    catch (e) { setAviso({ error: e.message, exito: '' }); }
    finally { setTrabajando(null); }
  }

  const filas = postulaciones.filas;
  const cuenta = (g) => filas.filter(GRUPOS[g]).length;
  const visibles = filtro === 'todas' ? filas : filas.filter(GRUPOS[filtro]);

  return <div ref={ref}>
    <PanelCabeza kicker="Conectar · Mi participación" titulo="Mis postulaciones"
      acciones={<Link className="btn btn-primary" to="/jornadas"><Icon name="search" size={17} /> Buscar más jornadas</Link>}>
      Consulta tus solicitudes. Solo la persona que representa a una institución verificada puede aceptarlas o rechazarlas, y te avisamos por correo.
    </PanelCabeza>
    <Mensajes error={(tipo === 'jornadas' ? postulaciones.error : asesor.error) || aviso.error} exito={aviso.exito} />
    <div className="tabs-rapidas" role="group" aria-label="Tipo de postulación">
      <button type="button" className={`tab${tipo === 'jornadas' ? ' is-active' : ''}`} aria-pressed={tipo === 'jornadas'} onClick={() => setParams({})}>
        <Icon name="calendar" size={17} /> Jornadas ({filas.length})</button>
      <button type="button" className={`tab${tipo === 'circulos' ? ' is-active' : ''}`} aria-pressed={tipo === 'circulos'} onClick={() => setParams({ tipo: 'circulos' })}>
        <Icon name="book" size={17} /> Círculos de estudio ({asesor.filas.length})</button>
    </div>

    {tipo === 'circulos' ? <Tarjeta titulo="Postulaciones como persona asesora" icono="book" sub={COMPROMISO}>
      {asesor.cargando ? <p className="p-cargando" role="status">Consultando postulaciones…</p>
        : asesor.filas.length === 0 ? <Vacio icono="book" titulo="Aún no te postulas a un círculo"
          accion={<Link className="btn btn-primary btn-sm" to="/circulos">Ver círculos de estudio <Icon name="arrow" size={15} /></Link>}>
          En un círculo te postulas por etapa. La institución comprueba tus requisitos y confirma tu formación antes de que empieces.</Vacio>
        : <div className="p-tabla-marco"><table className="p-tabla">
          <thead><tr><th scope="col">Círculo y etapa</th><th scope="col">Institución</th><th scope="col">Fechas</th><th scope="col">Estado</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>{asesor.filas.map((p) => <tr key={p.id}>
            <td className="p-celda-t"><strong>{p.titulo}</strong><small>Etapa {p.orden}: {p.modulo} · {TIPO[p.tipo]}</small><small>{p.comunidad}, {p.municipio}</small></td>
            <td data-label="Institución">{nombreInstitucion(p.institucion)}</td>
            <td data-label="Fechas" className="p-num">{dia(p.etapaInicio)}<small>al {dia(p.etapaFin)}</small></td>
            <td data-label="Estado"><span className="p-chips"><EstadoPostulacion estado={p.estado} /></span>
              {p.estado === 'aceptada' && <small>Falta que la institución confirme tu formación inicial.</small>}</td>
            <td className="p-celda-accion"><span className="p-acciones" style={{ justifyContent: 'flex-end' }}>
              {['publicado', 'en_curso'].includes(p.estadoCirculo) && <Link className="btn btn-outline btn-sm" to={`/circulos/${p.circuloId}`}>Ver círculo</Link>}
              {p.estado === 'pendiente' && <button type="button" className="btn btn-outline btn-sm btn-peligro" disabled={trabajando !== null} onClick={() => cambiarAsesor(p, 'retirar')}>Retirar</button>}
              {['aceptada', 'activa'].includes(p.estado) && <button type="button" className="btn btn-outline btn-sm btn-peligro" disabled={trabajando !== null} onClick={() => cambiarAsesor(p, 'baja')}>Darme de baja</button>}
            </span></td>
          </tr>)}</tbody>
        </table></div>}
    </Tarjeta>
    : <Tarjeta titulo="Solicitudes" icono="flag"
      accion={<Filtros etiqueta="Filtrar postulaciones" valor={filtro} onCambio={setFiltro} opciones={[
        ['todas', 'Todas', filas.length], ['pendiente', 'En revisión', cuenta('pendiente')],
        ['aceptada', 'Aceptadas', cuenta('aceptada')], ['cerradas', 'Cerradas', cuenta('cerradas')],
      ]} />}>
      {postulaciones.cargando ? <p className="p-cargando" role="status">Consultando solicitudes…</p>
        : filas.length === 0 ? <Vacio icono="flag" titulo="Aún no tienes postulaciones"
          accion={<Link className="btn btn-primary btn-sm" to="/jornadas">Explorar jornadas <Icon name="arrow" size={15} /></Link>}>
          Cuando te postules a una jornada, aquí verás su estado.</Vacio>
        : visibles.length === 0 ? <Vacio icono="search" titulo="Nada en este filtro">Prueba con otro estado.</Vacio>
        : <div className="p-tabla-marco"><table className="p-tabla">
          <thead><tr><th scope="col">Jornada</th><th scope="col">Institución</th><th scope="col">Fecha</th><th scope="col">Estado</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>{visibles.map((p) => <tr key={p.id}>
            <td className="p-celda-t"><strong>{p.titulo}</strong><small>{p.comunidad}, {p.municipio}</small>
              </td>
            <td data-label="Institución">{nombreInstitucion(p.institucion)}</td>
            <td data-label="Fecha" className="p-num">{fechaCorta(p.inicio)}<small>{hora(p.inicio)}</small></td>
            <td data-label="Estado"><span className="p-chips">
              {/* Si la jornada ya no está vigente, «En revisión» o «Aceptada» confunden: se muestra solo qué pasó con la jornada. */}
              {(esVigente(p) || !['pendiente', 'aceptada'].includes(p.estado)) && <EstadoPostulacion estado={p.estado} />}
              {SITUACION[p.situacion] && <Chip tono={SITUACION[p.situacion][1]}>{SITUACION[p.situacion][0]}</Chip>}</span></td>
            <td className="p-celda-accion"><span className="p-acciones" style={{ justifyContent: 'flex-end' }}>
              {esVigente(p) && <Link className="btn btn-outline btn-sm" to={`/jornadas/${p.jornadaId}`}>Ver jornada</Link>}
              {p.estado === 'pendiente' && esVigente(p) && <button type="button" className="btn btn-outline btn-sm btn-peligro" disabled={trabajando !== null} onClick={() => retirar(p.id)}>
                {trabajando === p.id ? 'Retirando…' : 'Retirar'}</button>}
            </span></td>
          </tr>)}</tbody>
        </table></div>}
    </Tarjeta>}
  </div>;
}
