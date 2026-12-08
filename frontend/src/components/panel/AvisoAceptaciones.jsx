import { useState } from 'react';
import { Link } from 'react-router-dom';
import { registrarAceptaciones } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Icon } from '../Icons.jsx';

// Cuentas creadas antes de la versión 2, o aviso de privacidad nuevo: pide lo que falta (RN-19, RN-27).
// Sin estas aceptaciones la persona puede entrar, pero no postularse.
export default function AvisoAceptaciones() {
  const { user, recargar } = useAuth();
  const [edad, setEdad] = useState(false);
  const [aviso, setAviso] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const a = user?.aceptaciones;
  if (!a || a.completas) return null;
  const listo = (!a.edadPendiente || edad) && (!a.avisoPendiente || aviso);
  async function enviar(e) {
    e.preventDefault(); if (!listo || busy) return;
    setBusy(true); setError('');
    try { await registrarAceptaciones({ mayorEdad: a.edadPendiente ? edad : undefined, aceptaAviso: a.avisoPendiente ? aviso : undefined }); await recargar(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <form className="p-aceptaciones" onSubmit={enviar} aria-labelledby="aceptaciones-titulo">
    <p id="aceptaciones-titulo" className="p-aceptaciones-t"><Icon name="info" size={18} /> <strong>Completa tus datos para participar</strong></p>
    <p>{a.edadPendiente ? 'Antes de postularte necesitamos tu declaración de mayoría de edad y tu aceptación del aviso de privacidad.' : 'Actualizamos el aviso de privacidad. Revísalo y acéptalo para seguir participando.'}</p>
    {a.edadPendiente && <label className="casilla"><input type="checkbox" checked={edad} onChange={(e) => setEdad(e.target.checked)} />
      <span>Declaro que tengo <strong>18 años o más</strong>.</span></label>}
    {a.avisoPendiente && <label className="casilla"><input type="checkbox" checked={aviso} onChange={(e) => setAviso(e.target.checked)} />
      <span>Leí y acepto el <Link to="/aviso-de-privacidad" target="_blank" rel="noopener">aviso de privacidad</Link>.</span></label>}
    {error && <p className="p-msg p-msg--error" role="alert">{error}</p>}
    <button className="btn btn-primary btn-sm" type="submit" disabled={!listo || busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
  </form>;
}
