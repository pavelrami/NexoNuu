// Utilidades puras para el inicio de sesion con Google (probadas en test/googleAuth.test.js).

const EMISORES = new Set(['https://accounts.google.com', 'accounts.google.com']);

/** Lee y valida las afirmaciones de un id_token recibido directamente del endpoint de tokens de Google. */
export function leerIdToken(idToken, { clientId, ahora = Date.now() } = {}) {
  if (typeof idToken !== 'string') throw new Error('id_token ausente');
  const partes = idToken.split('.');
  if (partes.length !== 3) throw new Error('id_token mal formado');
  let datos;
  try { datos = JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8')); }
  catch { throw new Error('id_token ilegible'); }
  if (!EMISORES.has(datos.iss)) throw new Error('Emisor no valido');
  const audiencia = Array.isArray(datos.aud) ? datos.aud : [datos.aud];
  if (!clientId || !audiencia.includes(clientId)) throw new Error('Audiencia no valida');
  if (typeof datos.exp !== 'number' || datos.exp * 1000 <= ahora) throw new Error('id_token vencido');
  if (typeof datos.sub !== 'string' || !/^[0-9A-Za-z_-]{1,64}$/.test(datos.sub)) throw new Error('Identificador no valido');
  if (datos.email_verified !== true && datos.email_verified !== 'true') throw new Error('Google no ha verificado ese correo');
  if (typeof datos.email !== 'string') throw new Error('Correo ausente');
  return { sub: datos.sub, email: datos.email, name: typeof datos.name === 'string' ? datos.name : '' };
}

/** Solo rutas internas del sitio: evita redirecciones abiertas a otros dominios. */
export function rutaSegura(ruta) {
  if (typeof ruta !== 'string' || !ruta.startsWith('/') || ruta.startsWith('//') || ruta.includes('\\') || /[\r\n]/.test(ruta)) return '/mi-espacio';
  if (ruta.startsWith('/api')) return '/mi-espacio';
  return ruta.slice(0, 200);
}

/**
 * Qué hacer con una persona que regresa de Google (RN-14). Función pura, probada con dobles.
 * El acceso se revisa ANTES de modificar la cuenta: si se rechaza, no se verifica el correo,
 * no se cambia la contraseña y no se crea sesión. Google no crea cuentas nuevas: quien no
 * tiene cuenta va al registro, donde declara su edad y acepta el aviso de privacidad.
 * @param {object|null} usuario  fila de la cuenta con ese correo o ese identificador de Google
 * @param {string} sub           identificador de Google que acaba de llegar
 * @param {(u:object)=>{ok:boolean, code?:string}} revisarAcceso  normalmente decidirAcceso
 */
export function decidirGoogle({ usuario, sub, revisarAcceso }) {
  if (!usuario) return { accion: 'registro' };
  if (usuario.google_sub && usuario.google_sub !== sub) return { accion: 'rechazar', code: 'GOOGLE_OTRA_CUENTA' };
  // Google demuestra que la persona controla el correo; por eso se evalúa como verificado.
  const acceso = revisarAcceso({ ...usuario, correoVerificado: true });
  if (!acceso.ok) return { accion: 'rechazar', code: acceso.code };
  return { accion: 'entrar', verificarCorreo: !usuario.correo_verificado_en, vincular: !usuario.google_sub };
}
