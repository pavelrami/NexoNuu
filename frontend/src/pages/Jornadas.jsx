import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getJornadasConFiltros, getOpcionesJornadas, getJornadasHistoricas } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import JornadaCard from '../components/JornadaCard.jsx';
import { REGIONES, normalizar, regionDe } from '../data/fuentes.js';
import { useBase } from '../utils/base.js';
import { useMotion } from '../motion/useMotion.js';
import '../jornadas-filtros.css';

const CAMPOS = ['buscar', 'region', 'municipio', 'desde', 'hasta', 'lenguaId'];
const VACIOS = { buscar: '', region: '', municipio: '', desde: '', hasta: '', lenguaId: '' };

const isoLocal = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export default function Jornadas() {
  const base = useBase();
  const [hist, setHist] = useState({ fase: 'idle', items: [] });
  const [params, setParams] = useSearchParams();
  const clave = params.toString();
  const aplicados = useMemo(() => {
    const out = { ...VACIOS };
    CAMPOS.forEach((c) => { const v = params.get(c); if (v) out[c] = v.slice(0, 140); });
    return out;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  const [estado, setEstado] = useState({ fase: 'loading', items: [], total: 0, error: '' });
  const [opciones, setOpciones] = useState({ regiones: [], municipios: [], lenguas: [] });
  const [orden, setOrden] = useState('proximas');
  const pageRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getOpcionesJornadas({ signal: controller.signal })
      .then((data) => setOpciones({
        regiones: Array.isArray(data.regiones) ? data.regiones : [],
        municipios: Array.isArray(data.municipios) ? data.municipios : [],
        lenguas: Array.isArray(data.lenguas) ? data.lenguas : [],
      }))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setEstado((prev) => ({ ...prev, fase: 'loading', error: '' }));
    getJornadasConFiltros({ signal: controller.signal, filtros: aplicados })
      .then((data) => { if (!controller.signal.aborted) setEstado({ fase: 'done', items: data.jornadas, total: data.total, error: '' }); })
      .catch((error) => { if (!controller.signal.aborted) setEstado({ fase: 'error', items: [], total: 0, error: error.message }); });
    return () => controller.abort();
  }, [aplicados]);

  useMotion(pageRef, null, []);
  useMotion(listRef, null, [estado.fase, orden, clave]);

  const ordenadas = useMemo(() => {
    const items = [...estado.items];
    if (orden === 'lejanas') items.sort((a, b) => new Date(b.inicio) - new Date(a.inicio));
    if (orden === 'nombre') items.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es-MX'));
    return items;
  }, [estado.items, orden]);

  // Conteo por región de los resultados visibles y regiones disponibles en la base.
  const porRegion = useMemo(() => {
    const cuenta = {};
    estado.items.forEach((j) => { const r = regionDe(j.region || ''); if (r) cuenta[r.clave] = (cuenta[r.clave] || 0) + 1; });
    return cuenta;
  }, [estado.items]);
  const regionReal = (clave) => opciones.regiones.find((nombre) => normalizar(nombre).includes(clave)) || '';

  const hayFiltros = Object.values(aplicados).some(Boolean);
  const aplicarFiltros = (f) => {
    const limpio = {};
    CAMPOS.forEach((c) => { if (f[c] && String(f[c]).trim()) limpio[c] = String(f[c]).trim(); });
    setParams(limpio);
  };
  const limpiar = () => setParams({});
  const proximasDosSemanas = () => {
    const hoy = new Date();
    const fin = new Date(); fin.setDate(fin.getDate() + 14);
    aplicarFiltros({ ...aplicados, desde: isoLocal(hoy), hasta: isoLocal(fin) });
  };
  const elegirRegion = (clave) => {
    const nombre = regionReal(clave);
    if (!nombre) return;
    aplicarFiltros({ ...aplicados, region: aplicados.region === nombre ? '' : nombre, municipio: '' });
  };
  const tabActiva = aplicados.desde && aplicados.hasta ? 'proximas' : (!hayFiltros ? 'todas' : '');

  const verFinalizadas = params.get('ver') === 'finalizadas';
  const [texto, setTexto] = useState(aplicados.buscar);
  useEffect(() => { setTexto(aplicados.buscar); }, [aplicados.buscar]);
  useEffect(() => {
    if (!verFinalizadas || hist.fase !== 'idle') return;
    setHist({ fase: 'loading', items: [] });
    getJornadasHistoricas().then((d) => setHist({ fase: 'done', items: d.jornadas || [] }))
      .catch(() => setHist({ fase: 'error', items: [] }));
  }, [verFinalizadas, hist.fase]);

  return <div className="jornadas-page" ref={pageRef}>
    <section className="page-hero">
      <div className="container">
        {!base && <h1>Jornadas</h1>}
        <form className="jornadas-buscar" role="search" onSubmit={(e) => { e.preventDefault(); aplicarFiltros({ ...aplicados, buscar: texto }); }}>
          <label htmlFor="jornadas-q" className="sr-only">Buscar jornadas</label>
          <input id="jornadas-q" type="search" maxLength={100} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por jornada, comunidad o municipio" />
          <button type="submit" className="btn btn-primary">Buscar</button>
        </form>
        <div className="tabs-rapidas" role="group" aria-label="Vistas rápidas">
          <button type="button" className={`tab${tabActiva === 'todas' && !verFinalizadas ? ' is-active' : ''}`} onClick={limpiar}>Todas</button>
          <button type="button" className={`tab${tabActiva === 'proximas' && !verFinalizadas ? ' is-active' : ''}`} onClick={proximasDosSemanas}>Próximas 2 semanas</button>
          <button type="button" className={`tab${verFinalizadas ? ' is-active' : ''}`} onClick={() => setParams({ ver: 'finalizadas' })}>Finalizadas</button>
          <Link className="tab" to={`${base}/sedes`}><Icon name="map" size={16} /> Sedes en el mapa</Link>
        </div>
      </div>
    </section>
    <div className="container jornadas-cuerpo">
      {verFinalizadas ? <div ref={listRef}>
        {hist.fase === 'loading' && <p role="status">Buscando jornadas finalizadas…</p>}
        {hist.fase === 'error' && <p role="alert">No se pudieron consultar las jornadas finalizadas.</p>}
        {hist.fase === 'done' && hist.items.length === 0 && <p>Todavía no hay jornadas finalizadas.</p>}
        {hist.items.length > 0 && <div className="j-grid j-grid--2">{hist.items.map((j) => <JornadaCard key={j.id} j={j} historica />)}</div>}
      </div> : <div className="jornadas-layout">
        <div className="jornadas-main" ref={listRef}>
          <div className="jornadas-resultados" aria-live="polite" aria-atomic="true">
            <h2>{estado.fase === 'done' ? `${estado.items.length} ${estado.items.length === 1 ? 'jornada' : 'jornadas'}` : 'Jornadas'}</h2>
            {estado.fase === 'done' && estado.items.length > 1 && <label className="orden">Ordenar
              <select value={orden} onChange={(e) => setOrden(e.target.value)}>
                <option value="proximas">Más próximas</option>
                <option value="lejanas">Más lejanas</option>
                <option value="nombre">Nombre (A–Z)</option>
              </select>
            </label>}
          </div>
          {estado.fase === 'loading' && <p role="status">Buscando jornadas…</p>}
          {estado.fase === 'error' && <div className="notice notice-warning" role="alert">
            <strong>No se pudieron consultar las jornadas.</strong><p>{estado.error}</p>
          </div>}
          {estado.fase === 'done' && estado.items.length === 0 && <div className="vacio">
            <div>
              <h3>{hayFiltros ? 'No hay jornadas con esa búsqueda' : 'Todavía no hay jornadas publicadas'}</h3>
              {hayFiltros && <button className="btn btn-outline btn-sm" type="button" onClick={limpiar}>Ver todas</button>}
            </div>
          </div>}
          {estado.fase === 'done' && estado.items.length > 0 && <div className="j-grid j-grid--2">
            {ordenadas.map((j) => <JornadaCard key={j.id} j={j} />)}
          </div>}
        </div>

        <aside className="jornadas-aside" aria-label="Filtrar por región">
          <div className="regiones-card">
            <h2>Regiones</h2>
            <div className="regiones-mapa">
              {REGIONES.map((r) => {
                const nombre = regionReal(r.clave);
                const activa = nombre && aplicados.region === nombre;
                const n = porRegion[r.clave] || 0;
                return <button key={r.clave} type="button" style={{ gridArea: r.area }}
                  className={`region${activa ? ' is-active' : ''}${n ? ' tiene' : ''}`}
                  disabled={!nombre} onClick={() => elegirRegion(r.clave)}
                  aria-pressed={Boolean(activa)}>
                  <span>{r.nombre}</span>{n > 0 && <strong>{n}</strong>}
                </button>;
              })}
            </div>
          </div>
        </aside>
      </div>}
    </div>
  </div>;
}
