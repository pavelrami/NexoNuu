import { useState } from 'react';
import { Link } from 'react-router-dom';
import { registrarAceptaciones } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Icon } from '../Icons.jsx';

// Cuentas creadas antes de la versión 2, o aviso de privacidad nuevo: pide lo que falta (RN-19, RN-27).
// Sin estas aceptaciones la persona puede entrar, pero no postularse.
export default function AvisoAceptaciones() {
  const { user, recargar } = useAuth();
  const [curp, setCurp] = useState('');
  const [aviso, setAviso] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const a = user?.aceptaciones;
  if (!a || a.completas) return null;
  const listo = (!a.edadPendiente || curp.length === 18) && (!a.avisoPendiente || aviso);
  async function enviar(e) {
    e.preventDefault(); if (!listo || busy) return;
    setBusy(true); setError('');
    try { await registrarAceptaciones({ curp: a.edadPendiente ? curp : undefined, aceptaAviso: a.avisoPendiente ? aviso : undefined }); await recargar(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <form className="p-aceptaciones" onSubmit={enviar} aria-labelledby="aceptaciones-titulo">
    <p id="aceptaciones-titulo" className="p-aceptaciones-t"><Icon name="info" size={18} /> <strong>Completa tus datos para participar</strong></p>
    <p>{a.edadPendiente ? 'Antes de postularte escribe tu CURP: con ella confirmamos que eres mayor de edad. No la guardamos.' : 'Actualizamos el aviso de privacidad. Revísalo y acéptalo para seguir participando.'}</p>
    {a.edadPendiente && <><label htmlFor="aceptaciones-curp">CURP</label>
      <input id="aceptaciones-curp" className="campo-curp" maxLength={18} autoComplete="off" spellCheck={false} value={curp}
        onChange={(e) => setCurp(e.target.value.toUpperCase().replace(/s/g, ''))} /></>}
    {a.avisoPendiente && <label className="casilla"><input type="checkbox" checked={aviso} onChange={(e) => setAviso(e.target.checked)} />
      <span>Leí y acepto el <Link to="/aviso-de-privacidad" target="_blank" rel="noopener">aviso de privacidad</Link>.</span></label>}
    {error && <p className="p-msg p-msg--error" role="alert">{error}</p>}
    <button className="btn btn-primary btn-sm" type="submit" disabled={!listo || busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
  </form>;
}
