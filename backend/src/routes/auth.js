import { Router } from 'express';
import { pool } from '../db.js';
import { clearSessionCookie, hashPassword, makeToken, normalizeEmail, PASSWORD_MAX, PASSWORD_MIN, readCookie, sessionCookie, tokenHash, validEmail, validPassword, verifyPassword } from '../lib/security.js';
import { limitRequests, sameOriginWrite } from '../lib/limits.js';
import { sendVerificationEmail, sendPasswordResetEmail, emailConfigurado } from '../services/email.js';
import { dominioRecibeCorreo } from '../lib/emailDomain.js';
import { googleConfigurado } from './google.js';
import { AVISO_VERSION, validarAceptacionesRegistro } from '../lib/aceptaciones.js';
import { normalizeInstitutionRequest, normalizarCluni } from '../lib/institucionValidation.js';
import { accesoDe, cuentaPorCorreo, cuentaPorSesion, exigirSesion, pendientesDe, usuarioPublico } from './sesion.js';
import { esNombreCompleto, huellaCurp, validarCurp } from '../lib/curp.js';
import { hoyEnOaxaca } from './comun.js';

// Clave de la huella de la CURP (CURP_CLAVE en .env). En producción es obligatoria; en desarrollo y pruebas
// hay una clave local para no bloquear. Si cambia, las huellas anteriores dejan de coincidir.
function claveCurp() {
  if (process.env.CURP_CLAVE) return process.env.CURP_CLAVE;
  return process.env.NODE_ENV === 'production' ? null : 'clave-local-solo-para-desarrollo';
}
const curpRegistrada = { code: 'CURP_REGISTRADA', message: 'Ya existe una cuenta con esa CURP. Inicia sesión o usa “¿Olvidaste tu contraseña?”.' };
const registroNoDisponible = { code: 'REGISTRO_NO_DISPONIBLE', message: 'El registro no está disponible por ahora. Intenta más tarde.' };

/** CURP del cuerpo: valida formato y edad y devuelve la huella. Responde 400, 422 o 503 si algo falla. */
function huellaDeCurpEnviada(req, res) {
  const curp = validarCurp(req.body?.curp, hoyEnOaxaca());
  if (!curp.ok) { res.status(curp.regla ? 422 : 400).json({ code: curp.regla ? 'MENOR_DE_EDAD' : 'CURP_INVALIDA', message: curp.message }); return null; }
  const clave = claveCurp();
  if (!clave) { console.error('Falta CURP_CLAVE en el servidor'); res.status(503).json(registroNoDisponible); return null; }
  return huellaCurp(curp.curp, clave);
}

const auth = Router();
auth.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!pool) return res.status(503).json({ code: 'BASE_NO_CONFIGURADA', message: 'La base de datos no está configurada.' });
  next();
});
auth.use((req, res, next) => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? sameOriginWrite(req, res, next) : next());
const registrationLimit = limitRequests({ prefix: 'registro', max: 8, windowMs: 15 * 60_000 });
const loginLimit = limitRequests({ prefix: 'login', max: 15, windowMs: 15 * 60_000 });
const emailLimit = limitRequests({ prefix: 'correo', max: 4, windowMs: 60 * 60_000 });
const genericMessage = 'Si la cuenta puede recibir un enlace, se enviarán instrucciones de verificación.';
const correoReal = () => (process.env.EMAIL_MODE || 'console') !== 'console';
const datosInvalidos = `Indica un nombre de 2 a 140 caracteres, un correo válido y una contraseña de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres.`;
const correoRegistrado = { code: 'CORREO_REGISTRADO', message: 'Ya existe una cuenta con ese correo. Inicia sesión o usa “¿Olvidaste tu contraseña?”.' };
// En las pruebas automáticas no se consulta el DNS: el correo se confirma igual con el enlace.
const comprobarDominio = (correo) => (process.env.NODE_ENV === 'test' ? Promise.resolve({ ok: true }) : dominioRecibeCorreo(correo));
const nombreValido = (nombre) => typeof nombre === 'string' && nombre.trim().length >= 2 && nombre.trim().length <= 140;
const enviarVerificacion = async (res, correo, token, nombre, mensajeExtra = '') => {
  try {
    await sendVerificationEmail(correo, token, nombre);
    return res.status(201).json({ message: (correoReal()
      ? `Cuenta creada. Te enviamos un enlace a ${correo}: ábrelo para confirmar tu correo (revisa también la carpeta de spam).`
      : 'Cuenta creada. En modo local el enlace de verificación aparece en la terminal del backend.') + mensajeExtra, requiereVerificacion: true });
  } catch (error) {
    console.error('Error al enviar correo de verificacion:', error.message);
    return res.status(201).json({ message: `Cuenta creada, pero no se pudo enviar la verificación. Utiliza Reenviar correo cuando el servicio esté disponible.${mensajeExtra}`, requiereVerificacion: true, envioPendiente: true });
  }
};

