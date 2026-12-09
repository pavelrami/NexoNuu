import { useCallback, useEffect, useState } from 'react';
import { getRevision, decidirRevision, crearMaterialAdmin } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import AccionConMotivo from '../components/AccionConMotivo.jsx';
import VideoYoutube from '../components/VideoYoutube.jsx';
import PanelLayout from '../components/panel/PanelLayout.jsx';
import VisorDocumento from '../components/material/VisorDocumento.jsx';
import FormMaterial, { MATERIAL_VACIO } from '../components/material/FormMaterial.jsx';
import { Tarjeta, Vacio, Mensajes, Chip, Filtros, fechaMedia } from '../components/panel/piezas.jsx';
import { navAdmin } from '../components/panel/navegacion.js';
import { nombreInstitucion } from '../utils/jornadaTexto.js';
import '../capacitacion.css';

// Materiales (DEC-08, cambiado en el incremento K): la ADMINISTRACIÓN aprueba, devuelve o retira lo que proponen
// las instituciones y puede agregar materiales propios. RN-24: nadie aprueba lo que creó ni lo de una institución
// con la que tiene vínculo; el servidor responde 403 y aquí solo se ocultan los botones.
const LISTA = [['abre', 'El material abre y se lee bien.'], ['reproduce', 'El video se reproduce (si tiene).'],
  ['autor', 'Indica autor o fuente.'], ['adecuado', 'Es adecuado para orientar a personas asesoras.']];
const ESTADO = { en_revision: ['En revisión', 'aviso'], aprobado: ['Aprobado', 'ok'] };

