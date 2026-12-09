import { useEffect, useState } from 'react';
import { getJornadasConFiltros } from '../api.js';
import MapaAlfabetizacion from '../components/panel/MapaAlfabetizacion.jsx';
import { claveRegion } from '../components/panel/MapaOaxaca.jsx';
import { useBase } from '../utils/base.js';

// Mapa de sedes del IEEA y del INEA. Se usa en el sitio público (/sedes) y dentro del panel (/mi-espacio/sedes).
export default function Sedes() {
  const base = useBase();
  const [porRegion, setPorRegion] = useState({});
  useEffect(() => {
    const c = new AbortController();
    getJornadasConFiltros({ signal: c.signal }).then((r) => {
      const n = {};
      r.jornadas.forEach((j) => { const k = claveRegion(j.region || ''); if (k) n[k] = (n[k] || 0) + 1; });
      setPorRegion(n);
    }).catch(() => {});
    return () => c.abort();
  }, []);
  return <section className={base ? '' : 'container pagina-simple'}>
    {!base && <h1>Sedes de alfabetización</h1>}
    <MapaAlfabetizacion jornadasPorRegion={porRegion} />
  </section>;
}