// Qué opciones de acceso están disponibles en este servidor (sin revelar secretos).
auth.get('/proveedores', (_req, res) => {
  res.json({ google: googleConfigurado(), correo: correoReal() ? 'bandeja' : 'terminal', correoConfigurado: emailConfigurado() });
});

async function createEmailToken(client, userId) {
  const token = makeToken();
  await client.query('DELETE FROM verificaciones_correo WHERE usuario_id = $1 AND usado_en IS NULL', [userId]);
  await client.query(`INSERT INTO verificaciones_correo (usuario_id, token_hash, expira_en)
                      VALUES ($1, $2, now() + INTERVAL '24 hours')`, [userId, tokenHash(token)]);
  return token;
}

// Registro de voluntariado (RN-19, RN-27): nombre completo, CURP válida de una persona de 18 años o más
// y aviso de privacidad aceptado. La CURP no se guarda: solo su huella, para no repetir cuentas.
auth.post('/registro', registrationLimit, async (req, res) => {
  const { nombre, correo, password } = req.body || {};
  const email = normalizeEmail(correo);
  if (!esNombreCompleto(nombre) || !validEmail(email) || !validPassword(password)) {
    return res.status(400).json({ code: 'DATOS_INVALIDOS', message: `Escribe tu nombre y al menos un apellido, un correo válido y una contraseña de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres.` });
  }
  const huella = huellaDeCurpEnviada(req, res);
  if (!huella) return;
  const aceptado = validarAceptacionesRegistro(req.body, 'voluntariado');
  if (!aceptado.ok) return res.status(422).json({ code: 'ACEPTACION_REQUERIDA', message: aceptado.message });
  // Primero el duplicado: es el mensaje más útil para quien ya tiene cuenta.
  const yaExiste = await pool.query('SELECT 1 FROM usuarios WHERE lower(correo)=$1 LIMIT 1', [email]).catch(() => ({ rowCount: 0 }));
  if (yaExiste.rowCount) return res.status(409).json(correoRegistrado);
  const mismaCurp = await pool.query('SELECT 1 FROM usuarios WHERE curp_huella=$1 LIMIT 1', [huella]).catch(() => ({ rowCount: 0 }));
  if (mismaCurp.rowCount) return res.status(409).json(curpRegistrada);
  // Solo correos que existen: el dominio debe recibir correo y después se confirma el buzón con un enlace.
  const dominio = await comprobarDominio(email);
  if (!dominio.ok) {
    return res.status(400).json({ code: 'CORREO_INEXISTENTE', message: 'Ese correo no puede recibir mensajes: el dominio no existe o no tiene buzones. Revisa que esté bien escrito.' });
  }
  const client = await pool.connect().catch(() => null);
  if (!client) return res.status(503).json({ code: 'BASE_NO_DISPONIBLE', message: 'No es posible conectar a PostgreSQL.' });
  let token;
  try {
    const passwordHash = await hashPassword(password);
    await client.query('BEGIN');
    const previous = await client.query('SELECT id FROM usuarios WHERE lower(correo) = $1 LIMIT 1', [email]);
    if (previous.rowCount) { await client.query('ROLLBACK'); return res.status(409).json(correoRegistrado); }
    // La versión del aviso la pone el servidor (AVISO_VERSION), no el navegador.
    // mayor_edad_declarada_en: ahora la edad sale de la CURP, no de una casilla.
    const inserted = await client.query(`INSERT INTO usuarios (nombre, correo, password_hash, estado, tipo_registro,
        mayor_edad_declarada_en, aviso_version, aviso_aceptado_en, curp_huella)
      VALUES ($1, $2, $3, 'activo', 'voluntariado', now(), $4, now(), $5) RETURNING id`, [nombre.trim().replace(/\s+/g, ' '), email, passwordHash, AVISO_VERSION, huella]);
    const userId = inserted.rows[0].id;
    const roles = await client.query(`INSERT INTO usuario_rol (usuario_id, rol_id)
      SELECT $1, id FROM roles WHERE codigo = 'voluntario' RETURNING rol_id`, [userId]);
    if (!roles.rowCount) throw new Error('Falta aplicar la migracion 001: rol voluntario');
    token = await createEmailToken(client, userId);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') return res.status(409).json(error.constraint === 'usuarios_curp_huella_uq' ? curpRegistrada : correoRegistrado);
    console.error('Error de registro:', error.code || error.message);
    return res.status(500).json({ code: 'REGISTRO_FALLIDO', message: 'No fue posible crear la cuenta. Intenta más tarde.' });
  } finally { client.release(); }
  return enviarVerificacion(res, email, token, nombre.trim());
});

