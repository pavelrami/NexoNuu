import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { register, registerInstitucion, resendVerification } from '../api.js';
import AuthLayout, { CampoPassword } from '../components/AuthLayout.jsx';
import { useProveedores } from '../components/useProveedores.js';
import { Icon } from '../components/Icons.jsx';
import { PASSWORD_MIN } from '../utils/reglas.js';

const TIPOS_ORG = ['Institución educativa', 'Asociación civil', 'Institución pública', 'Organización comunitaria', 'Institución ficticia de prueba'];
const inicial = { nombre: '', correo: '', curp: '', password: '', confirmar: '', aceptaAviso: false,
  org: { nombre: '', tipo: '', descripcion: '', sitioWeb: '', cluni: '' } };

// Versión 2: el voluntariado y las instituciones se registran por separado (DEC-01).
// La casilla del aviso empieza SIN marcar (DEC-02). Incremento I: el voluntariado da su CURP; con ella
// el servidor comprueba que es mayor de edad y que no tiene otra cuenta. La CURP no se guarda.
export default function Registro() {
  const proveedores = useProveedores();
  const [params] = useSearchParams();
  const [tipo, setTipo] = useState(params.get('tipo') === 'institucion' ? 'institucion' : 'voluntariado');
  const [form, setForm] = useState(inicial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const esInst = tipo === 'institucion';
  const update = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };
  const updateOrg = (event) => setForm((f) => ({ ...f, org: { ...f.org, [event.target.name]: event.target.value } }));

  async function submit(event) {
    event.preventDefault(); setMessage(''); setError('');
    if (form.nombre.trim().length < 2) { setError('Escribe tu nombre completo.'); return; }
    if (!esInst && form.nombre.trim().split(/\s+/).length < 2) { setError('Escribe tu nombre y al menos un apellido.'); return; }
    if (!esInst && form.curp.trim().length !== 18) { setError('La CURP tiene 18 caracteres.'); return; }
    if (form.password.length < PASSWORD_MIN) { setError(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`); return; }
    if (form.password !== form.confirmar) { setError('Las contraseñas no coinciden.'); return; }
    if (!form.aceptaAviso) { setError('Para crear la cuenta debes aceptar el aviso de privacidad.'); return; }
    setBusy(true);
    try {
      const data = esInst
        ? await registerInstitucion({ nombre: form.nombre, correo: form.correo, password: form.password, aceptaAviso: form.aceptaAviso, institucion: form.org })
        : await register(form.nombre, form.correo, form.password, { curp: form.curp.trim().toUpperCase(), aceptaAviso: form.aceptaAviso });
      setMessage(data.message); setSent(true);
      setForm((f) => ({ ...f, password: '', confirmar: '', curp: '' }));
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function resend() {
    setBusy(true); setError('');
    try { const data = await resendVerification(form.correo); setMessage(data.message); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const largo = form.password.length;
  const local = proveedores?.correo === 'terminal';
  const avisoGoogle = params.get('aviso') === 'google_sin_cuenta';

  const lado = esInst
    ? ['Publica jornadas de alfabetización.', 'Revisa y acepta a las personas voluntarias.', 'Organiza círculos de estudio y capacitación.']
    : ['Postúlate a jornadas cerca de ti.', 'Capacítate con materiales del INEA.', 'Consulta tus avances en tu panel.'];
  return <AuthLayout titulo="Regístrate" lado={<>
    <p>{esInst ? 'Con una cuenta institucional puedes:' : 'Con tu cuenta puedes:'}</p>
    <ul>{lado.map((t) => <li key={t}>{t}</li>)}</ul>
    {esInst && <p className="auth-muted">La administración revisa cada institución antes de darle acceso.</p>}
  </>}>
    {sent ? <div className="registro-enviado" role="status">
      <span className="registro-icono"><Icon name="mail" size={28} /></span>
      <h2>{esInst ? 'Confirma tu correo y espera la autorización' : 'Revisa tu correo'}</h2>
      <p>{message}</p>
      {esInst && <p className="auth-muted">Te avisaremos por correo cuando la administración autorice la cuenta.</p>}
      {local && <p className="auth-muted">Estás en modo local: el enlace aparece en la terminal del backend.</p>}
      <button className="btn btn-outline" type="button" onClick={resend} disabled={busy}>{busy ? 'Enviando…' : 'Reenviar enlace de verificación'}</button>
      {error && <div className="auth-error" role="alert">{error}</div>}
    </div> : <form onSubmit={submit} className="auth-form" noValidate={false}>
      {avisoGoogle && <div className="auth-success" role="status">No encontramos una cuenta con ese correo de Google. Crea tu cuenta aquí: te pediremos tu edad y que aceptes el aviso de privacidad.</div>}
      <div className="p-tabs" role="tablist" aria-label="Tipo de cuenta">
        <button type="button" role="tab" aria-selected={!esInst} className={`p-tab${!esInst ? ' is-on' : ''}`} onClick={() => setTipo('voluntariado')}>Voluntariado</button>
        <button type="button" role="tab" aria-selected={esInst} className={`p-tab${esInst ? ' is-on' : ''}`} onClick={() => setTipo('institucion')}>Institución</button>
      </div>

      <label htmlFor="registro-nombre">{esInst ? 'Nombre de la persona que representa a la institución' : 'Nombre y apellidos'}</label>
      <input id="registro-nombre" name="nombre" autoComplete="name" required minLength={2} maxLength={140} value={form.nombre} onChange={update} disabled={busy} />
      <label htmlFor="registro-correo">{esInst ? 'Correo de la institución' : 'Correo electrónico'}</label>
      <input id="registro-correo" name="correo" type="email" autoComplete="email" required maxLength={254} value={form.correo} onChange={update} disabled={busy} placeholder="tu@correo.com" />
      {!esInst && <>
        <label htmlFor="registro-curp">CURP</label>
        <input id="registro-curp" name="curp" required minLength={18} maxLength={18} autoComplete="off" spellCheck={false} autoCapitalize="characters"
          className="campo-curp" value={form.curp} onChange={(e) => setForm((f) => ({ ...f, curp: e.target.value.toUpperCase().replace(/\s/g, '') }))} disabled={busy} aria-describedby="curp-ayuda" />
        <small id="curp-ayuda">Solo para confirmar que eres mayor de edad. No la guardamos. <a href="https://www.gob.mx/curp/" target="_blank" rel="noopener noreferrer">Consultar mi CURP</a></small>
      </>}

      {esInst && <fieldset className="registro-org">
        <legend>Datos de la organización</legend>
        <label htmlFor="org-nombre">Nombre oficial de la institución *</label>
        <input id="org-nombre" name="nombre" required minLength={5} maxLength={200} value={form.org.nombre} onChange={updateOrg} disabled={busy} autoComplete="organization" />
        <label htmlFor="org-tipo">Tipo de organización (opcional)</label>
        <select id="org-tipo" name="tipo" value={form.org.tipo} onChange={updateOrg} disabled={busy}>
          <option value="">Selecciona una opción</option>
          {TIPOS_ORG.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <label htmlFor="org-descripcion">Descripción y actividades que realiza *</label>
        <textarea id="org-descripcion" name="descripcion" required minLength={30} maxLength={2000} rows={4} value={form.org.descripcion} onChange={updateOrg} disabled={busy}
          aria-describedby="org-descripcion-ayuda" />
        <small id="org-descripcion-ayuda">Mínimo 30 caracteres.</small>
        <label htmlFor="org-sitio">Sitio web (opcional)</label>
        <input id="org-sitio" name="sitioWeb" type="url" maxLength={500} value={form.org.sitioWeb} onChange={updateOrg} disabled={busy} placeholder="https://ejemplo.org" />
        <label htmlFor="org-cluni">CLUNI (opcional)</label>
        <input id="org-cluni" name="cluni" maxLength={20} value={form.org.cluni} onChange={updateOrg} disabled={busy} />
        
      </fieldset>}

      <label htmlFor="registro-password">Contraseña</label>
      <CampoPassword id="registro-password" name="password" autoComplete="new-password" required minLength={PASSWORD_MIN} maxLength={128} value={form.password} onChange={update} disabled={busy} aria-describedby="pass-ayuda" />
      <small id="pass-ayuda">{largo >= PASSWORD_MIN ? 'Longitud suficiente.' : `Mínimo ${PASSWORD_MIN} caracteres (llevas ${largo}).`}</small>
      <label htmlFor="registro-confirmar">Confirmar contraseña</label>
      <CampoPassword id="registro-confirmar" name="confirmar" autoComplete="new-password" required minLength={PASSWORD_MIN} maxLength={128} value={form.confirmar} onChange={update} disabled={busy} aria-describedby="confirmar-ayuda" />
      {form.confirmar && <small id="confirmar-ayuda" className={form.confirmar === form.password ? 'ok-texto' : 'error-texto'}>{form.confirmar === form.password ? 'Las contraseñas coinciden.' : 'Las contraseñas no coinciden.'}</small>}

      <div className="registro-casillas">
        <label className="casilla"><input type="checkbox" name="aceptaAviso" checked={form.aceptaAviso} onChange={update} disabled={busy} />
          <span>Leí y acepto el <Link to="/aviso-de-privacidad" target="_blank" rel="noopener">aviso de privacidad</Link>.</span></label>
      </div>

      {error && <div className="auth-error" role="alert">{error}{/Ya existe una cuenta/.test(error) && <> <Link to="/iniciar-sesion">Iniciar sesión</Link> · <Link to="/olvide-contrasena">Recuperar contraseña</Link></>}</div>}
      <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>{busy ? 'Comprobando tu correo…' : <>{esInst ? 'Enviar registro de la institución' : 'Crear cuenta'} <Icon name="arrow" size={18} /></>}</button>
    </form>}
    <p className="auth-switch">¿Ya tienes cuenta? <Link to="/iniciar-sesion">Iniciar sesión</Link></p>
  </AuthLayout>;
}
