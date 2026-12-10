// Vista «Círculos de estudio» del panel institucional (Incremento G; rehecha en el ajuste del 2026-12-09).
// - Guía de 4 pasos: crear → revisión de la administración → aceptar personas asesoras → en curso.
// - Cada círculo dice qué sigue, muestra su lugar en el mapa y sus etapas con las solicitudes.
// - Formulario por pasos: datos, fechas y lugar (término automático), etapas (se proponen solas) y revisión.
// - Solicitudes de cada etapa: aceptar (confirmando requisitos), confirmar formación, dar de baja, cerrar etapa.
// - Incremento H: evaluar a la persona asesora al concluir (RN-25) y ver el resumen que ella decide compartir (RN-26).
// Los límites se muestran ANTES de enviar; el servidor y la base los vuelven a comprobar.
import { useCallback, useEffect, useState } from 'react';
import { EditarUbicacion, CampoUbicacion, VerLugar, ubicacionParaApi } from '../mapa/Ubicacion.jsx';
import { Link } from 'react-router-dom';
import { getPanelCirculos, createPanelCirculo, editPanelCirculo, estadoPanelCirculo, cerrarPanelEtapa,
  getPanelEtapaPostulaciones, decidirAsesor, confirmarFormacionAsesor, bajaAsesorPanel, evaluarAsesor, getResumenEvaluaciones } from '../../api.js';
import { Icon } from '../Icons.jsx';
import AccionConMotivo from '../AccionConMotivo.jsx';
import { Tarjeta, Vacio, Chip, Avatar, EstadoPostulacion, haceCuanto, plural } from './piezas.jsx';
import { LIMITES, TIPO, ESTADO_CIRCULO, dia, sumarMeses, nombreModulo } from '../../utils/circulos.js';
import '../../circulos.css';
import '../../capacitacion.css';

const PASOS = ['Datos', 'Fechas y lugar', 'Etapas', 'Revisión'];
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
const VACIO = { titulo: '', descripcion: '', tipo: 'espanol', lenguaId: '', varianteId: '', inicio: '', fin: '', motivoProrroga: '',
  horario: '', horasSemana: 4, apoyoOfrecido: false, apoyoDetalle: '', ubicacion: { lat: null, lng: null, ref: '', lugar: '' }, etapas: [] };
