// Campos de la versión 2 para crear o editar una jornada (Incremento F).
// - SelectorMunicipio: primero el municipio prioritario (DEC-03, RN-13), después la comunidad.
// - EditorLenguas: de 0 a 6 lenguas, con variante opcional y prioridad (DEC-04).
// El servidor vuelve a comprobar todo: aquí solo se ayuda a elegir bien.

export const LENGUAS_MAX = 6;
export const AVISO_DURACION = 'La jornada dura hasta 3 días: difunde e invita. El aprendizaje continúa en un círculo de estudio.';
const PRIORIDAD = { muy_alta: 'Prioridad muy alta', alta: 'Prioridad alta' };
const pct = (n) => `${Number(n).toLocaleString('es-MX', { maximumFractionDigits: 2 })} %`;

export function SelectorMunicipio({ idBase, catalogo, municipioId, comunidadId, onMunicipio, onComunidad, disabled }) {
  const { municipios = [], fuente } = catalogo || {};
  const m = municipios.find((x) => String(x.id) === String(municipioId));
  const ayuda = `${idBase}-municipio-ayuda`;
  return <>
    <label htmlFor={`${idBase}-municipio`}>Municipio *</label>
    <select id={`${idBase}-municipio`} required value={municipioId} disabled={disabled} aria-describedby={ayuda}
      onChange={(e) => { onMunicipio(e.target.value); onComunidad(''); }}>
      <option value="">Selecciona un municipio</option>
      {municipios.map((x) => <option key={x.id} value={x.id}>{x.nombre} · {x.region} · {pct(x.tasa)}</option>)}
    </select>
    <small id={ayuda} className="p-ayuda">
      Solo aparecen los municipios donde la tasa de analfabetismo de personas de 15 años y más es mayor que la estatal
      {fuente ? ` (${pct(fuente.tasaEstatal)})` : ''}, de mayor a menor. Fuente: {fuente ? `${fuente.nombre} ${fuente.anio}` : 'INEGI, Censo 2020'}.
    </small>
    {m && <p className="p-municipio-dato">
      <strong>{m.nombre}</strong> ({m.region}): {pct(m.tasa)} de su población de 15 años y más no sabe leer ni escribir.
      {' '}<span className={`p-chip p-chip--${m.prioridad === 'muy_alta' ? 'alerta' : 'aviso'}`}>{PRIORIDAD[m.prioridad]}</span>
      <small> Fuente: {m.fuente}, {m.anio}.</small>
    </p>}
    <label htmlFor={`${idBase}-comunidad`}>Comunidad *</label>
    <select id={`${idBase}-comunidad`} required value={comunidadId} disabled={disabled || !m} onChange={(e) => onComunidad(e.target.value)}>
      <option value="">{m ? 'Selecciona una comunidad' : 'Primero elige el municipio'}</option>
      {(m?.comunidades || []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
    </select>
  </>;
}

export function EditorLenguas({ idBase, catalogo, valor, onCambio, disabled }) {
  const { lenguas = [], variantes = [] } = catalogo || {};
  const cambiar = (i, campo, v) => onCambio(valor.map((l, n) => (n === i ? { ...l, [campo]: v, ...(campo === 'lenguaId' ? { varianteId: '' } : {}) } : l)));
  return <fieldset className="p-lenguas">
    <legend>Lenguas (opcional, hasta {LENGUAS_MAX})</legend>
    {valor.length === 0 && <p className="p-ayuda">Agrega una lengua si la jornada se hará en una lengua originaria o en dos lenguas.</p>}
    {valor.map((l, i) => {
      const propias = variantes.filter((v) => String(v.lengua_id) === String(l.lenguaId));
      return <div className="p-lengua-fila" key={i}>
        <label className="sr-only" htmlFor={`${idBase}-lengua-${i}`}>Lengua {i + 1}</label>
        <select id={`${idBase}-lengua-${i}`} required value={l.lenguaId} disabled={disabled} onChange={(e) => cambiar(i, 'lenguaId', e.target.value)}>
          <option value="">Lengua</option>
          {lenguas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select>
        <label className="sr-only" htmlFor={`${idBase}-variante-${i}`}>Variante de la lengua {i + 1}</label>
        <select id={`${idBase}-variante-${i}`} value={l.varianteId || ''} disabled={disabled || propias.length === 0} onChange={(e) => cambiar(i, 'varianteId', e.target.value)}>
          <option value="">{propias.length ? 'Sin variante específica' : 'Variantes aún no cargadas'}</option>
          {propias.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
        </select>
        <label className="sr-only" htmlFor={`${idBase}-prioridad-${i}`}>Prioridad de la lengua {i + 1}</label>
        <select id={`${idBase}-prioridad-${i}`} value={l.prioridad} disabled={disabled} onChange={(e) => cambiar(i, 'prioridad', e.target.value)}>
          <option value="deseable">Deseable</option>
          <option value="requerida">Requerida</option>
        </select>
        <button type="button" className="btn btn-outline btn-sm" disabled={disabled} onClick={() => onCambio(valor.filter((_, n) => n !== i))}>
          Quitar<span className="sr-only"> la lengua {i + 1}</span>
        </button>
      </div>;
    })}
    <button type="button" className="btn btn-outline btn-sm" disabled={disabled || valor.length >= LENGUAS_MAX}
      onClick={() => onCambio([...valor, { lenguaId: '', varianteId: '', prioridad: 'deseable' }])}>Agregar lengua</button>
  </fieldset>;
}

/** Busca el municipio de una comunidad dentro del catálogo (para editar un borrador). */
export function municipioDe(catalogo, comunidadId) {
  return (catalogo?.municipios || []).find((m) => m.comunidades.some((c) => String(c.id) === String(comunidadId)))?.id ?? '';
}

/** Convierte las lenguas del formulario al formato que espera la API. */
export const lenguasParaApi = (lista) => lista.map((l) => ({ lenguaId: l.lenguaId, varianteId: l.varianteId || null, prioridad: l.prioridad }));
