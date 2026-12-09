import { useState } from 'react';
import { Isotipo } from './Brand.jsx';
import { Icon } from './Icons.jsx';

// Diseño compartido de las pantallas de cuenta: una sola tarjeta centrada con el formulario.
// panelTitulo, panelTexto y kicker se aceptan por compatibilidad, pero la vista sencilla no los muestra.
// eslint-disable-next-line no-unused-vars
export default function AuthLayout({ kicker, titulo, subtitulo, panelTitulo, panelTexto, lado, children }) {
  return <section className={`container auth-wrap auth-wrap--simple${lado ? ' auth-wrap--lado' : ''}`}>
    {lado && <div className="auth-lado">{lado}</div>}
    <div className="auth-card2">
      <div className="auth-marca"><Isotipo /><span>Nexo <strong>Ñuu</strong></span></div>
      <h1>{titulo}</h1>
      {subtitulo && <p className="auth-muted auth-sub">{subtitulo}</p>}
      {children}
    </div>
  </section>;
}

export function CampoPassword({ id, value, onChange, autoComplete, ...rest }) {
  const [ver, setVer] = useState(false);
  return <div className="campo-pass">
    <input id={id} type={ver ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} {...rest} />
    <button type="button" className="ver-pass" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={ver}>
      <Icon name={ver ? 'eyeOff' : 'eye'} size={19} />
    </button>
  </div>;
}
