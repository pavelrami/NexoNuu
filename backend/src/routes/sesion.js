// Lectura de la cuenta y de la sesión, compartida por las rutas para no copiar la misma consulta.
// La regla de quién puede entrar está en lib/accesoCuenta.js; aquí solo se consulta la base.
import { pool } from '../db.js';
import { readCookie, tokenHash } from '../lib/security.js';
import { decidirAcceso } from '../lib/accesoCuenta.js';
import { aceptacionesPendientes } from '../lib/aceptaciones.js';

const COLUMNAS = `u.id, u.nombre, u.correo, u.estado, u.password_hash, u.correo_verificado_en, u.telefono_verificado_en,
  u.tipo_registro, u.aviso_version, u.aviso_aceptado_en, u.mayor_edad_declarada_en, u.google_sub,
  COALESCE((SELECT array_agg(r.codigo ORDER BY r.codigo) FROM usuario_rol ur JOIN roles r ON r.id=ur.rol_id
    WHERE ur.usuario_id=u.id), '{}') AS roles,
  COALESCE((SELECT json_agg(json_build_object('vinculo', iu.estado, 'verificacion', i.estado_verificacion))
    FROM institucion_usuario iu JOIN instituciones i ON i.id=iu.institucion_id WHERE iu.usuario_id=u.id), '[]'::json) AS vinculos`;

export const tokenValido = (raw) => typeof raw === 'string' && /^[A-Za-z0-9_-]{43}$/.test(raw);

/** Cuenta por correo (inicio de sesión). `db` puede ser el pool o un cliente dentro de una transacción. */
export async function cuentaPorCorreo(db, correo, { bloquear = false } = {}) {
  const r = await db.query(`SELECT ${COLUMNAS} FROM usuarios u WHERE lower(u.correo)=$1 LIMIT 1${bloquear ? ' FOR UPDATE OF u' : ''}`, [correo]);
  return r.rows[0] || null;
}

/** Cuenta dueña de una sesión vigente, o null. */
export async function cuentaPorSesion(db, raw) {
  if (!tokenValido(raw)) return null;
  const r = await db.query(`SELECT ${COLUMNAS} FROM sesiones_usuario s JOIN usuarios u ON u.id=s.usuario_id
    WHERE s.token_hash=$1 AND s.revocado_en IS NULL AND s.expira_en > now()`, [tokenHash(raw)]);
  return r.rows[0] || null;
}

/** Aplica la regla única de acceso a una fila de la base. */
export function accesoDe(cuenta) {
  return decidirAcceso({
    estado: cuenta.estado,
    correoVerificado: Boolean(cuenta.correoVerificado ?? cuenta.correo_verificado_en),
    roles: cuenta.roles || [],
    tipoRegistro: cuenta.tipo_registro,
    vinculos: cuenta.vinculos || [],
  });
}

export function pendientesDe(cuenta) {
  return aceptacionesPendientes({ roles: cuenta.roles || [], tipoRegistro: cuenta.tipo_registro,
    avisoVersion: cuenta.aviso_version, mayorEdadEn: cuenta.mayor_edad_declarada_en });
}

/** Lo que el navegador puede saber de la cuenta (sin hash, sin vínculos internos). */
export function usuarioPublico(cuenta) {
  const p = pendientesDe(cuenta);
  return {
    id: cuenta.id, nombre: cuenta.nombre, correo: cuenta.correo, roles: cuenta.roles || [],
    tipoRegistro: cuenta.tipo_registro, telefonoVerificado: Boolean(cuenta.telefono_verificado_en),
    aceptaciones: { avisoPendiente: p.aviso, edadPendiente: p.edad, completas: p.completas },
  };
}

/**
 * Middleware: exige una sesión vigente de una cuenta con acceso (RN-14). Si se indica `rol`,
 * también exige ese rol. Deja la cuenta en req.cuenta.
 */
export function exigirSesion({ rol = null } = {}) {
  return async (req, res, next) => {
    const raw = readCookie(req.get('cookie') || '');
    if (!tokenValido(raw)) return res.status(401).json({ code: 'SIN_SESION', message: 'Inicia sesión para continuar.' });
    try {
      const cuenta = await cuentaPorSesion(pool, raw);
      if (!cuenta) return res.status(401).json({ code: 'SIN_SESION', message: 'La sesión expiró. Vuelve a iniciar sesión.' });
      const acceso = accesoDe(cuenta);
      if (!acceso.ok) return res.status(acceso.status).json({ code: acceso.code, message: acceso.message });
      if (rol && !cuenta.roles.includes(rol)) return res.status(403).json({ code: 'SIN_PERMISO', message: 'Tu cuenta no tiene permiso para esta acción.' });
      req.cuenta = cuenta;
      return next();
    } catch (error) {
      console.error('Error al validar la sesion:', error.code || error.message);
      return res.status(500).json({ code: 'SESION_FALLIDA', message: 'No se pudo validar tu sesión.' });
    }
  };
}
