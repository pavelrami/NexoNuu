// Vista «Capacitaciones» del panel institucional (Incremento H, DEC-08).
// 1. La institución propone materiales (texto y, si quiere, un video de YouTube). Nacen «en revisión».
// 2. Arma capacitaciones con pasos ordenados: materiales propios o de la biblioteca pública aprobada.
// El voluntariado solo ve los pasos aprobados. La capacitación orienta: no sustituye la formación inicial.
import { useCallback, useEffect, useState } from 'react';
import { getPanelContenidos, createPanelContenido, editPanelContenido, getPanelCapacitaciones,
  createPanelCapacitacion, editPanelCapacitacion } from '../../api.js';
import FormMaterial, { MATERIAL_VACIO, materialAFormulario } from '../material/FormMaterial.jsx';
import { Icon } from '../Icons.jsx';
import { Tarjeta, Vacio, Chip, plural } from './piezas.jsx';
import '../../capacitacion.css';

const ESTADO = { en_revision: ['En revisión', 'aviso'], aprobado: ['Aprobado', 'ok'], devuelto: ['Devuelto', 'alerta'], retirado: ['Retirado', 'neutro'] };
const VACIO_K = { titulo: '', descripcion: '', activa: false, pasos: [] };

export default function CapacitacionesPanel({ institucionId, onError, onSuccess }) {
  const [d, setD] = useState({ cargando: true, propios: [], biblioteca: [], capacitaciones: [] });
  const [contenido, setContenido] = useState(null); // { id?, ...campos } en edición
  const [cap, setCap] = useState(null);
  const [busy, setBusy] = useState(false);

  const cargar = useCallback(async () => {
    if (!institucionId) return;
    try {
      const [c, k] = await Promise.all([getPanelContenidos(institucionId), getPanelCapacitaciones(institucionId)]);
      setD({ cargando: false, propios: c.propios || [], biblioteca: c.biblioteca || [], capacitaciones: k.capacitaciones || [] });
    } catch (e) { onError(e.message); setD((x) => ({ ...x, cargando: false })); }
  }, [institucionId, onError]);
  useEffect(() => { cargar(); }, [cargar]);

  async function guardar(fn, cerrar) {
    setBusy(true); onError(''); onSuccess('');
    try { const r = await fn(); onSuccess(r.message); cerrar(); await cargar(); }
    catch (e) { onError(e.message); }
    finally { setBusy(false); }
  }
  const usables = [...d.propios.filter((c) => c.estado !== 'retirado'), ...d.biblioteca];
  const tituloDe = (id) => usables.find((c) => String(c.id) === String(id));

  return <div className="p-grid">
    <div className="p-col">
      <Tarjeta titulo="Materiales de tu institución" icono="book"
        accion={!contenido && <button type="button" className="btn btn-primary btn-sm" onClick={() => setContenido({ ...MATERIAL_VACIO })}><Icon name="plus" size={15} /> Proponer material</button>}>
        {contenido && <FormMaterial valor={contenido} onCambio={setContenido} busy={busy} onCancelar={() => setContenido(null)}
          textoEnviar={contenido.id ? 'Corregir y reenviar' : 'Enviar'}
          onEnviar={(payload, id) => guardar(() => (id ? editPanelContenido(institucionId, id, payload) : createPanelContenido(institucionId, payload)), () => setContenido(null))} />}
        {d.cargando ? <p className="p-cargando" role="status">Consultando materiales…</p>
          : d.propios.length === 0 ? <Vacio icono="book" titulo="Aún no propones materiales">Agrega un documento oficial o un video.</Vacio>
          : <ul className="p-lista p-lista--apilada">{d.propios.map((c) => {
            const [txt, tono] = ESTADO[c.estado] || [c.estado, 'neutro'];
            return <li key={c.id}>
              <span className="p-lista-txt"><strong>{c.titulo}</strong><small>{c.autor}{c.youtubeId ? ' · video' : c.documento ? ' · documento' : ''}{c.visibilidad === 'publica' ? ' · en la biblioteca pública' : ''}</small>
                {c.comentarioRevision && c.estado !== 'aprobado' && <small className="cap-comentario">{c.estado === 'en_revision' ? 'Comentario anterior' : 'Comentario de revisión'}: {c.comentarioRevision}</small>}</span>
              <span className="p-lista-acc"><Chip tono={tono}>{txt}</Chip>
                {['en_revision', 'devuelto'].includes(c.estado) && <button type="button" className="btn btn-outline btn-sm" disabled={busy}
                  onClick={() => setContenido(materialAFormulario(c))}>
                  {c.estado === 'devuelto' ? 'Corregir' : 'Editar'}<span className="sr-only">: {c.titulo}</span></button>}</span>
            </li>;
          })}</ul>}
      </Tarjeta>
    </div>

    <div className="p-col">
      <Tarjeta titulo="Capacitaciones" icono="layers"
        accion={!cap && <button type="button" className="btn btn-primary btn-sm" onClick={() => setCap({ ...VACIO_K })}><Icon name="plus" size={15} /> Nueva capacitación</button>}>
        <p className="p-ayuda">La capacitación orienta: no sustituye la formación inicial que confirmas al aceptar a una persona asesora, no la activa y no genera constancia.</p>
        {cap && <form className="p-form cap-form" onSubmit={(e) => { e.preventDefault(); const { id, ...payload } = cap;
          guardar(() => (id ? editPanelCapacitacion(institucionId, id, payload) : createPanelCapacitacion(institucionId, payload)), () => setCap(null)); }}>
          <label htmlFor="k-titulo">Título *</label>
          <input id="k-titulo" required minLength={8} maxLength={220} value={cap.titulo} onChange={(e) => setCap({ ...cap, titulo: e.target.value })} />
          <label htmlFor="k-desc">Descripción</label>
          <textarea id="k-desc" rows={2} maxLength={2000} value={cap.descripcion || ''} onChange={(e) => setCap({ ...cap, descripcion: e.target.value })} />
          <fieldset className="cap-pasos-form"><legend>Pasos, en orden</legend>
            {cap.pasos.length === 0 && <p className="p-ayuda">Agrega materiales propios o de la biblioteca pública.</p>}
            <ol>{cap.pasos.map((id, i) => {
              const c = tituloDe(id);
              const mover = (a) => { const p = [...cap.pasos]; [p[i], p[a]] = [p[a], p[i]]; setCap({ ...cap, pasos: p }); };
              return <li key={id}><span>{c ? c.titulo : 'Material no disponible'}{c && c.estado !== 'aprobado' ? ' (aún sin aprobar: no se mostrará)' : ''}</span>
                <span className="p-acciones">
                  <button type="button" className="btn btn-outline btn-sm" disabled={i === 0} onClick={() => mover(i - 1)}>Subir<span className="sr-only"> el paso {i + 1}</span></button>
                  <button type="button" className="btn btn-outline btn-sm" disabled={i === cap.pasos.length - 1} onClick={() => mover(i + 1)}>Bajar<span className="sr-only"> el paso {i + 1}</span></button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setCap({ ...cap, pasos: cap.pasos.filter((x) => x !== id) })}>Quitar<span className="sr-only"> el paso {i + 1}</span></button>
                </span></li>;
            })}</ol>
            <label htmlFor="k-agregar">Agregar un material</label>
            <select id="k-agregar" value="" onChange={(e) => e.target.value && setCap({ ...cap, pasos: [...cap.pasos, e.target.value] })}>
              <option value="">Elige un material…</option>
              {usables.filter((c) => !cap.pasos.includes(String(c.id))).map((c) => <option key={c.id} value={String(c.id)}>
                {c.titulo}{d.biblioteca.includes(c) ? ' · biblioteca pública' : ` · propio (${(ESTADO[c.estado] || [c.estado])[0].toLowerCase()})`}</option>)}
            </select>
          </fieldset>
          <label className="casilla"><input type="checkbox" checked={cap.activa} onChange={(e) => setCap({ ...cap, activa: e.target.checked })} />
            <span>Activa: el voluntariado puede verla (solo los pasos aprobados).</span></label>
          <div className="p-acciones">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Guardando…' : 'Guardar capacitación'}</button>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setCap(null)}>Cancelar</button>
          </div>
        </form>}
        {d.cargando ? null : d.capacitaciones.length === 0 ? <Vacio icono="layers" titulo="Aún no hay capacitaciones">Crea una con los materiales aprobados.</Vacio>
          : <ul className="p-lista p-lista--apilada">{d.capacitaciones.map((k) => <li key={k.id}>
            <span className="p-lista-txt"><strong>{k.titulo}</strong>
              <small>{plural(k.pasos.length, 'paso', 'pasos')} · {plural(k.pasos.filter((p) => p.estado === 'aprobado').length, 'aprobado', 'aprobados')}{k.pasos.some((p) => p.estado === 'retirado') ? ' · hay pasos no disponibles' : ''}</small></span>
            <span className="p-lista-acc"><Chip tono={k.activa ? 'ok' : 'neutro'}>{k.activa ? 'Activa' : 'Inactiva'}</Chip>
              <button type="button" className="btn btn-outline btn-sm" disabled={busy}
                onClick={() => setCap({ id: k.id, titulo: k.titulo, descripcion: k.descripcion || '', activa: k.activa, pasos: k.pasos.map((p) => String(p.contenidoId)) })}>
                Editar<span className="sr-only">: {k.titulo}</span></button></span>
          </li>)}</ul>}
      </Tarjeta>
    </div>
  </div>;
}
