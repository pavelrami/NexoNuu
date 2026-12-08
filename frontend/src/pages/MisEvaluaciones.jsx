import { useEffect, useRef, useState } from 'react';
import { getMisEvaluaciones, setCompartirEvaluaciones } from '../api.js';
import { entradaPanel } from '../components/panel/PanelLayout.jsx';
import { PanelCabeza, Tarjeta, Vacio, Mensajes, fechaMedia } from '../components/panel/piezas.jsx';
import { useMotion } from '../motion/useMotion.js';
import { nombreInstitucion } from '../utils/jornadaTexto.js';
import '../capacitacion.css';

const ESCALA = { 1: 'Necesita mejorar', 2: 'Cumple', 3: 'Destaca' };

// «Mis evaluaciones» (Incremento H, RN-25 y RN-26). La persona ve sus evaluaciones completas y decide,
// con un permiso que puede retirar cuando quiera, si otras instituciones ven un resumen.
export default function MisEvaluaciones() {
  const [d, setD] = useState({ cargando: true, evaluaciones: [], compartir: false, error: '' });
  const [msg, setMsg] = useState({ error: '', exito: '' });
  const [guardando, setGuardando] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    getMisEvaluaciones().then((r) => setD({ cargando: false, evaluaciones: r.evaluaciones || [], compartir: r.compartir, error: '' }))
      .catch((e) => setD((x) => ({ ...x, cargando: false, error: e.message })));
  }, []);
  useMotion(ref, d.cargando ? null : entradaPanel, [d.cargando]);

  async function cambiar(valor) {
    setGuardando(true); setMsg({ error: '', exito: '' });
    try { const r = await setCompartirEvaluaciones(valor); setD((x) => ({ ...x, compartir: r.compartir })); setMsg({ error: '', exito: r.message }); }
    catch (e) { setMsg({ error: e.message, exito: '' }); }
    finally { setGuardando(false); }
  }

  return <div ref={ref}>
    <PanelCabeza kicker="Conectar · Mis evaluaciones" titulo="Mis evaluaciones">
      Al terminar una etapa de un círculo, la institución organizadora califica tu asistencia, trato y cumplimiento de 1 a 3, sin comentarios escritos.
    </PanelCabeza>
    <Mensajes error={d.error || msg.error} exito={msg.exito} />
    <Tarjeta titulo="¿Compartir un resumen con otras instituciones?" icono="shield">
      <p>Si lo activas, una institución donde te postules como persona asesora verá el promedio de cada criterio y cuántas evaluaciones tienes. No ve qué institución te evaluó. Si no lo activas, no sabe si tienes evaluaciones. Puedes cambiarlo cuando quieras y tiene efecto inmediato.</p>
      <label className="casilla">
        <input type="checkbox" checked={d.compartir} disabled={d.cargando || guardando} onChange={(e) => cambiar(e.target.checked)} />
        <span>{d.compartir ? 'Comparto el resumen de mis evaluaciones.' : 'No comparto mis evaluaciones.'}</span>
      </label>
    </Tarjeta>
    <Tarjeta titulo="Evaluaciones recibidas" icono="activity">
      {d.cargando ? <p className="p-cargando" role="status">Consultando evaluaciones…</p>
        : d.evaluaciones.length === 0 ? <Vacio icono="activity" titulo="Todavía no tienes evaluaciones">Aparecerán cuando concluya una etapa en la que participaste como persona asesora.</Vacio>
        : <div className="p-tabla-marco"><table className="p-tabla">
          <thead><tr><th scope="col">Círculo y etapa</th><th scope="col">Asistencia</th><th scope="col">Trato</th><th scope="col">Cumplimiento</th><th scope="col">Fecha</th></tr></thead>
          <tbody>{d.evaluaciones.map((e) => <tr key={e.id}>
            <td className="p-celda-t"><strong>{e.circulo}</strong><small>Etapa {e.etapa}: {e.modulo} · {nombreInstitucion(e.institucion)}</small></td>
            {['asistencia', 'trato', 'cumplimiento'].map((c) => <td key={c} data-label={c} className="p-num">{e[c]}<small>{ESCALA[e[c]]}</small></td>)}
            <td data-label="Fecha" className="p-num">{fechaMedia(e.fecha)}</td>
          </tr>)}</tbody>
        </table></div>}
      <p className="p-nota">¿Crees que una evaluación es incorrecta? Escribe al medio de contacto de privacidad indicado en el aviso de privacidad.</p>
    </Tarjeta>
  </div>;
}