// Registro de institución (RF-23, DEC-01). Proceso separado: la cuenta nace SIN ningún rol y la
// institución queda pendiente. Nadie entra con esta cuenta hasta que la administración la autoriza.
auth.post('/registro-institucion', limitRequests({ prefix: 'registro-institucion', max: 5, windowMs: 60 * 60_000 }), async (req, res) => {
  const { nombre, correo, password } = req.body || {};
  const email = normalizeEmail(correo);
  if (!nombreValido(nombre) || !validEmail(email) || !validPassword(password)) {
    return res.status(400).json({ code: 'DATOS_INVALIDOS', message: datosInvalidos });
  }
  const org = normalizeInstitutionRequest(req.body?.institucion);
  if (!org.ok) return res.status(400).json({ code: 'DATOS_INVALIDOS', message: org.message });
  const cluni = normalizarCluni(req.body?.institucion?.cluni);
  if (!cluni.ok) return res.status(400).json({ code: 'DATOS_INVALIDOS', message: cluni.message });
  const aceptado = validarAceptacionesRegistro(req.body, 'institucion');
  if (!aceptado.ok) return res.status(422).json({ code: 'ACEPTACION_REQUERIDA', message: aceptado.message });
  const yaExiste = await pool.query('SELECT 1 FROM usuarios WHERE lower(correo)=$1 LIMIT 1', [email]).catch(() => ({ rowCount: 0 }));
  if (yaExiste.rowCount) return res.status(409).json(correoRegistrado);
  const dominio = await comprobarDominio(email);
  if (!dominio.ok) {
    return res.status(400).json({ code: 'CORREO_INEXISTENTE', message: 'Ese correo no puede recibir mensajes: el dominio no existe o no tiene buzones. Revisa que esté bien escrito.' });
  }
  const client = await pool.connect().catch(() => null);
  if (!client) return res.status(503).json({ code: 'BASE_NO_DISPONIBLE', message: 'No es posible conectar a PostgreSQL.' });
  let token;
  try {
    const passwordHash = await hashPassword(password);
    await client.query('BEGIN');
    // Bloqueos de transacción: evitan dos altas simultáneas con el mismo correo o el mismo nombre de institución.
    await client.query('SELECT pg_advisory_xact_lock(51803, hashtext($1::text))', [email]);
    await client.query('SELECT pg_advisory_xact_lock(51802, hashtext(lower($1::text)))', [org.value.nombre]);
    const previous = await client.query('SELECT id FROM usuarios WHERE lower(correo) = $1 LIMIT 1', [email]);
    if (previous.rowCount) { await client.query('ROLLBACK'); return res.status(409).json(correoRegistrado); }
    const repetida = await client.query('SELECT id FROM instituciones WHERE lower(nombre)=lower($1) LIMIT 1', [org.value.nombre]);
    if (repetida.rowCount) {
      await client.query('ROLLBACK');
      return res.status(409).json({ code: 'INSTITUCION_EXISTENTE', message: 'Ya existe una institución registrada con ese nombre. Si la representas, escribe a la administración.' });
    }
    const usuario = await client.query(`INSERT INTO usuarios (nombre, correo, password_hash, estado, tipo_registro, aviso_version, aviso_aceptado_en)
      VALUES ($1, $2, $3, 'activo', 'institucion', $4, now()) RETURNING id`, [nombre.trim(), email, passwordHash, AVISO_VERSION]);
    const { nombre: nombreOrg, tipo, descripcion, sitioWeb } = org.value;
    const institucion = await client.query(`INSERT INTO instituciones (nombre, tipo, descripcion, sitio_web, cluni, estado_verificacion)
      VALUES ($1,$2,$3,$4,$5,'pendiente') RETURNING id`, [nombreOrg, tipo, descripcion, sitioWeb, cluni.value]);
    await client.query(`INSERT INTO institucion_usuario (institucion_id, usuario_id, estado) VALUES ($1,$2,'pendiente')`,
      [institucion.rows[0].id, usuario.rows[0].id]);
    token = await createEmailToken(client, usuario.rows[0].id);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') return res.status(409).json(correoRegistrado);
    console.error('Error de registro institucional:', error.code || error.message);
    return res.status(500).json({ code: 'REGISTRO_FALLIDO', message: 'No fue posible registrar la institución. Intenta más tarde.' });
  } finally { client.release(); }
  return enviarVerificacion(res, email, token, nombre.trim(), ' Después espera la autorización de la administración: te avisaremos por correo.');
});

