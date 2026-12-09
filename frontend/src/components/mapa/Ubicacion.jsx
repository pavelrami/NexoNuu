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
  const [u, setU] = useState(null);
  useEffect(() => {
    if (!user) return undefined;
    let vivo = true;
    getUbicacion(tipo, id).then((r) => vivo && setU(r.ubicacion || null)).catch(() => vivo && setU(null));
    return () => { vivo = false; };
  }, [user, tipo, id]);
  if (!u) return null;
  return <section className="ubicacion-real" aria-labelledby={`ubic-${tipo}-${id}`}>
    <h2 id={`ubic-${tipo}-${id}`}>Lugar exacto</h2>
    {u.referencia && <p>{u.referencia}</p>}
    <MapaPunto lat={u.lat} lng={u.lng} />
    <a className="btn btn-primary btn-sm" href={enlaceComoLlegar(u.lat, u.lng)} target="_blank" rel="noopener noreferrer">
      Cómo llegar <Icon name="arrowUpRight" size={14} /></a>
  </section>;
}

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
