import { useEffect, useRef, useState } from 'react';
import { getUbicacion, guardarUbicacion, buscarLugar, lugarDePunto } from '../../api.js';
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

/**
 * Campo de formulario (crear jornada o círculo): buscador de direcciones, mapa para tocar el lugar y referencia.
 * Con `conLugar` (círculos) pide además la localidad y el municipio, que sí ven todas las personas; se llena solo
 * al buscar o al tocar el mapa y se puede corregir a mano. `requerido` cambia solo el texto: el servidor decide.
 */
export function CampoUbicacion({ idBase, valor, onCambio, conLugar = false, requerido = false }) {
  const v = { lat: null, lng: null, ref: '', lugar: '', ...(valor || {}) };
  const [q, setQ] = useState('');
  const [b, setB] = useState({ cargando: false, resultados: null, error: '' });
  const ultimo = useRef(v);
  ultimo.current = v;

  async function buscar() {
    if (q.trim().length < 3) { setB({ cargando: false, resultados: null, error: 'Escribe al menos 3 letras.' }); return; }
    setB({ cargando: true, resultados: null, error: '' });
    try { const r = await buscarLugar(q.trim()); setB({ cargando: false, resultados: r.resultados || [], error: '' }); }
    catch (e) { setB({ cargando: false, resultados: null, error: e.message }); }
  }
  function elegir(r) {
    onCambio({ ...v, lat: r.lat, lng: r.lng, ...(conLugar && r.lugar ? { lugar: r.lugar } : {}) });
    setB({ cargando: false, resultados: null, error: '' });
  }
  async function tocar(lat, lng) {
    onCambio({ ...v, lat, lng });
    if (!conLugar) return;
    try {
      const r = await lugarDePunto(lat, lng);
      // Solo si la persona no movió el punto otra vez mientras se consultaba.
      if (r.lugar && ultimo.current.lat === lat && ultimo.current.lng === lng) onCambio({ ...ultimo.current, lugar: r.lugar });
    } catch { /* sin conexión al buscador: la localidad se escribe a mano */ }
  }

  return <fieldset className="ubicacion-editar">
    <legend>{requerido ? 'Lugar *' : 'Lugar exacto (opcional)'}</legend>
    <p className="p-ayuda">Busca la dirección o toca el mapa donde será. El punto exacto solo lo verán las personas que aceptes.</p>
    <div className="ubicacion-buscar">
      <label htmlFor={`${idBase}-buscar`} className="sr-only">Buscar dirección o lugar</label>
      <input id={`${idBase}-buscar`} type="search" maxLength={150} value={q} placeholder="Por ejemplo: Santiago Yaitepec, Oaxaca"
        onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } }} />
      <button type="button" className="btn btn-outline btn-sm" onClick={buscar} disabled={b.cargando}><Icon name="search" size={15} /> {b.cargando ? 'Buscando…' : 'Buscar'}</button>
    </div>
    {b.error && <p className="p-msg p-msg--error" role="alert">{b.error}</p>}
    {b.resultados && (b.resultados.length === 0
      ? <p className="p-ayuda" role="status">No encontramos ese lugar en Oaxaca. Prueba con el nombre de la localidad o toca el mapa.</p>
      : <ul className="ubicacion-resultados" aria-label="Resultados de la búsqueda">{b.resultados.map((r) => <li key={`${r.lat},${r.lng}`}>
        <button type="button" onClick={() => elegir(r)}><Icon name="pin" size={14} /> {r.nombre}</button></li>)}</ul>)}
    <MapaPunto lat={v.lat} lng={v.lng} onElegir={tocar} />
    {conLugar && <>
      <label htmlFor={`${idBase}-lugar`}>Localidad y municipio{requerido ? ' *' : ''}</label>
      <input id={`${idBase}-lugar`} maxLength={200} value={v.lugar} placeholder="Se llena al buscar o tocar el mapa" onChange={(e) => onCambio({ ...v, lugar: e.target.value })} />
      <small className="p-ayuda">Esto sí lo ven todas las personas en la lista de círculos.</small>
    </>}
    <label htmlFor={`${idBase}-ref`}>Referencia</label>
    <input id={`${idBase}-ref`} maxLength={200} value={v.ref} placeholder="Por ejemplo: salón ejidal, junto a la iglesia" onChange={(e) => onCambio({ ...v, ref: e.target.value })} />
    {v.lat !== null && <div><button type="button" className="btn btn-outline btn-sm" onClick={() => onCambio({ ...v, lat: null, lng: null })}>Quitar punto</button></div>}
  </fieldset>;
}

/** Mapa de solo lectura con «Cómo llegar» (panel de la institución y revisión de la administración). */
export function VerLugar({ lat, lng, referencia, alto = 220 }) {
  if (lat == null || lng == null) return null;
  return <div className="ubicacion-ver">
    <MapaPunto lat={lat} lng={lng} alto={alto} />
    <p className="ubicacion-ver-pie">{referencia ? <span>{referencia}</span> : <span />}
      <a className="p-link" href={enlaceComoLlegar(lat, lng)} target="_blank" rel="noopener noreferrer">Cómo llegar <Icon name="arrowUpRight" size={14} /></a></p>
  </div>;
}

/** Convierte el valor del campo en los datos que espera el servidor (nada si no se marcó punto). */
export const ubicacionParaApi = (v) => (v && v.lat !== null ? { ubicacionLat: v.lat, ubicacionLng: v.lng, ubicacionRef: v.ref } : {});

/** Para la institución: marcar el lugar en el mapa y escribir una referencia. */
export function EditarUbicacion({ institucionId, tipo, id, onError, onSuccess, etiqueta = 'Lugar exacto' }) {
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
    return <button type="button" className="btn btn-outline btn-sm" onClick={() => setAbierto(true)}><Icon name="pin" size={15} /> {etiqueta}</button>;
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
