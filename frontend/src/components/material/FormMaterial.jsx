// Formulario de material (incremento K). Lo usan la institución (propone) y la administración (publica).
// El material es un video de YouTube o un documento oficial de un sitio gob.mx. El servidor vuelve a validar todo.
export const MATERIAL_VACIO = { titulo: '', cuerpo: '', autor: '', tipo: 'documento', enlace: '', documento: '' };

export default function FormMaterial({ valor, onCambio, onEnviar, onCancelar, busy, textoEnviar }) {
  const set = (k) => (e) => onCambio({ ...valor, [k]: e.target.value });
  function enviar(e) {
    e.preventDefault();
    const { tipo, enlace, documento, id, ...resto } = valor;
    onEnviar({ ...resto, enlace: tipo === 'video' ? enlace : '', documento: tipo === 'documento' ? documento : '' }, id);
  }
  return <form className="p-form cap-form" onSubmit={enviar}>
    <label htmlFor="m-titulo">Título</label>
    <input id="m-titulo" required minLength={8} maxLength={220} value={valor.titulo} onChange={set('titulo')} />
    <label htmlFor="m-autor">Autor o fuente</label>
    <input id="m-autor" required minLength={3} maxLength={200} value={valor.autor} onChange={set('autor')} placeholder="Por ejemplo: INEA" />
    <label htmlFor="m-cuerpo">Resumen</label>
    <textarea id="m-cuerpo" required minLength={30} maxLength={5000} rows={4} value={valor.cuerpo} onChange={set('cuerpo')} />
    <fieldset className="m-tipo"><legend>Tipo de material</legend>
      <label className="casilla"><input type="radio" name="m-tipo" checked={valor.tipo === 'documento'} onChange={() => onCambio({ ...valor, tipo: 'documento' })} /><span>Documento oficial (PDF)</span></label>
      <label className="casilla"><input type="radio" name="m-tipo" checked={valor.tipo === 'video'} onChange={() => onCambio({ ...valor, tipo: 'video' })} /><span>Video de YouTube</span></label>
    </fieldset>
    {valor.tipo === 'documento' ? <>
      <label htmlFor="m-doc">Enlace del documento</label>
      <input id="m-doc" type="url" required maxLength={500} value={valor.documento} onChange={set('documento')} placeholder="https://www.gob.mx/…/documento.pdf" aria-describedby="m-doc-ayuda" />
      <small id="m-doc-ayuda" className="p-ayuda">Solo sitios oficiales del gobierno (terminan en gob.mx).</small>
    </> : <>
      <label htmlFor="m-enlace">Enlace del video</label>
      <input id="m-enlace" type="url" required maxLength={300} value={valor.enlace} onChange={set('enlace')} placeholder="https://www.youtube.com/watch?v=…" />
    </>}
    <div className="p-acciones">
      <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Enviando…' : textoEnviar}</button>
      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={onCancelar}>Cancelar</button>
    </div>
  </form>;
}

/** Pasa un material guardado al formato del formulario (para corregirlo). */
export const materialAFormulario = (c) => ({ id: c.id, titulo: c.titulo, cuerpo: c.cuerpo, autor: c.autor || '',
  tipo: c.youtubeId ? 'video' : 'documento', enlace: c.youtubeId ? `https://www.youtube.com/watch?v=${c.youtubeId}` : '', documento: c.documento || '' });
