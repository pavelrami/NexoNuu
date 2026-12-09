import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import MiCapacitacion from './MiCapacitacion.jsx';
import MisEvaluaciones from './MisEvaluaciones.jsx';
import { getMisTerminados } from '../api.js';
import { Vacio, fechaMedia } from '../components/panel/piezas.jsx';

// «Mis avances»: capacitación, materiales leídos y evaluaciones, con pestañas.
const TABS = [['capacitacion', 'Mi capacitación'], ['materiales', 'Materiales leídos'], ['evaluaciones', 'Mis evaluaciones']];

export default function MisAvances() {
  const [params, setParams] = useSearchParams();
  const pedido = params.get('tab');
  const tab = TABS.some(([k]) => k === pedido) ? pedido : 'capacitacion';
  return <div>
    <div className="p-tabs" role="tablist" aria-label="Mis avances">
      {TABS.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k}
        className={`p-tab${tab === k ? ' is-on' : ''}`} onClick={() => setParams(k === 'capacitacion' ? {} : { tab: k })}>{t}</button>)}
    </div>
    {tab === 'capacitacion' && <MiCapacitacion />}
    {tab === 'materiales' && <MaterialesLeidos />}
    {tab === 'evaluaciones' && <MisEvaluaciones />}
  </div>;
}

// Materiales de la biblioteca que la persona marcó con «Lo terminé».
function MaterialesLeidos() {
  const [d, setD] = useState({ cargando: true, lista: [], error: '' });
  useEffect(() => {
    getMisTerminados().then((r) => setD({ cargando: false, lista: r.terminados || [], error: '' }))
      .catch((e) => setD({ cargando: false, lista: [], error: e.message }));
  }, []);
  if (d.cargando) return <p className="p-cargando" role="status">Consultando…</p>;
  if (d.error) return <p className="p-msg p-msg--error" role="alert">{d.error}</p>;
  if (!d.lista.length) return <Vacio icono="book" titulo="Aún no terminas ningún material">
    <Link to="/biblioteca">Abre la biblioteca</Link> y marca «Lo terminé» al acabar cada uno.</Vacio>;
  return <ul className="lista-simple">{d.lista.map((m) => <li key={m.id}>
    <Link to={`/biblioteca/${m.id}`}>{m.titulo}</Link> <small>Terminado el {fechaMedia(m.terminadoEn)}</small></li>)}</ul>;
}
