import { useCallback, useEffect, useState } from 'react';
import { getCirculosRevision, decidirCirculoRevision } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import AccionConMotivo from '../components/AccionConMotivo.jsx';
import PanelLayout from '../components/panel/PanelLayout.jsx';
import { VerLugar } from '../components/mapa/Ubicacion.jsx';
import { Tarjeta, Vacio, Mensajes, Chip, fechaMedia, plural } from '../components/panel/piezas.jsx';
import { navAdmin } from '../components/panel/navegacion.js';
import { nombreInstitucion } from '../utils/jornadaTexto.js';
import { TIPO, LIMITES, dia, sumarMeses, nombreModulo } from '../utils/circulos.js';
import '../circulos.css';
import '../capacitacion.css';

// Círculos por revisar (ajuste del incremento K, 2026-12-09). La institución envía su círculo y la administración
// comprueba que sea correcto antes de publicarlo: lo publica o lo devuelve con observaciones.
// Nadie revisa círculos de una institución con la que tiene vínculo; el servidor responde 403 y aquí se ocultan los botones.
const LISTA = [['lugar', 'El punto del mapa coincide con la localidad y la referencia.'],
  ['fechas', 'Las fechas, el horario y las etapas tienen sentido.'],
  ['texto', 'El título y la descripción son claros y adecuados.']];

export default function RevisionCirculos() {
  const [d, setD] = useState({ cargando: true, circulos: [], error: '' });
  const [msg, setMsg] = useState({ error: '', exito: '' });
  const [listas, setListas] = useState({});
  const [busy, setBusy] = useState(false);
  const cargar = useCallback(() => getCirculosRevision()
    .then((r) => setD({ cargando: false, circulos: r.circulos || [], error: '' }))
    .catch((e) => setD({ cargando: false, circulos: [], error: e.message })), []);
  useEffect(() => { cargar(); }, [cargar]);

  async function decidir(c, payload) {
    setBusy(true); setMsg({ error: '', exito: '' });
    try { const r = await decidirCirculoRevision(c.id, payload); setMsg({ error: '', exito: r.message }); await cargar(); return true; }
    catch (e) { setMsg({ error: e.message, exito: '' }); return false; }
    finally { setBusy(false); }
  }
  const marcar = (id, k, v) => setListas((o) => ({ ...o, [id]: { ...(o[id] || {}), [k]: v } }));
  const completa = (c) => LISTA.every(([k]) => listas[c.id]?.[k]);

  return <PanelLayout rol="admin" nav={navAdmin({ vista: 'circulos', circulos: d.circulos.length })} titulo="Círculos por revisar">
    <div>
      <Mensajes error={d.error || msg.error} exito={msg.exito} onCerrar={() => setMsg({ error: '', exito: '' })} />
      <p className="p-ayuda">Las instituciones envían aquí sus círculos de estudio. Revisa que sean correctos y válidos: al aprobarlos se publican y empiezan a recibir solicitudes de personas asesoras.</p>
      {d.cargando ? <p className="p-cargando" role="status">Consultando círculos…</p>
        : d.circulos.length === 0 ? <Vacio icono="check" titulo="No hay círculos por revisar" />
        : <div className="p-jornadas">{d.circulos.map((c) => {
          const L = LIMITES[c.tipo];
          const conProrroga = c.fin > sumarMeses(c.inicio, L.totalMeses);
          return <Tarjeta key={c.id} titulo={c.titulo} icono="book" as="article"
            sub={`${nombreInstitucion(c.institucion)} · enviado ${c.enviadoEn ? fechaMedia(c.enviadoEn) : '—'}`}
            accion={<span className="p-chips"><Chip tono="aviso">En revisión</Chip><Chip tono="neutro">{TIPO[c.tipo]}</Chip></span>}>
            <p className="recurso-cuerpo">{c.descripcion}</p>
            <dl className="circulo-resumen">
              {c.tipo === 'bilingue' && <><dt>Lengua</dt><dd>{c.lengua || '—'}{c.variante ? ` (${c.variante})` : ''}</dd></>}
              <dt>Fechas</dt><dd>{dia(c.inicio)} – {dia(c.fin)}{conProrroga ? ` · con prórroga: ${c.motivoProrroga}` : ''}</dd>
              <dt>Horario</dt><dd>{c.horario} · {c.horasSemana} h por semana</dd>
              {c.apoyoOfrecido && <><dt>Apoyo</dt><dd>{c.apoyoDetalle || 'Sí ofrece apoyo'}</dd></>}
              <dt>Etapas</dt><dd><ol>{c.etapas.map((e) => <li key={e.orden}>{nombreModulo(e.modulo)}: {dia(e.inicio)} – {dia(e.fin)} · {plural(Number(e.vacantes), 'persona asesora', 'personas asesoras')}</li>)}</ol></dd>
              <dt>Lugar</dt><dd>{c.lugar || '—'}{c.ubicacionRef ? ` · ${c.ubicacionRef}` : ''}</dd>
            </dl>
            <VerLugar lat={c.ubicacionLat} lng={c.ubicacionLng} alto={240} />
            {!c.puedeRevisar ? <p className="p-msg p-msg--error" role="note"><Icon name="info" size={17} />Otra cuenta de administración debe revisarlo: tienes vínculo con esta institución.</p>
              : <>
                <fieldset className="rev-lista"><legend>Lista de comprobación</legend>
                  {LISTA.map(([k, t]) => <label className="casilla" key={k}>
                    <input type="checkbox" checked={!!listas[c.id]?.[k]} onChange={(e) => marcar(c.id, k, e.target.checked)} /><span>{t}</span></label>)}
                </fieldset>
                <div className="p-acciones">
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy || !completa(c)} title={completa(c) ? undefined : 'Marca toda la lista'}
                    onClick={() => decidir(c, { decision: 'aprobar' })}><Icon name="check" size={15} /> Aprobar y publicar</button>
                  <AccionConMotivo etiqueta="Devolver con observaciones" confirmar="Devolver" minimo={12} disabled={busy}
                    ayuda="Qué debe corregir la institución (mínimo 12 caracteres). Le llega por correo y en su panel."
                    onConfirm={(m) => decidir(c, { decision: 'devolver', motivo: m })} />
                </div>
              </>}
          </Tarjeta>;
        })}</div>}
    </div>
  </PanelLayout>;
}