auth.post('/reenviar-verificacion', emailLimit, async (req, res) => {
  const email = normalizeEmail(req.body?.correo);
  if (!validEmail(email)) return res.status(400).json({ code: 'CORREO_INVALIDO', message: 'Escribe un correo válido.' });
  const client = await pool.connect();
  let token, nombreDestino;
  try {
    await client.query('BEGIN');
    const result = await client.query('SELECT id, nombre, correo, correo_verificado_en FROM usuarios WHERE correo=$1 FOR UPDATE', [email]);
    if (result.rowCount && !result.rows[0].correo_verificado_en) {
      const last = await client.query('SELECT creado_en FROM verificaciones_correo WHERE usuario_id=$1 ORDER BY creado_en DESC LIMIT 1', [result.rows[0].id]);
      if (!last.rowCount || Date.now() - new Date(last.rows[0].creado_en).getTime() > 60_000) {
        token = await createEmailToken(client, result.rows[0].id);
        nombreDestino = result.rows[0].nombre;
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error al reenviar verificacion:', error.code || error.message);
    return res.status(500).json({ code: 'CORREO_FALLIDO', message: 'No fue posible procesar la solicitud.' });
  } finally { client.release(); }
  if (token) await sendVerificationEmail(email, token, nombreDestino).catch((e) => console.error('Error de envio:', e.message));
  return res.status(202).json({ message: genericMessage });
});

auth.post('/verificar-correo', limitRequests({ prefix: 'verificar', max: 20, windowMs: 15 * 60_000 }), async (req, res) => {
  const token = req.body?.token;
  if (typeof token !== 'string' || !/^[a-zA-Z0-9_-]{43}$/.test(token)) {
    return res.status(400).json({ code: 'ENLACE_INVALIDO', message: 'Enlace inválido o incompleto.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const changed = await client.query(`UPDATE verificaciones_correo SET usado_en = now()
      WHERE token_hash = $1 AND usado_en IS NULL AND expira_en > now()
      RETURNING usuario_id`, [tokenHash(token)]);
    if (!changed.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ code: 'ENLACE_EXPIRADO', message: 'Este enlace ya fue utilizado o expiró. Solicita uno nuevo.' });
    }
    await client.query('UPDATE usuarios SET correo_verificado_en = COALESCE(correo_verificado_en, now()) WHERE id = $1', [changed.rows[0].usuario_id]);
    await client.query('DELETE FROM verificaciones_correo WHERE usuario_id = $1 AND usado_en IS NULL', [changed.rows[0].usuario_id]);
    await client.query('COMMIT');
    return res.json({ message: 'Correo verificado. Ya puedes iniciar sesión.' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error al verificar correo:', error.code || error.message);
    return res.status(500).json({ code: 'VERIFICACION_FALLIDA', message: 'No fue posible confirmar el correo.' });
  } finally { client.release(); }
});

auth.post('/login', loginLimit, async (req, res) => {
  const email = normalizeEmail(req.body?.correo);
  const password = req.body?.password;
  const incorrecto = { code: 'CREDENCIALES_INVALIDAS', message: 'Correo o contraseña incorrectos.' };
  // RNF-08: aquí no se revisa la longitud mínima, para que las contraseñas anteriores sigan funcionando.
  if (!validEmail(email) || typeof password !== 'string' || password.length > PASSWORD_MAX) return res.status(401).json(incorrecto);
  try {
    const cuenta = await cuentaPorCorreo(pool, email);
    // Con contraseña incorrecta la respuesta es siempre la misma: no revela si la cuenta existe ni su estado.
    if (!cuenta || !(await verifyPassword(password, cuenta.password_hash)) || cuenta.estado !== 'activo') return res.status(401).json(incorrecto);
    // RN-14: la misma regla que Google y /me. Si no puede entrar, no se crea sesión.
    const acceso = accesoDe(cuenta);
    if (!acceso.ok) return res.status(acceso.status).json({ code: acceso.code, message: acceso.message });
    const token = makeToken();
    await pool.query(`INSERT INTO sesiones_usuario (usuario_id, token_hash, expira_en)
      VALUES ($1, $2, now() + INTERVAL '7 days')`, [cuenta.id, tokenHash(token)]);
    res.set('Set-Cookie', sessionCookie(token));
    return res.json({ user: usuarioPublico(cuenta) });
  } catch (error) {
    console.error('Error login:', error.code || error.message);
    return res.status(500).json({ code: 'LOGIN_FALLIDO', message: 'No fue posible iniciar sesión.' });
  }
});

auth.get('/me', async (req, res) => {
  const raw = readCookie(req.get('cookie') || '');
  // Visitante sin sesión: respuesta 200 con user null (no es un error y no ensucia la consola).
  if (!raw) return res.json({ user: null, code: 'SIN_SESION' });
  try {
    const cuenta = await cuentaPorSesion(pool, raw);
    if (!cuenta) return res.json({ user: null, code: 'SIN_SESION', message: 'La sesión expiró. Vuelve a iniciar sesión.' });
    const acceso = accesoDe(cuenta);
    if (!acceso.ok) return res.json({ user: null, code: acceso.code, message: acceso.message });
    return res.json({ user: usuarioPublico(cuenta) });
  } catch (error) {
    console.error('Error consultar sesion:', error.code || error.message);
    return res.status(500).json({ code: 'CONSULTA_FALLIDA', message: 'No fue posible consultar la sesión.' });
  }
});

// Cuentas anteriores a la versión 2, o aviso nuevo: registra lo que falte aceptar (RN-19, RN-27).
// La versión del aviso la fija el servidor.
auth.post('/aceptaciones', limitRequests({ prefix: 'aceptaciones', max: 20, windowMs: 15 * 60_000 }), exigirSesion(), async (req, res) => {
  const faltan = pendientesDe(req.cuenta);
  if (faltan.completas) return res.json({ message: 'Ya tienes todo aceptado.', user: usuarioPublico(req.cuenta) });
  if (faltan.aviso && req.body?.aceptaAviso !== true) return res.status(422).json({ code: 'ACEPTACION_REQUERIDA', message: 'Marca la casilla del aviso de privacidad.' });
  // Cuentas de voluntariado sin edad comprobada (por ejemplo, creadas con Google): piden la CURP.
  let huella = null;
  if (faltan.edad) { huella = huellaDeCurpEnviada(req, res); if (!huella) return; }
  try {
    await pool.query(`UPDATE usuarios SET
        aviso_version = CASE WHEN $2 THEN $3 ELSE aviso_version END,
        aviso_aceptado_en = CASE WHEN $2 THEN now() ELSE aviso_aceptado_en END,
        mayor_edad_declarada_en = CASE WHEN $4 THEN now() ELSE mayor_edad_declarada_en END,
        curp_huella = COALESCE($5, curp_huella)
      WHERE id=$1`, [req.cuenta.id, faltan.aviso, AVISO_VERSION, faltan.edad, huella]);
    const cuenta = await cuentaPorSesion(pool, readCookie(req.get('cookie') || ''));
    return res.json({ message: 'Gracias. Quedó registrado.', user: usuarioPublico(cuenta) });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json(curpRegistrada);
    console.error('Error aceptaciones:', error.code || error.message);
    return res.status(500).json({ code: 'ACEPTACION_FALLIDA', message: 'No fue posible guardar la aceptación.' });
  }
});

auth.post('/logout', async (req, res) => {
  const raw = readCookie(req.get('cookie') || '');
  try {
    if (raw && /^[A-Za-z0-9_-]{43}$/.test(raw)) {
      await pool.query('UPDATE sesiones_usuario SET revocado_en=now() WHERE token_hash=$1 AND revocado_en IS NULL', [tokenHash(raw)]);
    }
  } catch (error) {
    console.error('Error logout:', error.code || error.message);
    return res.status(500).json({ code: 'SALIDA_FALLIDA', message: 'No fue posible finalizar la sesión.' });
  }
  res.set('Set-Cookie', clearSessionCookie());
  return res.json({ message: 'Sesión cerrada.' });
});


// Respuesta generica para no revelar si existe una cuenta.
const recoveryMessage = 'Si existe una cuenta verificada con ese correo, recibirás un enlace para crear una nueva contraseña. Revisa tu bandeja y la carpeta de spam.';
auth.post('/solicitar-recuperacion', limitRequests({ prefix: 'recuperar', max: 4, windowMs: 60 * 60_000 }), async (req, res) => {
  const email = normalizeEmail(req.body?.correo);
  if (!validEmail(email)) return res.status(400).json({ code: 'CORREO_INVALIDO', message: 'Escribe un correo válido.' });
  const client = await pool.connect();
  let token, nombreDestino;
  try {
    await client.query('BEGIN');
    const found = await client.query(`SELECT id, nombre FROM usuarios
      WHERE correo=$1 AND estado='activo' AND correo_verificado_en IS NOT NULL
      FOR UPDATE`, [email]);
    if (found.rowCount) {
      const userId = found.rows[0].id;
      nombreDestino = found.rows[0].nombre;
      const previous = await client.query(`SELECT creado_en FROM recuperaciones_password
        WHERE usuario_id=$1 ORDER BY creado_en DESC LIMIT 1`, [userId]);
      // No generar varios tokens durante el mismo minuto.
      if (!previous.rowCount || Date.now() - new Date(previous.rows[0].creado_en).getTime() > 60_000) {
        token = makeToken();
        await client.query('DELETE FROM recuperaciones_password WHERE usuario_id=$1 AND usado_en IS NULL', [userId]);
        await client.query(`INSERT INTO recuperaciones_password (usuario_id, token_hash, expira_en)
          VALUES ($1, $2, now() + INTERVAL '30 minutes')`, [userId, tokenHash(token)]);
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error de solicitud de recuperacion:', error.code || error.message);
    return res.status(500).json({ code: 'RECUPERACION_FALLIDA', message: 'No fue posible procesar la solicitud.' });
  } finally { client.release(); }
  if (token) await sendPasswordResetEmail(email, token, nombreDestino).catch(e => console.error('No pudo enviarse la recuperacion:', e.message));
  return res.status(202).json({ message: recoveryMessage });
});

auth.post('/restablecer-contrasena', limitRequests({ prefix: 'restablecer', max: 10, windowMs: 15 * 60_000 }), async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token) || !validPassword(password)) {
    return res.status(400).json({ code: 'DATOS_INVALIDOS', message: `Enlace inválido o contraseña inválida (${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres).` });
  }
  const passwordHash = await hashPassword(password);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`SELECT r.id, r.usuario_id FROM recuperaciones_password r
      INNER JOIN usuarios u ON u.id=r.usuario_id
      WHERE r.token_hash=$1 AND r.usado_en IS NULL AND r.expira_en > now()
        AND u.estado='activo' AND u.correo_verificado_en IS NOT NULL
      FOR UPDATE OF r`, [tokenHash(token)]);
    if (!result.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ code: 'ENLACE_EXPIRADO', message: 'Este enlace ya se utilizó o expiró. Solicita otro.' });
    }
    const { id, usuario_id } = result.rows[0];
    await client.query('UPDATE usuarios SET password_hash=$1 WHERE id=$2', [passwordHash, usuario_id]);
    await client.query('UPDATE recuperaciones_password SET usado_en=now() WHERE id=$1', [id]);
    await client.query('DELETE FROM recuperaciones_password WHERE usuario_id=$1 AND usado_en IS NULL', [usuario_id]);
    await client.query('UPDATE sesiones_usuario SET revocado_en=now() WHERE usuario_id=$1 AND revocado_en IS NULL', [usuario_id]);
    await client.query('COMMIT');
    res.set('Set-Cookie', clearSessionCookie());
    return res.json({ message: 'Contraseña actualizada. Inicia sesión con tu nueva contraseña.' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error al restablecer contrasena:', error.code || error.message);
    return res.status(500).json({ code: 'RESTABLECIMIENTO_FALLIDO', message: 'No fue posible actualizar la contrasena.' });
  } finally { client.release(); }
});

export default auth;
