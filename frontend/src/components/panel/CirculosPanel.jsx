// Vista «Círculos de estudio» del panel institucional (Incremento G).
// - Lista de círculos con sus etapas, vacantes y cambios de estado (publicar, iniciar, concluir, cancelar).
// - Formulario por pasos: origen, tipo y lengua, fechas y horario, etapas y vacantes, revisión.
// - Solicitudes de cada etapa: aceptar (con requisitos confirmados), confirmar formación, dar de baja, cerrar etapa.
// - Incremento H: evaluar a la persona asesora al concluir (RN-25) y ver el resumen que ella decide compartir (RN-26).
// Los límites se muestran ANTES de enviar; el servidor y la base los vuelven a comprobar.
import { useCallback, useEffect, useState } from 'react';
import { EditarUbicacion, CampoUbicacion, ubicacionParaApi } from '../mapa/Ubicacion.jsx';
import { Link } from 'react-router-dom';
import { getPanelCirculos, createPanelCirculo, editPanelCirculo, estadoPanelCirculo, cerrarPanelEtapa,
  getPanelEtapaPostulaciones, decidirAsesor, confirmarFormacionAsesor, bajaAsesorPanel, evaluarAsesor, getResumenEvaluaciones } from '../../api.js';
import { Icon } from '../Icons.jsx';
import AccionConMotivo from '../AccionConMotivo.jsx';
import { Tarjeta, Vacio, Chip, Avatar, EstadoPostulacion, haceCuanto, plural } from './piezas.jsx';
import { SelectorMunicipio, municipioDe } from './CamposJornada.jsx';
import { LIMITES, TIPO, ESTADO_CIRCULO, COMPROMISO, dia, sumarMeses } from '../../utils/circulos.js';
import '../../circulos.css';
import '../../capacitacion.css';

const PASOS = ['Origen', 'Tipo y lengua', 'Fechas y horario', 'Etapas y vacantes', 'Revisión'];
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
const VACIO = { titulo: '', descripcion: '', jornadaId: '', motivoSinJornada: '', municipioId: '', comunidadId: '', tipo: 'espanol',
  lenguaId: '', varianteId: '', inicio: '', fin: '', motivoProrroga: '', horario: '', horasSemana: 4, apoyoOfrecido: false, apoyoDetalle: '', etapas: [] };
