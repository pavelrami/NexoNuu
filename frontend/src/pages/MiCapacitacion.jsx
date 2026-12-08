import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getMisCapacitaciones, getMiCapacitacion, marcarPasoVisto } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import VideoYoutube from '../components/VideoYoutube.jsx';
import EnlaceFuente from '../components/EnlaceFuente.jsx';
import { entradaPanel } from '../components/panel/PanelLayout.jsx';
import { PanelCabeza, Tarjeta, Vacio, Mensajes, Hilo, Chip } from '../components/panel/piezas.jsx';
import { useMotion } from '../motion/useMotion.js';
import { nombreInstitucion } from '../utils/jornadaTexto.js';
import '../capacitacion.css';

const AVISO = 'La capacitación orienta: no sustituye la formación inicial que confirma la institución, no te activa como persona asesora y no genera constancia.';

// «Mi capacitación» (Incremento H): capacitaciones activas de instituciones verificadas, con pasos aprobados.
export default function MiCapacitacion() {
  const [params, setParams] = useSearchParams();
  const elegida = params.get('c');
  const [lista, setLista] = useState({ cargando: true, filas: [], error: '' });
  const [detalle, setDetalle] = useState({ cargando: false, k: null, error: '' });
  const [msg, setMsg] = useState({ error: '', exito: '' });
  const [trabajando, setTrabajando] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    getMisCapacitaciones().then((d) => setLista({ cargando: false, filas: d.capacitaciones || [], error: '' }))
      .catch((e) => setLista({ cargando: false, filas: [], error: e.message }));
  }, []);
  const cargar = useCallback(async (id) => {
    if (!id) { setDetalle({ cargando: false, k: null, error: '' }); return; }
    setDetalle((x) => ({ ...x, cargando: true }));
    try { const d = await getMiCapacitacion(id); setDetalle({ cargando: false, k: d.capacitacion, error: '' }); }
    catch (e) { setDetalle({ cargando: false, k: null, error: e.message }); }
  }, []);
  useEffect(() => { cargar(elegida); }, [elegida, cargar]);
  useMotion(ref, lista.cargando ? null : entradaPanel, [lista.cargando, elegida]);

  async function visto(paso) {
    setTrabajando(paso.id); setMsg({ error: '', exito: '' });
    try { await marcarPasoVisto(detalle.k.id, paso.id); await cargar(detalle.k.id); setMsg({ error: '', exito: 'Paso marcado como visto.' }); }
    catch (e) { setMsg({ error: e.message, exito: '' }); }
    finally { setTrabajando(null); }
  }

  const k = detalle.k;
  return <div ref={ref}>
    <PanelCabeza kicker="Aprender · Mi capacitación" titulo="Mi capacitación"
      acciones={<Link className="btn btn-outline" to="/biblioteca"><Icon name="book" size={17} /> Biblioteca</Link>}>
      {AVISO}
    </PanelCabeza>
    <Mensajes error={lista.error || detalle.error || msg.error} exito={msg.exito} />
    {elegida && k ? <Tarjeta titulo={k.titulo} icono="layers" sub={`${nombreInstitucion(k.institucion)} · ${k.avance.vistos} de ${k.avance.total} pasos vistos`}
      accion={<button type="button" className="btn btn-outline btn-sm" onClick={() => setParams({})}>Ver todas</button>}>
      {k.descripcion && <p>{k.descripcion}</p>}
      <Hilo valor={k.avance.porcentaje} etiqueta={`Avance: ${k.avance.porcentaje} %`} />
      <ol className="cap-pasos">{k.pasos.map((p) => <li key={p.id} className={p.disponible ? '' : 'is-no-disponible'}>
        {!p.disponible ? <p><strong>Paso {p.orden}: No disponible.</strong> El material se retiró de la biblioteca; tu avance se conserva.</p> : <>
          <div className="cap-paso-cab"><h3>Paso {p.orden}: {p.titulo}</h3>{p.visto ? <Chip tono="ok" icono="check">Visto</Chip> : <Chip tono="aviso">Pendiente</Chip>}</div>
          <p className="recurso-meta">Autor: {p.autor}</p>
          <VideoYoutube id={p.youtubeId} titulo={p.titulo} />
          <p className="recurso-cuerpo">{p.cuerpo}</p>
          <EnlaceFuente url={p.fuenteUrl} />
          {!p.visto && <button type="button" className="btn btn-primary btn-sm" disabled={trabajando !== null} onClick={() => visto(p)}>
            {trabajando === p.id ? 'Guardando…' : 'Marcar como visto'}</button>}
        </>}
      </li>)}</ol>
    </Tarjeta>
      : detalle.cargando ? <p className="p-cargando" role="status">Cargando la capacitación…</p>
      : <Tarjeta titulo="Capacitaciones disponibles" icono="layers">
        {lista.cargando ? <p className="p-cargando" role="status">Consultando capacitaciones…</p>
          : lista.filas.length === 0 ? <Vacio icono="layers" titulo="Todavía no hay capacitaciones">Cuando una institución verificada active una capacitación, aparecerá aquí.</Vacio>
          : <ul className="p-lista p-lista--apilada">{lista.filas.map((c) => <li key={c.id}>
            <span className="p-lista-txt"><strong>{c.titulo}</strong><small>{nombreInstitucion(c.institucion)} · {c.avance.vistos} de {c.avance.total} pasos vistos</small></span>
            <span className="p-lista-acc"><button type="button" className="btn btn-primary btn-sm" onClick={() => setParams({ c: String(c.id) })}>
              {c.avance.vistos ? 'Continuar' : 'Empezar'}<span className="sr-only">: {c.titulo}</span></button></span>
          </li>)}</ul>}
      </Tarjeta>}
  </div>;
}