export default function Revision() {
  const [d, setD] = useState({ cargando: true, contenidos: [], error: '' });
  const [msg, setMsg] = useState({ error: '', exito: '' });
  const [listas, setListas] = useState({});
  const [publica, setPublica] = useState({});
  const [filtro, setFiltro] = useState('en_revision');
  const [busy, setBusy] = useState(false);
  const [nuevo, setNuevo] = useState(null);

  const cargar = useCallback(() => getRevision()
    .then((r) => setD({ cargando: false, contenidos: r.contenidos || [], error: '' }))
    .catch((e) => setD({ cargando: false, contenidos: [], error: e.message })), []);
  useEffect(() => { cargar(); }, [cargar]);

  async function decidir(c, payload) {
    setBusy(true); setMsg({ error: '', exito: '' });
    try { const r = await decidirRevision(c.id, payload); setMsg({ error: '', exito: r.message }); await cargar(); return true; }
    catch (e) { setMsg({ error: e.message, exito: '' }); return false; }
    finally { setBusy(false); }
  }
  async function agregar(payload) {
    setBusy(true); setMsg({ error: '', exito: '' });
    try { const r = await crearMaterialAdmin(payload); setMsg({ error: '', exito: r.message }); setNuevo(null); await cargar(); }
    catch (e) { setMsg({ error: e.message, exito: '' }); }
    finally { setBusy(false); }
  }
  const marcar = (id, k, v) => setListas((o) => ({ ...o, [id]: { ...(o[id] || {}), [k]: v } }));
  const completa = (c) => LISTA.every(([k]) => (k === 'reproduce' && !c.youtubeId) || listas[c.id]?.[k]);
  const visibles = d.contenidos.filter((c) => c.estado === filtro);

  return <PanelLayout rol="admin" nav={navAdmin({ vista: 'materiales' })} titulo="Materiales">
    <div>
      <Mensajes error={d.error || msg.error} exito={msg.exito} onCerrar={() => setMsg({ error: '', exito: '' })} />
      <Filtros etiqueta="Filtrar por estado" valor={filtro} onCambio={setFiltro} opciones={[
        ['en_revision', 'Por revisar', d.contenidos.filter((c) => c.estado === 'en_revision').length],
        ['aprobado', 'Aprobados', d.contenidos.filter((c) => c.estado === 'aprobado').length]]} />
      {nuevo ? <Tarjeta titulo="Agregar material" icono="plus">
        <FormMaterial valor={nuevo} onCambio={setNuevo} busy={busy} onCancelar={() => setNuevo(null)} textoEnviar="Publicar" onEnviar={(payload) => agregar(payload)} />
      </Tarjeta>
        : <p className="m-agregar"><button type="button" className="btn btn-primary btn-sm" onClick={() => setNuevo({ ...MATERIAL_VACIO })}><Icon name="plus" size={15} /> Agregar material</button></p>}
      {d.cargando ? <p className="p-cargando" role="status">Consultando contenidos…</p>
        : visibles.length === 0 ? <Vacio icono="check" titulo={filtro === 'en_revision' ? 'No hay contenido por revisar' : 'No hay contenido aprobado'} />
        : <div className="p-jornadas">{visibles.map((c) => {
          const [txt, tono] = ESTADO[c.estado];
          return <Tarjeta key={c.id} titulo={c.titulo} icono="book" as="article"
            sub={`Autor: ${c.autor || '—'} · ${c.institucion ? nombreInstitucion(c.institucion) : 'Sin institución'} · ${fechaMedia(c.creadoEn)}`}
            accion={<span className="p-chips"><Chip tono={tono}>{txt}</Chip>{c.visibilidad === 'publica' && <Chip tono="neutro">Pública</Chip>}</span>}>
            <VideoYoutube id={c.youtubeId} titulo={c.titulo} />
            <VisorDocumento url={c.documento} titulo={c.titulo} compacto />
            <p className="recurso-cuerpo">{c.cuerpo}</p>
            {c.comentarioRevision && <p className="p-nota">Comentario anterior: {c.comentarioRevision}</p>}
            {!c.puedeRevisar ? <p className="p-msg p-msg--error" role="note"><Icon name="info" size={17} />Otra cuenta de administración debe revisarlo: lo creaste tú o es de una institución con la que tienes vínculo.</p>
              : c.estado === 'en_revision' ? <>
                <fieldset className="rev-lista"><legend>Lista de comprobación</legend>
                  {LISTA.filter(([k]) => k !== 'reproduce' || c.youtubeId).map(([k, t]) => <label className="casilla" key={k}>
                    <input type="checkbox" checked={!!listas[c.id]?.[k]} onChange={(e) => marcar(c.id, k, e.target.checked)} /><span>{t}</span></label>)}
                  <label className="casilla"><input type="checkbox" checked={!!publica[c.id]} onChange={(e) => setPublica((o) => ({ ...o, [c.id]: e.target.checked }))} />
                    <span>Publicarlo también en la biblioteca pública (si no, solo lo usa la institución que lo propuso).</span></label>
                </fieldset>
                <div className="p-acciones">
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy || !completa(c)} title={completa(c) ? undefined : 'Marca toda la lista'}
                    onClick={() => decidir(c, { accion: 'aprobar', lista: { reproduce: !c.youtubeId, ...listas[c.id] }, visibilidad: publica[c.id] ? 'publica' : 'institucional' })}>
                    <Icon name="check" size={15} /> Aprobar</button>
                  <AccionConMotivo etiqueta="Devolver con comentario" confirmar="Devolver" minimo={10} disabled={busy}
                    ayuda="Comentario para la institución (mínimo 10 caracteres)" onConfirm={(m) => decidir(c, { accion: 'devolver', comentario: m })} />
                </div>
              </>
              : <AccionConMotivo etiqueta="Retirar" confirmar="Retirar material" minimo={10} peligro disabled={busy}
                ayuda="Motivo del retiro (mínimo 10 caracteres). Las capacitaciones que lo usan mostrarán el paso como «No disponible»."
                onConfirm={(m) => decidir(c, { accion: 'retirar', comentario: m })} />}
          </Tarjeta>;
        })}</div>}
    </div>
  </PanelLayout>;
}
