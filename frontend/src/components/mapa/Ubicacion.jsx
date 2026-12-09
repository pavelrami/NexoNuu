import { useEffect, useState } from 'react';
import { getUbicacion, guardarUbicacion } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Icon } from '../Icons.jsx';
import MapaPunto, { enlaceComoLlegar } from './MapaPunto.jsx';

// Ubicación real (incremento K). El servidor solo la entrega a personas aceptadas y a la institución;
// a cualquier otra cuenta le responde 403 y aquí no se muestra nada.

/** En la ficha de una jornada o un círculo: mapa y «Cómo llegar», solo si el servidor la entrega. */
export function UbicacionReal({ tipo, id }) {
  const { user } = useAuth();
  // estado: 'oculto' (sin sesión o sin aceptar), 'sin-lugar' (aceptada, pero aún no se marca) o 'listo'.
  const [d, setD] = useState({ estado: 'oculto', u: null });
  useEffect(() => {
    if (!user) return undefined;
    let vivo = true;
    getUbicacion(tipo, id)
      .then((r) => vivo && setD(r.ubicacion ? { estado: 'listo', u: r.ubicacion } : { estado: 'sin-lugar', u: null }))
      .catch(() => vivo && setD({ estado: 'oculto', u: null }));
    return () => { vivo = false; };
  }, [user, tipo, id]);
  const titulo = <h2 id={`ubic-${tipo}-${id}`}>Lugar exacto</h2>;
  if (d.estado === 'oculto') return <section className="ubicacion-real" aria-labelledby={`ubic-${tipo}-${id}`}>{titulo}
    <p className="p-ayuda"><Icon name="pin" size={15} /> El lugar exacto y el mapa se muestran cuando la institución te acepta.</p></section>;
  if (d.estado === 'sin-lugar') return <section className="ubicacion-real" aria-labelledby={`ubic-${tipo}-${id}`}>{titulo}
    <p className="p-ayuda"><Icon name="pin" size={15} /> La institución todavía no marca el lugar exacto. Aparecerá aquí cuando lo haga.</p></section>;
  const u = d.u;
  return <section className="ubicacion-real" aria-labelledby={`ubic-${tipo}-${id}`}>
    <h2 id={`ubic-${tipo}-${id}`}>Lugar exacto</h2>
    {u.referencia && <p>{u.referencia}</p>}
    <MapaPunto lat={u.lat} lng={u.lng} />
    <a className="btn btn-primary btn-sm" href={enlaceComoLlegar(u.lat, u.lng)} target="_blank" rel="noopener noreferrer">
      Cómo llegar <Icon name="arrowUpRight" size={14} /></a>
  </section>;
}

/** Campo de formulario (crear jornada o círculo): mapa para tocar el lugar y referencia. Opcional. */
export function CampoUbicacion({ idBase, valor, onCambio }) {
  const v = valor || { lat: null, lng: null, ref: '' };
  return <fieldset className="ubicacion-editar">
    <legend>Lugar exacto (opcional)</legend>
    <p className="p-ayuda">Toca el mapa donde será. Solo lo verán las personas que aceptes.</p>
    <MapaPunto lat={v.lat} lng={v.lng} onElegir={(lat, lng) => onCambio({ ...v, lat, lng })} />
    <label htmlFor={`${idBase}-ref`}>Referencia</label>
    <input id={`${idBase}-ref`} maxLength={200} value={v.ref} placeholder="Por ejemplo: salón ejidal, junto a la iglesia" onChange={(e) => onCambio({ ...v, ref: e.target.value })} />
    {v.lat !== null && <button type="button" className="btn btn-outline btn-sm" onClick={() => onCambio({ lat: null, lng: null, ref: '' })}>Quitar punto</button>}
  </fieldset>;
}

/** Convierte el valor del campo en los datos que espera el servidor (nada si no se marcó punto). */
export const ubicacionParaApi = (v) => (v && v.lat !== null ? { ubicacionLat: v.lat, ubicacionLng: v.lng, ubicacionRef: v.ref } : {});

/** Para la institución: marcar el lugar en el mapa y escribir una referencia. */
export function EditarUbicacion({ institucionId, tipo, id, onError, onSuccess }) {
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ lat: null, lng: null, ref: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    getUbicacion(tipo, id)
      .then((r) => r.ubicacion && setF({ lat: r.ubicacion.lat, lng: r.ubicacion.lng, ref: r.ubicacion.referencia || '' }))
      .catch(() => {});
  }, [abierto, tipo, id]);
  async function guardar(datos) {
    setBusy(true); onError?.(''); onSuccess?.('');
    try { const r = await guardarUbicacion(institucionId, tipo, id, datos); onSuccess?.(r.message); setAbierto(false); }
    catch (e) { onError?.(e.message); }
    finally { setBusy(false); }
  }
  if (!abierto) {
    return <button type="button" className="btn btn-outline btn-sm" onClick={() => setAbierto(true)}><Icon name="pin" size={15} /> Lugar exacto</button>;
  }
  return <div className="ubicacion-editar">
    <p className="p-ayuda">Toca el mapa en el lugar exacto. Solo lo verán las personas aceptadas.</p>
    <MapaPunto lat={f.lat} lng={f.lng} onElegir={(lat, lng) => setF((o) => ({ ...o, lat, lng }))} />
    <label htmlFor={`ref-${tipo}-${id}`}>Referencia (opcional)</label>
    <input id={`ref-${tipo}-${id}`} maxLength={200} value={f.ref} placeholder="Por ejemplo: salón ejidal, junto a la iglesia"
      onChange={(e) => setF({ ...f, ref: e.target.value })} />
    <div className="p-acciones">
      <button type="button" className="btn btn-primary btn-sm" disabled={busy || f.lat === null}
        onClick={() => guardar({ ubicacionLat: f.lat, ubicacionLng: f.lng, ubicacionRef: f.ref })}>Guardar lugar</button>
      {f.lat !== null && <button type="button" className="btn btn-outline btn-sm" disabled={busy}
        onClick={() => { setF({ lat: null, lng: null, ref: '' }); guardar({}); }}>Quitar</button>}
      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setAbierto(false)}>Cerrar</button>
    </div>
  </div>;
}