const etapaVacia = (inicio = '') => ({ modulo: '', inicio, fin: '', vacantes: 1 });
const esEspanol = (nombre = '') => nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() === 'espanol';
const masUnDia = (f) => { const d = new Date(`${f}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

function formDe(c, catalogo) {
  return { ...VACIO, ...c, jornadaId: c.jornadaId || '', motivoSinJornada: c.motivoSinJornada || '', municipioId: municipioDe(catalogo, c.comunidadId),
    lenguaId: c.lenguaId || '', varianteId: c.varianteId || '', motivoProrroga: c.motivoProrroga || '', apoyoDetalle: c.apoyoDetalle || '',
    etapas: c.etapas.map((e) => ({ modulo: e.modulo, inicio: e.inicio, fin: e.fin, vacantes: e.vacantes })) };
}

/** Avisos del paso: lo que el servidor rechazaría. Un paso con avisos no deja avanzar. */
function revisarPaso(paso, f) {
  const L = LIMITES[f.tipo], avisos = [];
  if (paso === 0) {
    if (f.titulo.trim().length < 8) avisos.push('El título necesita 8 caracteres o más.');
    if (f.descripcion.trim().length < 30) avisos.push('La descripción necesita 30 caracteres o más.');
    if (!f.comunidadId) avisos.push('Elige el municipio prioritario y la comunidad.');
    if (!f.jornadaId && f.motivoSinJornada.trim().length < 30) avisos.push('Elige la jornada finalizada de origen o explica por qué se abre sin ella (30 caracteres o más).');
  }
  if (paso === 1 && f.tipo === 'bilingue' && (!f.lenguaId || !f.varianteId)) avisos.push('Un círculo bilingüe necesita la lengua y la variante del grupo.');
  if (paso === 2) {
    if (!f.inicio || !f.fin || !(f.fin > f.inicio)) avisos.push('Indica el inicio y un término posterior.');
    else if (f.fin > sumarMeses(f.inicio, L.totalMeses) && !(f.tipo === 'bilingue' && f.motivoProrroga.trim().length >= 30)) {
      avisos.push(f.tipo === 'bilingue' ? 'Pasa de 24 meses: escribe el motivo de la prórroga (30 caracteres o más).' : `Un círculo en español termina a más tardar el ${dia(sumarMeses(f.inicio, L.totalMeses))}.`);
    }
    if (f.horario.trim().length < 5) avisos.push('Escribe los días y el horario.');
    if (!(Number(f.horasSemana) >= 4 && Number(f.horasSemana) <= 40)) avisos.push('Las horas por semana van de 4 a 40.');
  }
  if (paso === 3) {
    f.etapas.forEach((e, i) => {
      const n = i + 1;
      if (e.modulo.trim().length < 3) avisos.push(`Etapa ${n}: escribe el módulo.`);
      if (!e.inicio || !e.fin || !(e.fin > e.inicio)) { avisos.push(`Etapa ${n}: revisa las fechas.`); return; }
      if (e.fin > sumarMeses(e.inicio, L.etapaMeses)) avisos.push(`Etapa ${n}: dura hasta ${L.etapaMeses} meses (termina a más tardar el ${dia(sumarMeses(e.inicio, L.etapaMeses))}).`);
      if (e.inicio < f.inicio || e.fin > f.fin) avisos.push(`Etapa ${n}: debe quedar dentro de las fechas del círculo.`);
      if (i > 0 && f.etapas[i - 1].fin && !(e.inicio > f.etapas[i - 1].fin)) avisos.push(`Etapa ${n}: empieza después de que termine la etapa ${i}.`);
      if (!(Number(e.vacantes) >= 1 && Number(e.vacantes) <= 50)) avisos.push(`Etapa ${n}: las vacantes van de 1 a 50.`);
    });
  }
  return avisos;
}

export default function CirculosPanel({ institucionId, catalogo, onError, onSuccess }) {
  const [datos, setDatos] = useState({ cargando: true, circulos: [], jornadas: [] });
  const [modo, setModo] = useState({ tipo: 'lista' }); // lista | nuevo | editar (con id)
  const [busy, setBusy] = useState(false);
  const [abierta, setAbierta] = useState(null); // etapa con solicitudes visibles

  const cargar = useCallback(async () => {
    if (!institucionId) return;
    try {
      const d = await getPanelCirculos(institucionId);
      setDatos({ cargando: false, circulos: d.circulos || [], jornadas: d.jornadasFinalizadas || [] });
    } catch (e) { onError(e.message); setDatos((x) => ({ ...x, cargando: false })); }
  }, [institucionId, onError]);
  useEffect(() => { cargar(); }, [cargar]);

  async function accion(fn, exito) {
    setBusy(true); onError(''); onSuccess('');
    try { const r = await fn(); onSuccess(exito || r.message); await cargar(); return true; }
    catch (e) { onError(e.message); return false; }
    finally { setBusy(false); }
  }
  const estado = (c, acc, motivo) => accion(() => estadoPanelCirculo(institucionId, c.id, acc, motivo));

  if (modo.tipo !== 'lista') {
    const inicial = modo.tipo === 'editar' ? formDe(datos.circulos.find((c) => c.id === modo.id), catalogo) : VACIO;
    return <FormularioCirculo key={modo.id || 'nuevo'} inicial={inicial} catalogo={catalogo} jornadas={datos.jornadas} busy={busy}
      onCancelar={() => setModo({ tipo: 'lista' })}
      onGuardar={async (payload) => {
        const ok = await accion(() => (modo.tipo === 'editar' ? editPanelCirculo(institucionId, modo.id, payload) : createPanelCirculo(institucionId, payload)));
        if (ok) setModo({ tipo: 'lista' });
      }} />;
  }

  return <>
    <div className="p-barra">
      <p className="p-ayuda circulos-compromiso"><Icon name="info" size={15} /> Cada etapa es un módulo del INEA. Para iniciar el círculo necesitas al menos una persona asesora en la etapa 1. Al cerrar cada etapa, evalúas a quien asesoró.</p>
      <button type="button" className="btn btn-primary" onClick={() => setModo({ tipo: 'nuevo' })}><Icon name="plus" size={17} /> Nuevo círculo</button>
    </div>
    {datos.cargando ? <p className="p-cargando" role="status">Consultando círculos…</p>
      : datos.circulos.length === 0 ? <Vacio icono="book" titulo="Aún no hay círculos de estudio">
        Un círculo nace de una jornada finalizada o de una solicitud justificada. Crea el primero con «Nuevo círculo».</Vacio>
      : <div className="p-jornadas">{datos.circulos.map((c) => {
        const [txt, tono] = ESTADO_CIRCULO[c.estado] || [c.estado, 'neutro'];
        const vivo = ['publicado', 'en_curso'].includes(c.estado);
        return <article key={c.id} className="p-jornada" data-panel-card>
          <div className="p-jornada-cab"><h3>{c.titulo}</h3><span className="p-chips"><Chip tono={tono}>{txt}</Chip><Chip tono="neutro">{TIPO[c.tipo]}</Chip></span></div>
          <p className="p-jornada-meta">
            <span><Icon name="pin" size={15} />{c.comunidad}, {c.municipio}</span>
            <span><Icon name="calendar" size={15} />{dia(c.inicio)} – {dia(c.fin)}</span>
            <span><Icon name="clock" size={15} />{c.horario} · {c.horasSemana} h/sem</span>
            {c.lengua && <span><Icon name="language" size={15} />{c.lengua}{c.variante ? ` (${c.variante})` : ''}</span>}
          </p>
          {c.motivoCancelacion && <p className="p-nota">Cancelado: {c.motivoCancelacion}</p>}
          {c.etapas.length === 0 ? <p className="p-nota">Sin etapas: agrégalas antes de publicar.</p>
            : <div className="p-tabla-marco"><table className="p-tabla">
              <thead><tr><th scope="col">Etapa</th><th scope="col">Personas asesoras</th><th scope="col">Solicitudes nuevas</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
              <tbody>{c.etapas.map((e) => {
                const faltan = Math.max(Number(e.vacantes) - Number(e.ocupadas), 0);
                return <tr key={e.id}>
                <td className="p-celda-t"><strong>Etapa {e.orden}: {e.modulo}</strong><small>{dia(e.inicio)} – {dia(e.fin)}</small>
                  {e.cerradaEn && <small>Terminada: {plural(Number(e.personasConcluyeron), 'persona terminó', 'personas terminaron')} el módulo y {Number(e.personasActivas)} siguen aprendiendo.</small>}</td>
                <td data-label="Personas asesoras" className="p-num">{e.ocupadas} de {e.vacantes}<small>{e.cerradaEn ? 'Etapa cerrada' : faltan ? `Faltan ${faltan}` : 'Completo'}</small></td>
                <td data-label="Solicitudes nuevas" className="p-num">{Number(e.pendientes) || '—'}</td>
                <td className="p-celda-accion">{c.estado !== 'borrador' && <button type="button" className="btn btn-outline btn-sm" aria-expanded={abierta === e.id}
                  onClick={() => setAbierta(abierta === e.id ? null : e.id)}>{abierta === e.id ? 'Ocultar' : 'Ver solicitudes'}<span className="sr-only"> de la etapa {e.orden}</span></button>}</td>
              </tr>;
              })}</tbody>
            </table></div>}
          {c.etapas.filter((e) => e.id === abierta).map((e) => <SolicitudesEtapa key={e.id} etapa={e} circulo={c} institucionId={institucionId}
            busy={busy} accion={accion} />)}
          <div className="p-acciones">
            {c.estado === 'borrador' && <>
              <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setModo({ tipo: 'editar', id: c.id })}><Icon name="edit" size={15} /> Editar</button>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => window.confirm('¿Publicar el círculo? Aparecerá en Círculos de estudio y recibirá postulaciones.') && estado(c, 'publicar')}><Icon name="flag" size={15} /> Publicar</button>
            </>}
            {c.estado === 'publicado' && <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => estado(c, 'iniciar')}>Iniciar círculo</button>}
            {c.estado === 'en_curso' && <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => window.confirm('¿Concluir el círculo?') && estado(c, 'concluir')}>Concluir</button>}
            {vivo && <Link className="btn btn-outline btn-sm" to={`/circulos/${c.id}`}>Ver ficha pública</Link>}
            {c.estado !== 'cancelado' && <EditarUbicacion institucionId={institucionId} tipo="circulos" id={c.id} onError={onError} onSuccess={onSuccess} />}
            {['borrador', 'publicado', 'en_curso'].includes(c.estado) && <AccionConMotivo etiqueta="Cancelar círculo" confirmar="Cancelar círculo" minimo={12} peligro disabled={busy}
              ayuda="Motivo (mínimo 12 caracteres). Las solicitudes pendientes se rechazan y las personas asesoras pasan a baja; les avisamos por correo."
              onConfirm={(m) => estado(c, 'cancelar', m)} />}
          </div>
        </article>;
      })}</div>}
  </>;
}

function SolicitudesEtapa({ etapa, circulo, institucionId, busy, accion, sinCierre = false }) {
  const [d, setD] = useState({ cargando: true, etapa: null, lista: [] });
  const [requisitos, setRequisitos] = useState({});
  const [horas, setHoras] = useState({});
  const [cierre, setCierre] = useState({ personasActivas: '', personasConcluyeron: '' });
  const cargar = useCallback(() => getPanelEtapaPostulaciones(institucionId, etapa.id)
    .then((r) => setD({ cargando: false, etapa: r.etapa, lista: r.postulaciones || [] }))
    .catch(() => setD({ cargando: false, etapa: null, lista: [] })), [institucionId, etapa.id]);
  useEffect(() => { cargar(); }, [cargar]);
  const hacer = async (fn, exito) => { const ok = await accion(fn, exito); await cargar(); return ok; };
  const ref = LIMITES[circulo.tipo];
  const abiertaEtapa = !etapa.cerradaEn && ['publicado', 'en_curso'].includes(circulo.estado);

  return <div className="circulo-solicitudes">
    <h4>Etapa {etapa.orden}: personas que se postularon</h4>
    <p className="p-ayuda">Referencias (no bloquean): formación inicial de {ref.formacionHoras} horas o más; hasta {ref.personasPorAsesor} personas por asesor. El correo aparece cuando aceptas.</p>
    {d.cargando ? <p className="p-cargando" role="status">Cargando solicitudes…</p>
      : d.lista.length === 0 ? <Vacio icono="inbox" titulo="Aún no hay solicitudes para esta etapa" />
      : <ul className="panel-inst-app-list">{d.lista.map((p) => <li key={p.id} className={`postulante postulante--${p.estado}`}>
        <div className="postulante-cabeza"><span className="p-postulante"><Avatar nombre={p.voluntario} size={36} /><strong>{p.voluntario}</strong></span><EstadoPostulacion estado={p.estado} institucion /></div>
        <dl className="postulante-datos">
          {p.comunidad && <><dt>Comunidad</dt><dd>{p.comunidad}</dd></>}
          {p.lenguas?.length > 0 && <><dt>Lenguas</dt><dd>{p.lenguas.map((l) => `${l.lengua}${l.variante ? ` (${l.variante})` : ''} · ${l.nivel}`).join('; ')}</dd></>}
          {p.formacionHoras != null && <><dt>Formación</dt><dd>{p.formacionHoras} horas confirmadas</dd></>}
          {p.correo && <><dt>Contacto</dt><dd><a href={`mailto:${p.correo}`}>{p.correo}</a></dd></>}
        </dl>
        {p.biografia && <p className="postulante-bio">“{p.biografia}”</p>}
        <small>Se postuló {haceCuanto(p.creadaEn)}{p.mayorEdadDeclarada ? ' · declaró tener 18 años o más' : ''}</small>

        {p.estado === 'pendiente' && abiertaEtapa && <>
          <label className="casilla"><input type="checkbox" checked={!!requisitos[p.id]} disabled={busy} onChange={(e) => setRequisitos((o) => ({ ...o, [p.id]: e.target.checked }))} />
            <span>Comprobé la edad (18 años o más), los estudios ({circulo.tipo === 'bilingue' ? 'secundaria' : 'nivel medio superior'}) y la lengua de <strong>{p.voluntario}</strong>. No guardes copias de documentos.</span></label>
          <div className="panel-inst-app-actions">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || !requisitos[p.id]} onClick={() => hacer(() => decidirAsesor(institucionId, p.id, 'aceptada', true))}><Icon name="check" size={15} /> Aceptar</button>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => window.confirm(`¿Rechazar la solicitud de ${p.voluntario}?`) && hacer(() => decidirAsesor(institucionId, p.id, 'rechazada', false))}>Rechazar</button>
          </div>
        </>}
        {p.estado === 'aceptada' && <form className="circulo-formacion" onSubmit={(e) => { e.preventDefault(); hacer(() => confirmarFormacionAsesor(institucionId, p.id, { horas: Number(horas[p.id]) })); }}>
          <label htmlFor={`horas-${p.id}`}>Horas de formación inicial confirmadas</label>
          <input id={`horas-${p.id}`} type="number" min={1} max={500} required value={horas[p.id] ?? ''} onChange={(e) => setHoras((o) => ({ ...o, [p.id]: e.target.value }))} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Confirmar formación</button>
          {p.formacionPrevia != null && <button type="button" className="btn btn-outline btn-sm" disabled={busy}
            onClick={() => hacer(() => confirmarFormacionAsesor(institucionId, p.id, { reutilizar: true }))}>Reutilizar su formación previa ({p.formacionPrevia} h)</button>}
        </form>}
        {p.estado === 'concluida' && (p.evaluacion ? <EvaluacionHecha ev={p.evaluacion} />
          : <FormEvaluacion id={p.id} nombre={p.voluntario} busy={busy} onEnviar={(v) => hacer(() => evaluarAsesor(institucionId, p.id, v))} />)}
        {['pendiente', 'aceptada', 'activa'].includes(p.estado) && <ResumenOtras institucionId={institucionId} postulacionId={p.id} />}
        {['aceptada', 'activa'].includes(p.estado) && <AccionConMotivo etiqueta="Dar de baja" confirmar="Registrar baja" minimo={12} peligro disabled={busy}
          ayuda="Motivo de la baja (mínimo 12 caracteres): se envía por correo y libera la vacante."
          onConfirm={(m) => hacer(() => bajaAsesorPanel(institucionId, p.id, m))} />}
      </li>)}</ul>}

    {!sinCierre && !etapa.cerradaEn && circulo.estado === 'en_curso' && <form className="circulo-cierre" onSubmit={(e) => {
      e.preventDefault();
      if (!window.confirm('¿Cerrar la etapa? Las personas asesoras activas pasarán a «concluida».')) return;
      hacer(() => cerrarPanelEtapa(institucionId, etapa.id, { personasActivas: Number(cierre.personasActivas), personasConcluyeron: Number(cierre.personasConcluyeron) }));
    }}>
      <h4>Cerrar la etapa {etapa.orden}</h4>
      <p className="p-ayuda">Solo se guardan totales, sin nombres de las personas que aprenden.</p>
      <div className="p-form-dos">
        <div><label htmlFor={`activas-${etapa.id}`}>Personas activas</label>
          <input id={`activas-${etapa.id}`} type="number" min={0} max={500} required value={cierre.personasActivas} onChange={(e) => setCierre((o) => ({ ...o, personasActivas: e.target.value }))} /></div>
        <div><label htmlFor={`concluyeron-${etapa.id}`}>Personas que concluyeron</label>
          <input id={`concluyeron-${etapa.id}`} type="number" min={0} max={500} required value={cierre.personasConcluyeron} onChange={(e) => setCierre((o) => ({ ...o, personasConcluyeron: e.target.value }))} /></div>
      </div>
      <button type="submit" className="btn btn-outline btn-sm" disabled={busy}>Cerrar etapa</button>
    </form>}
  </div>;
}

// RN-25: evaluación al concluir la etapa. Tres criterios de 1 a 3, sin comentarios escritos; no se puede editar.
const CRITERIOS = [['asistencia', 'Asistencia'], ['trato', 'Trato'], ['cumplimiento', 'Cumplimiento']];
const ESCALA = [[1, '1 · Necesita mejorar'], [2, '2 · Cumple'], [3, '3 · Destaca']];

function FormEvaluacion({ id, nombre, busy, onEnviar }) {
  const [v, setV] = useState({ asistencia: '', trato: '', cumplimiento: '' });
  return <form className="eval-form" onSubmit={(e) => {
    e.preventDefault();
    if (!window.confirm(`¿Guardar la evaluación de ${nombre}? Después no se puede cambiar.`)) return;
    onEnviar({ asistencia: Number(v.asistencia), trato: Number(v.trato), cumplimiento: Number(v.cumplimiento) });
  }}>
    <p className="p-ayuda" style={{ gridColumn: '1 / -1', margin: 0 }}>Evalúa la participación de <strong>{nombre}</strong>. La persona verá esta evaluación completa.</p>
    {CRITERIOS.map(([k, t]) => <div key={k} className="eval-campo"><label htmlFor={`ev-${k}-${id}`}>{t}</label>
      <select id={`ev-${k}-${id}`} required value={v[k]} onChange={(e) => setV((o) => ({ ...o, [k]: e.target.value }))}>
        <option value="">Elige…</option>{ESCALA.map(([n, txt]) => <option key={n} value={n}>{txt}</option>)}
      </select></div>)}
    <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Guardar evaluación</button>
  </form>;
}

function EvaluacionHecha({ ev }) {
  const txt = (n) => (ESCALA.find(([x]) => x === n) || [n, n])[1];
  return <div className="eval-resumen"><p><strong>Evaluación registrada:</strong> {CRITERIOS.map(([k, t]) => `${t} ${txt(ev[k])}`).join(' · ')}</p></div>;
}

// RN-26: solo si la persona dio su permiso y la solicitud sigue vigente. No dice qué institución evaluó.
function ResumenOtras({ institucionId, postulacionId }) {
  const [r, setR] = useState(null);
  const [cargando, setCargando] = useState(false);
  if (!r) {
    return <button type="button" className="btn btn-outline btn-sm" disabled={cargando} onClick={async () => {
      setCargando(true);
      try { setR(await getResumenEvaluaciones(institucionId, postulacionId)); }
      catch (e) { setR({ error: e.message }); }
      finally { setCargando(false); }
    }}>{cargando ? 'Consultando…' : 'Ver resumen de evaluaciones de otras instituciones'}</button>;
  }
  return <div className="eval-resumen" role="status">
    {r.error ? <p>{r.error}</p>
      : !r.compartido ? <p>La persona no comparte un resumen de sus evaluaciones.</p>
      : r.evaluaciones === 0 ? <p>Comparte su resumen, pero aún no tiene evaluaciones de otras instituciones.</p>
      : <p>{plural(r.evaluaciones, 'evaluación', 'evaluaciones')} de otras instituciones. Promedios (de 1 a 3): asistencia {r.asistencia}, trato {r.trato}, cumplimiento {r.cumplimiento}.</p>}
  </div>;
}

function FormularioCirculo({ inicial, catalogo, jornadas, busy, onCancelar, onGuardar }) {
  const [f, setF] = useState(inicial);
  const [paso, setPaso] = useState(0);
  const [intento, setIntento] = useState(false);
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const L = LIMITES[f.tipo];
  // En la revisión se muestran los avisos de todos los pasos.
  const avisos = paso === PASOS.length - 1 ? [0, 1, 2, 3].flatMap((p) => revisarPaso(p, f)) : revisarPaso(paso, f);
  const lenguas = (catalogo.lenguas || []).filter((l) => !esEspanol(l.nombre));
  const variantes = (catalogo.variantes || []).filter((v) => String(v.lengua_id) === String(f.lenguaId));
  const sinVariantes = (catalogo.variantes || []).length === 0;

  function elegirJornada(id) {
    const j = jornadas.find((x) => String(x.id) === String(id));
    setF((o) => ({ ...o, jornadaId: id, ...(j ? { comunidadId: String(j.comunidadId), municipioId: municipioDe(catalogo, j.comunidadId) } : {}) }));
  }
  function siguiente() { setIntento(true); if (!avisos.length) { setIntento(false); setPaso(paso + 1); } }
  function guardar() {
    if (avisos.length) { setIntento(true); return; }
    const { municipioId: _m, ubicacion, ...resto } = f;
    onGuardar({ ...resto, ...ubicacionParaApi(ubicacion), jornadaId: f.jornadaId || null, motivoSinJornada: f.jornadaId ? null : f.motivoSinJornada,
      lenguaId: f.tipo === 'bilingue' ? f.lenguaId : null, varianteId: f.tipo === 'bilingue' ? f.varianteId : null,
      motivoProrroga: f.tipo === 'bilingue' ? f.motivoProrroga : null, horasSemana: Number(f.horasSemana),
      etapas: f.etapas.map((e) => ({ ...e, vacantes: Number(e.vacantes) })) });
  }
  const cambiarEtapa = (i, k, v) => set('etapas', f.etapas.map((e, n) => (n === i ? { ...e, [k]: v } : e)));
  const nombreLengua = (catalogo.lenguas || []).find((l) => String(l.id) === String(f.lenguaId))?.nombre;
  const nombreVariante = (catalogo.variantes || []).find((v) => String(v.id) === String(f.varianteId))?.nombre;
  const lugar = (catalogo.municipios || []).flatMap((m) => m.comunidades.map((c) => ({ ...c, municipio: m.nombre }))).find((c) => String(c.id) === String(f.comunidadId));

  return <Tarjeta titulo={inicial.id ? 'Editar borrador del círculo' : 'Nuevo círculo de estudio'} icono="book"
    accion={<button type="button" className="btn btn-outline btn-sm" onClick={onCancelar} disabled={busy}>Volver a la lista</button>}>
    <ol className="circulo-pasos" aria-label="Pasos del formulario">{PASOS.map((p, i) => <li key={p} aria-current={i === paso ? 'step' : undefined} className={i < paso ? 'is-hecho' : ''}>
      <span>{i + 1}</span>{p}</li>)}</ol>
    <div className="p-ayuda circulo-limites" role="note"><Icon name="info" size={15} /> Límites: en español, hasta {LIMITES.espanol.totalMeses} meses y etapas de hasta {LIMITES.espanol.etapaMeses};
      bilingüe, hasta {LIMITES.bilingue.totalMeses} meses (más solo con prórroga justificada) y etapas de hasta {LIMITES.bilingue.etapaMeses}.</div>

    <div className="p-form">
      {paso === 0 && <>
        <label htmlFor="c-titulo">Título *</label>
        <input id="c-titulo" maxLength={220} value={f.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder="Círculo de alfabetización en …" />
        <label htmlFor="c-descripcion">Descripción *</label>
        <textarea id="c-descripcion" rows={4} maxLength={2000} value={f.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder="A quién se dirige, cómo se trabajará y qué se espera de las personas asesoras…" />
        <label htmlFor="c-jornada">Jornada finalizada de origen</label>
        <select id="c-jornada" value={f.jornadaId} onChange={(e) => elegirJornada(e.target.value)}>
          <option value="">Sin jornada de origen</option>
          {jornadas.map((j) => <option key={j.id} value={j.id}>{j.titulo}{j.personasInteresadas != null ? ` · ${j.personasInteresadas} personas interesadas` : ''}</option>)}
        </select>
        {!f.jornadaId && <><label htmlFor="c-motivo">¿Por qué se abre sin jornada? * (30 caracteres o más)</label>
          <textarea id="c-motivo" rows={2} maxLength={1000} value={f.motivoSinJornada} onChange={(e) => set('motivoSinJornada', e.target.value)} placeholder="Por ejemplo: la comunidad lo pidió directamente a la institución." /></>}
        <SelectorMunicipio idBase="c" catalogo={catalogo} municipioId={f.municipioId} comunidadId={f.comunidadId}
          onMunicipio={(v) => set('municipioId', v)} onComunidad={(v) => set('comunidadId', v)} />
      </>}

      {paso === 1 && <>
        <fieldset className="circulo-tipo"><legend>¿En qué lengua trabaja el grupo? *</legend>
          <label className="casilla"><input type="radio" name="c-tipo" checked={f.tipo === 'espanol'} onChange={() => set('tipo', 'espanol')} />
            <span><strong>En español.</strong> Hasta {LIMITES.espanol.totalMeses} meses, etapas de hasta {LIMITES.espanol.etapaMeses}.</span></label>
          <label className="casilla"><input type="radio" name="c-tipo" checked={f.tipo === 'bilingue'} onChange={() => set('tipo', 'bilingue')} />
            <span><strong>Bilingüe</strong> (lengua originaria y español). Hasta {LIMITES.bilingue.totalMeses} meses, etapas de hasta {LIMITES.bilingue.etapaMeses}.</span></label>
        </fieldset>
        <p className="p-ayuda">La lengua del grupo, no el municipio, decide el tipo de círculo.</p>
        {f.tipo === 'bilingue' && <>
          {sinVariantes && <p className="p-msg p-msg--error" role="alert"><Icon name="info" size={17} />El catálogo de variantes del INALI todavía no está cargado: no se puede guardar un círculo bilingüe hasta cargarlo.</p>}
          <label htmlFor="c-lengua">Lengua del grupo *</label>
          <select id="c-lengua" value={f.lenguaId} onChange={(e) => setF((o) => ({ ...o, lenguaId: e.target.value, varianteId: '' }))}>
            <option value="">Selecciona la lengua</option>
            {lenguas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
          </select>
          <label htmlFor="c-variante">Variante *</label>
          <select id="c-variante" value={f.varianteId} disabled={!variantes.length} onChange={(e) => set('varianteId', e.target.value)}>
            <option value="">{variantes.length ? 'Selecciona la variante' : 'Sin variantes cargadas para esta lengua'}</option>
            {variantes.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </select>
          <p className="p-ayuda">Solo podrán postularse personas que declaren en su perfil esta lengua y esta variante.</p>
        </>}
      </>}

      {paso === 2 && <>
        <div className="p-form-dos">
          <div><label htmlFor="c-inicio">Inicio *</label><input id="c-inicio" type="date" min={inicial.id ? undefined : hoy()} value={f.inicio} onChange={(e) => set('inicio', e.target.value)} /></div>
          <div><label htmlFor="c-fin">Término *</label><input id="c-fin" type="date" min={f.inicio || undefined} value={f.fin} onChange={(e) => set('fin', e.target.value)} /></div>
        </div>
        {f.inicio && <p className="p-ayuda">Sin prórroga, este círculo termina a más tardar el <strong>{dia(sumarMeses(f.inicio, L.totalMeses))}</strong> ({L.totalMeses} meses).</p>}
        {f.tipo === 'bilingue' && f.inicio && f.fin > sumarMeses(f.inicio, L.totalMeses) && <>
          <label htmlFor="c-prorroga">Motivo de la prórroga * (30 caracteres o más)</label>
          <textarea id="c-prorroga" rows={2} maxLength={1000} value={f.motivoProrroga} onChange={(e) => set('motivoProrroga', e.target.value)} />
        </>}
        <label htmlFor="c-horario">Días y horario *</label>
        <input id="c-horario" maxLength={200} value={f.horario} onChange={(e) => set('horario', e.target.value)} placeholder="Lunes y miércoles de 17:00 a 19:00" />
        <label htmlFor="c-horas">Horas por semana * (4 a 40)</label>
        <input id="c-horas" type="number" min={4} max={40} step={0.5} value={f.horasSemana} onChange={(e) => set('horasSemana', e.target.value)} />
        <label className="casilla"><input type="checkbox" checked={f.apoyoOfrecido} onChange={(e) => set('apoyoOfrecido', e.target.checked)} />
          <span>La institución ofrece apoyo a las personas asesoras (transporte, alimentos, gratificación…).</span></label>
        {f.apoyoOfrecido && <><label htmlFor="c-apoyo">Detalle del apoyo</label>
          <input id="c-apoyo" maxLength={300} value={f.apoyoDetalle} onChange={(e) => set('apoyoDetalle', e.target.value)} /></>}
        {!inicial.id && <CampoUbicacion idBase="c-lugar" valor={f.ubicacion} onCambio={(v) => set('ubicacion', v)} />}
      </>}

      {paso === 3 && <>
        <p className="p-ayuda">Cada etapa dura hasta {L.etapaMeses} meses, va después de la anterior y queda dentro de {f.inicio ? dia(f.inicio) : 'el inicio'} – {f.fin ? dia(f.fin) : 'el término'}.
          Para publicar hace falta al menos una etapa; el borrador puede guardarse sin ellas.</p>
        {f.etapas.map((e, i) => <fieldset className="circulo-etapa-form" key={i}>
          <legend>Etapa {i + 1}</legend>
          <label htmlFor={`e-modulo-${i}`}>Módulo o contenido *</label>
          <input id={`e-modulo-${i}`} maxLength={200} value={e.modulo} onChange={(ev) => cambiarEtapa(i, 'modulo', ev.target.value)} placeholder="Módulo 1: La palabra" />
          <div className="p-form-dos">
            <div><label htmlFor={`e-inicio-${i}`}>Inicio *</label><input id={`e-inicio-${i}`} type="date" value={e.inicio} onChange={(ev) => cambiarEtapa(i, 'inicio', ev.target.value)} /></div>
            <div><label htmlFor={`e-fin-${i}`}>Término *</label><input id={`e-fin-${i}`} type="date" value={e.fin} onChange={(ev) => cambiarEtapa(i, 'fin', ev.target.value)} /></div>
          </div>
          {e.inicio && <p className="p-ayuda">Termina a más tardar el {dia(sumarMeses(e.inicio, L.etapaMeses))}.</p>}
          <label htmlFor={`e-vacantes-${i}`}>Personas asesoras que necesitas * (1 a 50)</label>
          <input id={`e-vacantes-${i}`} type="number" min={1} max={50} value={e.vacantes} onChange={(ev) => cambiarEtapa(i, 'vacantes', ev.target.value)} aria-describedby={`e-vacantes-ayuda-${i}`} />
          <small id={`e-vacantes-ayuda-${i}`} className="p-ayuda">Cálculo sugerido: una persona asesora por cada {L.personasPorAsesor} personas que aprenderán. Es una referencia del INEA, no un límite.</small>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => set('etapas', f.etapas.filter((_, n) => n !== i))}>Quitar<span className="sr-only"> la etapa {i + 1}</span></button>
        </fieldset>)}
        <button type="button" className="btn btn-outline btn-sm" disabled={f.etapas.length >= 12}
          onClick={() => set('etapas', [...f.etapas, etapaVacia(f.etapas.length ? (f.etapas.at(-1).fin ? masUnDia(f.etapas.at(-1).fin) : '') : f.inicio)])}>
          <Icon name="plus" size={15} /> Agregar etapa</button>
      </>}

      {paso === 4 && <dl className="circulo-resumen">
        <dt>Título</dt><dd>{f.titulo}</dd>
        <dt>Origen</dt><dd>{f.jornadaId ? `Jornada: ${jornadas.find((j) => String(j.id) === String(f.jornadaId))?.titulo || f.jornadaId}` : `Sin jornada. Motivo: ${f.motivoSinJornada}`}</dd>
        <dt>Lugar</dt><dd>{lugar ? `${lugar.nombre}, ${lugar.municipio}` : '—'}</dd>
        <dt>Tipo</dt><dd>{TIPO[f.tipo]}{f.tipo === 'bilingue' ? ` · ${nombreLengua || '—'} (${nombreVariante || 'sin variante'})` : ''}</dd>
        <dt>Fechas</dt><dd>{dia(f.inicio)} – {dia(f.fin)}{f.motivoProrroga && f.tipo === 'bilingue' ? ' · con prórroga' : ''}</dd>
        <dt>Horario</dt><dd>{f.horario} · {f.horasSemana} h por semana</dd>
        <dt>Etapas</dt><dd>{f.etapas.length ? <ol>{f.etapas.map((e, i) => <li key={i}>{e.modulo}: {dia(e.inicio)} – {dia(e.fin)} · {plural(Number(e.vacantes), 'vacante', 'vacantes')}</li>)}</ol> : 'Sin etapas (no se podrá publicar todavía).'}</dd>
      </dl>}

      {intento && avisos.length > 0 && <ul className="p-msg p-msg--error circulo-avisos" role="alert">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
      <div className="p-acciones">
        {paso > 0 && <button type="button" className="btn btn-outline" onClick={() => { setIntento(false); setPaso(paso - 1); }} disabled={busy}>Anterior</button>}
        {paso < PASOS.length - 1 ? <button type="button" className="btn btn-primary" onClick={siguiente}>Siguiente</button>
          : <button type="button" className="btn btn-primary" onClick={guardar} disabled={busy}>{busy ? 'Guardando…' : 'Guardar borrador'}</button>}
      </div>
    </div>
  </Tarjeta>;
}

/**
 * Solicitudes de círculos dentro de «Postulaciones» (incremento K). Muestra solo las etapas con
 * solicitudes nuevas y reutiliza el mismo bloque de «Ver solicitudes» (aceptar, rechazar, formación).
 */
export function SolicitudesCirculos({ institucionId, onError, onSuccess }) {
  const [d, setD] = useState({ cargando: true, circulos: [] });
  const [busy, setBusy] = useState(false);
  const cargar = useCallback(() => getPanelCirculos(institucionId)
    .then((r) => setD({ cargando: false, circulos: r.circulos || [] }))
    .catch((e) => { onError(e.message); setD({ cargando: false, circulos: [] }); }), [institucionId, onError]);
  useEffect(() => { if (institucionId) cargar(); }, [institucionId, cargar]);
  async function accion(fn, exito) {
    setBusy(true); onError(''); onSuccess('');
    try { const r = await fn(); onSuccess(exito || r.message); return true; }
    catch (e) { onError(e.message); return false; }
    finally { setBusy(false); }
  }
  if (d.cargando) return <p className="p-cargando" role="status">Consultando círculos…</p>;
  const conSolicitudes = d.circulos.flatMap((c) => c.etapas.filter((e) => Number(e.pendientes) > 0).map((e) => ({ c, e })));
  if (!conSolicitudes.length) return <Vacio icono="inbox" titulo="No hay solicitudes nuevas en tus círculos">
    Cuando alguien se postule como persona asesora, aparecerá aquí.</Vacio>;
  return conSolicitudes.map(({ c, e }) => <Tarjeta key={e.id} titulo={c.titulo} icono="book" sub={`Etapa ${e.orden}: ${e.modulo}`}>
    <SolicitudesEtapa etapa={e} circulo={c} institucionId={institucionId} busy={busy} accion={accion} sinCierre />
  </Tarjeta>);
}
