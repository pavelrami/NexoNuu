import { useSearchParams } from 'react-router-dom';
import MiCapacitacion from './MiCapacitacion.jsx';
import MisEvaluaciones from './MisEvaluaciones.jsx';

// «Mis avances»: capacitación y evaluaciones en un solo lugar, con dos pestañas.
const TABS = [['capacitacion', 'Mi capacitación'], ['evaluaciones', 'Mis evaluaciones']];

export default function MisAvances() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'evaluaciones' ? 'evaluaciones' : 'capacitacion';
  return <div>
    <div className="p-tabs" role="tablist" aria-label="Mis avances">
      {TABS.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k}
        className={`p-tab${tab === k ? ' is-on' : ''}`} onClick={() => setParams(k === 'capacitacion' ? {} : { tab: k })}>{t}</button>)}
    </div>
    {tab === 'capacitacion' ? <MiCapacitacion /> : <MisEvaluaciones />}
  </div>;
}