const esEspanol = (nombre = '') => nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() === 'espanol';
const masDias = (f, n) => { const d = new Date(`${f}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const menor = (a, b) => (a < b ? a : b);

/** Término máximo sin prórroga: inicio + 10 meses (español) o + 24 (bilingüe). */
const finMaximo = (inicio, tipo) => (inicio ? sumarMeses(inicio, LIMITES[tipo].totalMeses) : '');

/** Etapa que empieza en `inicio` y dura lo más posible sin pasar el límite ni el término del círculo. */
const etapaDesde = (inicio, f) => ({ modulo: '', inicio, fin: inicio && f.fin ? menor(masDias(sumarMeses(inicio, LIMITES[f.tipo].etapaMeses), -1), f.fin) : '', vacantes: 1 });

/** Propone etapas seguidas que cubren todo el círculo (por ejemplo, 10 meses en español: 4 + 4 + 2). */
function proponerEtapas(f) {
  const etapas = [];
  let ini = f.inicio;
  while (ini && f.fin && ini <= f.fin && etapas.length < 12) {
    const e = etapaDesde(ini, f);
    if (!(e.fin > e.inicio)) break;
    etapas.push(e);
    ini = masDias(e.fin, 1);
  }
  return etapas;
}

function formDe(c) {
  return { ...VACIO, ...c, lenguaId: c.lenguaId || '', varianteId: c.varianteId || '', motivoProrroga: c.motivoProrroga || '', apoyoDetalle: c.apoyoDetalle || '',
    ubicacion: { lat: c.ubicacionLat ?? null, lng: c.ubicacionLng ?? null, ref: c.ubicacionRef || '', lugar: c.lugarTexto || c.lugar || '' },
    etapas: c.etapas.map((e) => ({ modulo: e.modulo, inicio: e.inicio, fin: e.fin, vacantes: e.vacantes })) };
}

/** Avisos del paso: lo que el servidor rechazaría. Un paso con avisos no deja avanzar. */
function revisarPaso(paso, f) {
  const L = LIMITES[f.tipo], avisos = [];
  if (paso === 0) {
    if (f.titulo.trim().length < 8) avisos.push('El título necesita 8 caracteres o más.');
    if (f.descripcion.trim().length < 30) avisos.push('La descripción necesita 30 caracteres o más.');
    if (f.tipo === 'bilingue' && (!f.lenguaId || !f.varianteId)) avisos.push('Un círculo bilingüe necesita la lengua y la variante del grupo.');
  }
  if (paso === 1) {
    if (!f.inicio || !f.fin || !(f.fin > f.inicio)) avisos.push('Indica el inicio y un término posterior.');
    else if (f.fin > finMaximo(f.inicio, f.tipo) && !(f.tipo === 'bilingue' && f.motivoProrroga.trim().length >= 30)) {
      avisos.push(f.tipo === 'bilingue' ? 'Pasa de 24 meses: escribe el motivo de la prórroga (30 caracteres o más).' : `Un círculo en español termina a más tardar el ${dia(finMaximo(f.inicio, f.tipo))}.`);
    }
    if (f.horario.trim().length < 5) avisos.push('Escribe los días y el horario.');
    if (!(Number(f.horasSemana) >= 4 && Number(f.horasSemana) <= 40)) avisos.push('Las horas por semana van de 4 a 40.');
    if (f.ubicacion.lat === null) avisos.push('Busca la dirección o toca el mapa para marcar el lugar.');
    if (f.ubicacion.lugar.trim().length < 3) avisos.push('Escribe la localidad y el municipio.');
  }
  if (paso === 2) {
    if (!f.etapas.length) avisos.push('Agrega al menos una etapa.');
    f.etapas.forEach((e, i) => {
      const n = i + 1;
      if (e.modulo.trim().length < 3) avisos.push(`Etapa ${n}: escribe el módulo.`);
      if (!e.inicio || !e.fin || !(e.fin > e.inicio)) { avisos.push(`Etapa ${n}: revisa las fechas.`); return; }
      if (e.fin > sumarMeses(e.inicio, L.etapaMeses)) avisos.push(`Etapa ${n}: dura hasta ${L.etapaMeses} meses (termina a más tardar el ${dia(sumarMeses(e.inicio, L.etapaMeses))}).`);
      if (e.inicio < f.inicio || e.fin > f.fin) avisos.push(`Etapa ${n}: debe quedar dentro de las fechas del círculo.`);
      if (i > 0 && f.etapas[i - 1].fin && !(e.inicio > f.etapas[i - 1].fin)) avisos.push(`Etapa ${n}: empieza después de que termine la etapa ${i}.`);
      if (!(Number(e.vacantes) >= 1 && Number(e.vacantes) <= 50)) avisos.push(`Etapa ${n}: las personas asesoras van de 1 a 50.`);
    });
  }
  return avisos;
}

// Qué falta en cada estado del círculo, en palabras sencillas.
const CAMINO = [['borrador', 'Borrador'], ['en_revision', 'En revisión'], ['publicado', 'Publicado'], ['en_curso', 'En curso'], ['concluido', 'Concluido']];
function siguientePaso(c) {
  const suma = (k) => c.etapas.reduce((t, e) => t + Number(e[k] || 0), 0);
  const pendientes = suma('pendientes'), porConfirmar = suma('porConfirmar');
  const activosEtapa1 = Number(c.etapas.find((e) => e.orden === 1)?.activos || 0);
  if (c.estado === 'borrador') {
    const falta = [!c.etapas.length && 'las etapas', c.ubicacionLat == null && 'el lugar en el mapa', !c.lugar && 'la localidad'].filter(Boolean);
    return falta.length ? `Falta ${falta.join(', ')}. Pulsa «Editar» para completarlo y después envíalo a revisión.`
      : 'Revisa los datos y pulsa «Enviar a revisión». La administración comprobará que el círculo sea correcto antes de publicarlo.';
  }
  if (c.estado === 'en_revision') return 'La administración está revisando tu círculo. Cuando lo apruebe se publicará y las personas voluntarias podrán postularse como asesoras.';
  if (c.estado === 'publicado') {
    if (pendientes) return `Tienes ${plural(pendientes, 'solicitud nueva', 'solicitudes nuevas')}. Pulsa «Revisar solicitudes» en la etapa y acepta o rechaza.`;
    if (porConfirmar) return `Confirma la formación inicial de ${plural(porConfirmar, 'persona aceptada', 'personas aceptadas')} para que pueda comenzar.`;
    if (activosEtapa1 < 1) return 'Espera solicitudes de personas asesoras. Para iniciar necesitas al menos una persona aceptada y con formación confirmada en la etapa 1.';
    return 'Ya tienes personas asesoras listas en la etapa 1: puedes iniciar el círculo.';
  }
  if (c.estado === 'en_curso') {
    if (pendientes) return `Tienes ${plural(pendientes, 'solicitud nueva', 'solicitudes nuevas')} para cubrir vacantes.`;
    if (porConfirmar) return `Confirma la formación inicial de ${plural(porConfirmar, 'persona aceptada', 'personas aceptadas')} para que pueda comenzar.`;
    return 'Cuando termine una etapa, ábrela y registra cuántas personas siguen y cuántas terminaron. Después evalúa a las personas asesoras.';
  }
  if (c.estado === 'concluido') return 'El círculo terminó. Puedes consultar sus etapas y evaluaciones.';
  return null;
}

export default function CirculosPanel({ institucionId, catalogo, onError, onSuccess }) {
  const [datos, setDatos] = useState({ cargando: true, circulos: [] });
  const [modo, setModo] = useState({ tipo: 'lista' }); // lista | nuevo | editar (con id)
  const [busy, setBusy] = useState(false);
  const [abierta, setAbierta] = useState(null); // etapa con solicitudes visibles

  const cargar = useCallback(async () => {
    if (!institucionId) return;
    try {
      const d = await getPanelCirculos(institucionId);
      setDatos({ cargando: false, circulos: d.circulos || [] });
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
    const inicial = modo.tipo === 'editar' ? formDe(datos.circulos.find((c) => c.id === modo.id)) : VACIO;
    return <FormularioCirculo key={modo.id || 'nuevo'} inicial={inicial} catalogo={catalogo} busy={busy}
      onCancelar={() => setModo({ tipo: 'lista' })}
      onGuardar={async (payload, enviar) => {
        const ok = await accion(async () => {
          const r = modo.tipo === 'editar' ? await editPanelCirculo(institucionId, modo.id, payload) : await createPanelCirculo(institucionId, payload);
          return enviar ? estadoPanelCirculo(institucionId, r.circulo.id, 'enviar') : r;
        });
        if (ok) setModo({ tipo: 'lista' });
      }} />;
  }

  return <>
    <section className="circ-guia" aria-labelledby="circ-guia-t">
      <div className="circ-guia-cab">
        <h2 id="circ-guia-t">Cómo funciona un círculo de estudio</h2>
        <button type="button" className="btn btn-primary" onClick={() => setModo({ tipo: 'nuevo' })}><Icon name="plus" size={17} /> Nuevo círculo</button>
      </div>
      <ol className="circ-guia-pasos">
        <li><strong>Créalo</strong><span>Datos, fechas, lugar y etapas. Queda como borrador.</span></li>
        <li><strong>Envíalo a revisión</strong><span>La administración comprueba que sea correcto y lo publica.</span></li>
        <li><strong>Acepta personas asesoras</strong><span>Revisa cada solicitud y confirma su formación inicial.</span></li>
        <li><strong>Inícialo y cierra cada etapa</strong><span>Registra totales y evalúa a quien asesoró.</span></li>
      </ol>
    </section>
    {datos.cargando ? <p className="p-cargando" role="status">Consultando círculos…</p>
      : datos.circulos.length === 0 ? <Vacio icono="book" titulo="Aún no hay círculos de estudio">Crea el primero con «Nuevo círculo».</Vacio>
      : <div className="p-jornadas">{datos.circulos.map((c) => {
        const [txt, tono] = ESTADO_CIRCULO[c.estado] || [c.estado, 'neutro'];
        const vivo = ['publicado', 'en_curso'].includes(c.estado);
        const recibe = ['publicado', 'en_curso', 'concluido'].includes(c.estado);
        const paso = siguientePaso(c);
        const iActual = CAMINO.findIndex(([k]) => k === c.estado);
        const listoParaIniciar = Number(c.etapas.find((e) => e.orden === 1)?.activos || 0) > 0;
        return <article key={c.id} className="p-jornada circ-card" data-panel-card>
          <div className="p-jornada-cab"><h3>{c.titulo}</h3><span className="p-chips"><Chip tono={tono}>{txt}</Chip><Chip tono="neutro">{TIPO[c.tipo]}</Chip></span></div>
          <p className="p-jornada-meta">
            <span><Icon name="pin" size={15} />{c.lugar || 'Sin lugar todavía'}</span>
            <span><Icon name="calendar" size={15} />{dia(c.inicio)} – {dia(c.fin)}</span>
            <span><Icon name="clock" size={15} />{c.horario} · {c.horasSemana} h/sem</span>
            {c.lengua && <span><Icon name="language" size={15} />{c.lengua}{c.variante ? ` (${c.variante})` : ''}</span>}
          </p>
          {c.estado !== 'cancelado' && <ol className="circ-camino" aria-label="Avance del círculo">{CAMINO.map(([k, t], i) =>
            <li key={k} className={i < iActual ? 'is-hecho' : ''} aria-current={i === iActual ? 'step' : undefined}>{t}</li>)}</ol>}
          {c.motivoCancelacion && <p className="p-nota">Cancelado: {c.motivoCancelacion}</p>}
          {c.estado === 'borrador' && c.observacionRevision && <p className="p-msg p-msg--error circ-observacion" role="note">
            <Icon name="info" size={16} /><span><strong>La administración pidió cambios:</strong> {c.observacionRevision}</span></p>}
          {paso && <div className="circ-sigue"><strong>Qué sigue</strong><p>{paso}</p>
            <div className="p-acciones">
              {c.estado === 'borrador' && <>
                <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setModo({ tipo: 'editar', id: c.id })}><Icon name="edit" size={15} /> Editar</button>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => estado(c, 'enviar')}><Icon name="flag" size={15} /> Enviar a revisión</button>
              </>}
              {c.estado === 'publicado' && <button type="button" className="btn btn-primary btn-sm" disabled={busy || !listoParaIniciar}
                title={listoParaIniciar ? undefined : 'Necesitas una persona asesora activa en la etapa 1'} onClick={() => window.confirm('¿Iniciar el círculo?') && estado(c, 'iniciar')}>Iniciar círculo</button>}
              {c.estado === 'en_curso' && <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => window.confirm('¿Concluir el círculo?') && estado(c, 'concluir')}>Concluir círculo</button>}
            </div>
          </div>}

          {c.etapas.length > 0 && <ul className="circ-etapas" aria-label="Etapas">{c.etapas.map((e) => {
            const nuevas = Number(e.pendientes), porConfirmar = Number(e.porConfirmar);
            const urge = nuevas + porConfirmar > 0;
            return <li key={e.id} className={e.cerradaEn ? 'is-cerrada' : ''}>
              <div className="circ-etapa-fila">
                <div className="circ-etapa-t"><strong>Etapa {e.orden} · {nombreModulo(e.modulo)}</strong>
                  <small>{dia(e.inicio)} – {dia(e.fin)}{e.cerradaEn ? ' · cerrada' : ''}</small></div>
                <div className="circ-etapa-n"><span>Personas asesoras: <strong>{e.ocupadas} de {e.vacantes}</strong></span>
                  {Number(e.activos) > 0 && <small>{plural(Number(e.activos), 'activa', 'activas')}</small>}
                  {nuevas > 0 && <Chip tono="alerta">{plural(nuevas, 'solicitud nueva', 'solicitudes nuevas')}</Chip>}
                  {porConfirmar > 0 && <Chip tono="aviso">{plural(porConfirmar, 'formación por confirmar', 'formaciones por confirmar')}</Chip>}
                </div>
                {recibe && <button type="button" className={`btn btn-sm ${urge ? 'btn-primary' : 'btn-outline'}`} aria-expanded={abierta === e.id}
                  onClick={() => setAbierta(abierta === e.id ? null : e.id)}>{abierta === e.id ? 'Ocultar' : urge ? 'Revisar solicitudes' : 'Ver personas asesoras'}<span className="sr-only"> de la etapa {e.orden}</span></button>}
              </div>
              {e.cerradaEn && <small>{plural(Number(e.personasConcluyeron), 'persona terminó', 'personas terminaron')} el módulo y {Number(e.personasActivas)} siguen aprendiendo.</small>}
              {abierta === e.id && <SolicitudesEtapa etapa={e} circulo={c} institucionId={institucionId} busy={busy} accion={accion} />}
            </li>;
          })}</ul>}

          {c.ubicacionLat != null && <VerLugar lat={c.ubicacionLat} lng={c.ubicacionLng} referencia={c.ubicacionRef} />}
          <div className="p-acciones">
            {vivo && <Link className="btn btn-outline btn-sm" to={`/circulos/${c.id}`}>Ver ficha pública</Link>}
            {['publicado', 'en_curso', 'en_revision'].includes(c.estado) && <EditarUbicacion institucionId={institucionId} tipo="circulos" id={c.id} etiqueta="Cambiar lugar"
              onError={onError} onSuccess={(m) => { onSuccess(m); if (m) cargar(); }} />}
            {['borrador', 'en_revision', 'publicado', 'en_curso'].includes(c.estado) && <AccionConMotivo etiqueta="Cancelar círculo" confirmar="Cancelar círculo" minimo={12} peligro disabled={busy}
              ayuda="Motivo (mínimo 12 caracteres). Las solicitudes pendientes se rechazan y las personas asesoras pasan a baja; les avisamos por correo."
              onConfirm={(m) => estado(c, 'cancelar', m)} />}
          </div>
        </article>;
      })}</div>}
  </>;
}

function SolicitudesEtapa({ etapa, circulo, institucionId, busy, accion, sinCierre = false }) {
  const [d, setD] = useState({ cargando: true, etapa: null, lista: [] });
  const [confirmando, setConfirmando] = useState(null); // persona a la que se está por aceptar
  const [horas, setHoras] = useState({});
  const [cierre, setCierre] = useState({ personasActivas: '', personasConcluyeron: '' });
  const cargar = useCallback(() => getPanelEtapaPostulaciones(institucionId, etapa.id)
    .then((r) => setD({ cargando: false, etapa: r.etapa, lista: r.postulaciones || [] }))
    .catch(() => setD({ cargando: false, etapa: null, lista: [] })), [institucionId, etapa.id]);
  useEffect(() => { cargar(); }, [cargar]);
  const hacer = async (fn, exito) => { const ok = await accion(fn, exito); await cargar(); return ok; };
  const ref = LIMITES[circulo.tipo];
  const abiertaEtapa = !etapa.cerradaEn && ['publicado', 'en_curso'].includes(circulo.estado);
  const estudios = circulo.tipo === 'bilingue' ? 'secundaria' : 'nivel medio superior';

  return <div className="circulo-solicitudes">
    <h4>Personas que se postularon a la etapa {etapa.orden}</h4>
    <p className="p-ayuda">Dos pasos por persona: <strong>1.</strong> acepta su solicitud; <strong>2.</strong> confirma las horas de su formación inicial (referencia: {ref.formacionHoras} h o más). Su correo aparece al aceptarla.</p>
    {d.cargando ? <p className="p-cargando" role="status">Cargando solicitudes…</p>
      : d.lista.length === 0 ? <Vacio icono="inbox" titulo="Aún no hay solicitudes para esta etapa">Cuando alguien se postule, aparecerá aquí.</Vacio>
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

        {p.estado === 'pendiente' && abiertaEtapa && (confirmando === p.id
          ? <div className="circ-confirmar" role="group" aria-label={`Confirmar requisitos de ${p.voluntario}`}>
            <p><strong>Antes de aceptar, confirma que comprobaste:</strong></p>
            <p className="circ-confirmar-lista">✓ 18 años o más · ✓ Estudios: {estudios} · ✓ La lengua{circulo.tipo === 'bilingue' ? ' y la variante del grupo' : ''}</p>
            <p className="p-ayuda">No guardes copias de documentos.</p>
            <div className="panel-inst-app-actions">
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={async () => { await hacer(() => decidirAsesor(institucionId, p.id, 'aceptada', true)); setConfirmando(null); }}>
                <Icon name="check" size={15} /> Sí, cumple: aceptar</button>
              <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setConfirmando(null)}>Volver</button>
            </div>
          </div>
          : <div className="panel-inst-app-actions">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => setConfirmando(p.id)}><Icon name="check" size={15} /> Aceptar</button>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => window.confirm(`¿Rechazar la solicitud de ${p.voluntario}?`) && hacer(() => decidirAsesor(institucionId, p.id, 'rechazada', false))}>Rechazar</button>
          </div>)}
        {p.estado === 'aceptada' && <form className="circulo-formacion" onSubmit={(e) => { e.preventDefault(); hacer(() => confirmarFormacionAsesor(institucionId, p.id, { horas: Number(horas[p.id]) })); }}>
          <label htmlFor={`horas-${p.id}`}>Paso 2: horas de formación inicial que tomó</label>
          <input id={`horas-${p.id}`} type="number" min={1} max={500} required value={horas[p.id] ?? ''} onChange={(e) => setHoras((o) => ({ ...o, [p.id]: e.target.value }))} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Confirmar formación</button>
          {p.formacionPrevia != null && <button type="button" className="btn btn-outline btn-sm" disabled={busy}
            onClick={() => hacer(() => confirmarFormacionAsesor(institucionId, p.id, { reutilizar: true }))}>Usar su formación anterior ({p.formacionPrevia} h)</button>}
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
      <h4>Cerrar la etapa {etapa.orden} (cuando termine)</h4>
      <p className="p-ayuda">Solo se guardan totales, sin nombres de las personas que aprenden.</p>
      <div className="p-form-dos">
        <div><label htmlFor={`activas-${etapa.id}`}>Personas que siguen aprendiendo</label>
          <input id={`activas-${etapa.id}`} type="number" min={0} max={500} required value={cierre.personasActivas} onChange={(e) => setCierre((o) => ({ ...o, personasActivas: e.target.value }))} /></div>
        <div><label htmlFor={`concluyeron-${etapa.id}`}>Personas que terminaron el módulo</label>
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

function FormularioCirculo({ inicial, catalogo, busy, onCancelar, onGuardar }) {
  const [f, setF] = useState(inicial);
  const [paso, setPaso] = useState(0);
  const [intento, setIntento] = useState(false);
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const L = LIMITES[f.tipo];
  // En la revisión se muestran los avisos de todos los pasos.
  const avisos = paso === PASOS.length - 1 ? [0, 1, 2].flatMap((p) => revisarPaso(p, f)) : revisarPaso(paso, f);
  const lenguas = (catalogo.lenguas || []).filter((l) => !esEspanol(l.nombre));
  const variantes = (catalogo.variantes || []).filter((v) => String(v.lengua_id) === String(f.lenguaId));
  const sinVariantes = (catalogo.variantes || []).length === 0;

  // El término se calcula solo con el máximo de meses del tipo (10 en español, 24 en bilingüe); se puede acortar.
  // Si cambian el inicio o el tipo, las etapas propuestas ya no sirven y se vuelven a proponer.
  function cambiarInicioOTipo(cambios) {
    setF((o) => {
      const n = { ...o, ...cambios };
      return { ...n, fin: finMaximo(n.inicio, n.tipo), etapas: o.etapas.some((e) => e.modulo.trim()) ? o.etapas : [] };
    });
  }
  function siguiente() {
    setIntento(true);
    if (avisos.length) return;
    setIntento(false);
    // Al llegar a «Etapas» sin ninguna, se proponen etapas seguidas que cubren todo el círculo.
    if (paso + 1 === 2 && !f.etapas.length) set('etapas', proponerEtapas(f));
    setPaso(paso + 1);
  }
  function guardar(enviar) {
    if (avisos.length) { setIntento(true); return; }
    const { ubicacion, ...resto } = f;
    onGuardar({ ...resto, ...ubicacionParaApi(ubicacion), lugar: ubicacion.lugar,
      lenguaId: f.tipo === 'bilingue' ? f.lenguaId : null, varianteId: f.tipo === 'bilingue' ? f.varianteId : null,
      motivoProrroga: f.tipo === 'bilingue' ? f.motivoProrroga : null, horasSemana: Number(f.horasSemana),
      etapas: f.etapas.map((e) => ({ modulo: e.modulo, inicio: e.inicio, fin: e.fin, vacantes: Number(e.vacantes) })) }, enviar);
  }
  const cambiarEtapa = (i, k, v) => set('etapas', f.etapas.map((e, n) => {
    if (n !== i) return e;
    // Al cambiar el inicio de una etapa, su término se ajusta al máximo permitido.
    return k === 'inicio' ? { ...etapaDesde(v, f), modulo: e.modulo, vacantes: e.vacantes } : { ...e, [k]: v };
  }));
  const ultimaFin = f.etapas.at(-1)?.fin;
  const puedeAgregar = f.etapas.length < 12 && (!f.etapas.length || (ultimaFin && ultimaFin < f.fin));
  const nombreLengua = (catalogo.lenguas || []).find((l) => String(l.id) === String(f.lenguaId))?.nombre;
  const nombreVariante = (catalogo.variantes || []).find((v) => String(v.id) === String(f.varianteId))?.nombre;

  return <Tarjeta titulo={inicial.id ? 'Editar borrador del círculo' : 'Nuevo círculo de estudio'} icono="book"
    accion={<button type="button" className="btn btn-outline btn-sm" onClick={onCancelar} disabled={busy}>Volver a la lista</button>}>
    <ol className="circulo-pasos" aria-label="Pasos del formulario">{PASOS.map((p, i) => <li key={p} aria-current={i === paso ? 'step' : undefined} className={i < paso ? 'is-hecho' : ''}>
      <span>{i + 1}</span>{p}</li>)}</ol>

    <div className="p-form">
      {paso === 0 && <>
        <label htmlFor="c-titulo">Título *</label>
        <input id="c-titulo" maxLength={220} value={f.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder="Círculo de alfabetización en …" />
        <label htmlFor="c-descripcion">Descripción *</label>
        <textarea id="c-descripcion" rows={4} maxLength={2000} value={f.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder="A quién se dirige, cómo se trabajará y qué se espera de las personas asesoras…" />
        <fieldset className="circulo-tipo"><legend>¿En qué lengua trabaja el grupo? *</legend>
          <label className="casilla"><input type="radio" name="c-tipo" checked={f.tipo === 'espanol'} onChange={() => cambiarInicioOTipo({ tipo: 'espanol' })} />
            <span><strong>En español.</strong> Dura hasta {LIMITES.espanol.totalMeses} meses, en etapas de hasta {LIMITES.espanol.etapaMeses}.</span></label>
          <label className="casilla"><input type="radio" name="c-tipo" checked={f.tipo === 'bilingue'} onChange={() => cambiarInicioOTipo({ tipo: 'bilingue' })} />
            <span><strong>Bilingüe</strong> (lengua originaria y español). Dura hasta {LIMITES.bilingue.totalMeses} meses, en etapas de hasta {LIMITES.bilingue.etapaMeses}.</span></label>
        </fieldset>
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

      {paso === 1 && <>
        <div className="p-form-dos">
          <div><label htmlFor="c-inicio">Inicio *</label><input id="c-inicio" type="date" min={inicial.id ? undefined : hoy()} value={f.inicio} onChange={(e) => cambiarInicioOTipo({ inicio: e.target.value })} /></div>
          <div><label htmlFor="c-fin">Término *</label><input id="c-fin" type="date" min={f.inicio || undefined} max={f.tipo === 'espanol' ? finMaximo(f.inicio, f.tipo) || undefined : undefined}
            value={f.fin} disabled={!f.inicio} onChange={(e) => set('fin', e.target.value)} /></div>
        </div>
        <p className="p-ayuda">{f.inicio
          ? <>El término se llenó solo: {L.totalMeses} meses, lo más que puede durar un círculo {f.tipo === 'bilingue' ? 'bilingüe' : 'en español'}. Puedes acortarlo.</>
          : 'Elige el inicio: el término se calcula solo.'}</p>
        {f.tipo === 'bilingue' && f.inicio && f.fin > finMaximo(f.inicio, f.tipo) && <>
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
        <CampoUbicacion idBase="c-lugar" valor={f.ubicacion} onCambio={(v) => set('ubicacion', v)} conLugar requerido />
      </>}

      {paso === 2 && <>
        <p className="p-ayuda">Cada etapa es un módulo del INEA y dura hasta {L.etapaMeses} meses. Te proponemos etapas seguidas de {dia(f.inicio)} a {dia(f.fin)}:
          escribe el módulo de cada una y cuántas personas asesoras necesitas. Las fechas se pueden cambiar.</p>
        {f.etapas.map((e, i) => <fieldset className="circulo-etapa-form" key={i}>
          <legend>Etapa {i + 1}</legend>
          <label htmlFor={`e-modulo-${i}`}>Módulo o contenido *</label>
          <input id={`e-modulo-${i}`} maxLength={200} value={e.modulo} onChange={(ev) => cambiarEtapa(i, 'modulo', ev.target.value)} placeholder="Por ejemplo: La palabra" />
          <div className="p-form-dos">
            <div><label htmlFor={`e-inicio-${i}`}>Inicio *</label><input id={`e-inicio-${i}`} type="date" min={f.inicio} max={f.fin} value={e.inicio} onChange={(ev) => cambiarEtapa(i, 'inicio', ev.target.value)} /></div>
            <div><label htmlFor={`e-fin-${i}`}>Término *</label><input id={`e-fin-${i}`} type="date" min={e.inicio || f.inicio} max={e.inicio ? menor(sumarMeses(e.inicio, L.etapaMeses), f.fin) : f.fin} value={e.fin} onChange={(ev) => cambiarEtapa(i, 'fin', ev.target.value)} /></div>
          </div>
          <label htmlFor={`e-vacantes-${i}`}>Personas asesoras que necesitas * (1 a 50)</label>
          <input id={`e-vacantes-${i}`} type="number" min={1} max={50} value={e.vacantes} onChange={(ev) => cambiarEtapa(i, 'vacantes', ev.target.value)} aria-describedby={`e-vacantes-ayuda-${i}`} />
          <small id={`e-vacantes-ayuda-${i}`} className="p-ayuda">Sugerencia del INEA: una persona asesora por cada {L.personasPorAsesor} personas que aprenderán. No es un límite.</small>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => set('etapas', f.etapas.filter((_, n) => n !== i))}>Quitar<span className="sr-only"> la etapa {i + 1}</span></button>
        </fieldset>)}
        <div className="p-acciones">
          <button type="button" className="btn btn-outline btn-sm" disabled={!puedeAgregar}
            onClick={() => set('etapas', [...f.etapas, etapaDesde(f.etapas.length ? masDias(ultimaFin, 1) : f.inicio, f)])}><Icon name="plus" size={15} /> Agregar etapa</button>
          {f.etapas.length > 0 && <button type="button" className="btn btn-outline btn-sm" onClick={() => window.confirm('¿Volver a proponer las etapas? Se borra lo que escribiste en ellas.') && set('etapas', proponerEtapas(f))}>Volver a proponer etapas</button>}
        </div>
      </>}

      {paso === 3 && <dl className="circulo-resumen">
        <dt>Título</dt><dd>{f.titulo}</dd>
        <dt>Tipo</dt><dd>{TIPO[f.tipo]}{f.tipo === 'bilingue' ? ` · ${nombreLengua || '—'} (${nombreVariante || 'sin variante'})` : ''}</dd>
        <dt>Fechas</dt><dd>{dia(f.inicio)} – {dia(f.fin)}{f.motivoProrroga && f.tipo === 'bilingue' ? ' · con prórroga' : ''}</dd>
        <dt>Horario</dt><dd>{f.horario} · {f.horasSemana} h por semana</dd>
        <dt>Lugar</dt><dd>{f.ubicacion.lugar || '—'}{f.ubicacion.ref ? ` · ${f.ubicacion.ref}` : ''}
          <VerLugar lat={f.ubicacion.lat} lng={f.ubicacion.lng} alto={180} /></dd>
        <dt>Etapas</dt><dd>{f.etapas.length ? <ol>{f.etapas.map((e, i) => <li key={i}>{e.modulo || 'Sin módulo'}: {dia(e.inicio)} – {dia(e.fin)} · {plural(Number(e.vacantes), 'persona asesora', 'personas asesoras')}</li>)}</ol> : '—'}</dd>
      </dl>}
      {paso === 3 && <p className="p-ayuda">«Enviar a revisión» manda el círculo a la administración, que lo publica o te pide cambios. Mientras tanto no se puede editar.</p>}

      {intento && avisos.length > 0 && <ul className="p-msg p-msg--error circulo-avisos" role="alert">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
      <div className="p-acciones">
        {paso > 0 && <button type="button" className="btn btn-outline" onClick={() => { setIntento(false); setPaso(paso - 1); }} disabled={busy}>Anterior</button>}
        {paso < PASOS.length - 1 ? <button type="button" className="btn btn-primary" onClick={siguiente}>Siguiente</button>
          : <>
            <button type="button" className="btn btn-outline" onClick={() => guardar(false)} disabled={busy}>Guardar borrador</button>
            <button type="button" className="btn btn-primary" onClick={() => guardar(true)} disabled={busy}>{busy ? 'Guardando…' : 'Guardar y enviar a revisión'}</button>
          </>}
      </div>
    </div>
  </Tarjeta>;
}

/**
 * Solicitudes de círculos dentro de «Postulaciones». Muestra las etapas con solicitudes nuevas o con
 * personas aceptadas que esperan la confirmación de su formación, con el mismo bloque de aceptar.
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
  const porAtender = d.circulos.flatMap((c) => c.etapas.filter((e) => Number(e.pendientes) + Number(e.porConfirmar) > 0).map((e) => ({ c, e })));
  if (!porAtender.length) return <Vacio icono="inbox" titulo="No hay solicitudes por atender en tus círculos">
    Cuando alguien se postule como persona asesora, aparecerá aquí.</Vacio>;
  return porAtender.map(({ c, e }) => <Tarjeta key={e.id} titulo={c.titulo} icono="book" sub={`Etapa ${e.orden}: ${nombreModulo(e.modulo)}`}>
    <SolicitudesEtapa etapa={e} circulo={c} institucionId={institucionId} busy={busy} accion={accion} sinCierre />
  </Tarjeta>);
}
