// Decide si una cuenta puede entrar (RN-14 y RN-16). Función pura: no consulta la base de datos.
// Se usa en el inicio de sesión con contraseña, en Google y en /api/auth/me, para que las tres
// puertas apliquen exactamente la misma regla. Fuente: denegar por defecto (OWASP, s. f.).

export const ROLES_CON_ACCESO = new Set(['voluntario', 'representante', 'administrador', 'revisor_contenido']);

const RESPUESTAS = {
  CUENTA_BLOQUEADA: 'Tu cuenta está bloqueada. Escribe a la administración de Nexo Ñuu.',
  CORREO_PENDIENTE: 'Verifica tu correo electrónico antes de entrar.',
  INSTITUCION_EN_REVISION: 'Tu solicitud está en revisión. Te avisaremos por correo cuando la administración la autorice.',
  INSTITUCION_SIN_ACCESO: 'La cuenta de esta institución no tiene acceso. Si crees que es un error, escribe a la administración.',
  CUENTA_SIN_ROL: 'Tu cuenta no tiene permisos para entrar. Escribe a la administración de Nexo Ñuu.',
};

const negar = (code) => ({ ok: false, status: 403, code, message: RESPUESTAS[code] });

/**
 * @param {object} cuenta
 * @param {string} cuenta.estado            'activo' o 'bloqueado'
 * @param {boolean} cuenta.correoVerificado
 * @param {string[]} cuenta.roles           códigos de rol asignados
 * @param {string} cuenta.tipoRegistro      'voluntariado' o 'institucion'
 * @param {{vinculo:string, verificacion:string}[]} cuenta.vinculos  relación con instituciones
 */
export function decidirAcceso({ estado, correoVerificado, roles = [], tipoRegistro = 'voluntariado', vinculos = [] } = {}) {
  if (estado !== 'activo') return negar('CUENTA_BLOQUEADA');
  if (!correoVerificado) return negar('CORREO_PENDIENTE');
  if (roles.some((r) => ROLES_CON_ACCESO.has(r))) return { ok: true };
  if (tipoRegistro === 'institucion') {
    const enRevision = vinculos.some((v) => v.vinculo === 'pendiente' && v.verificacion === 'pendiente');
    return negar(enRevision ? 'INSTITUCION_EN_REVISION' : 'INSTITUCION_SIN_ACCESO');
  }
  return negar('CUENTA_SIN_ROL');
}

// Código corto que viaja en la URL cuando Google rechaza el acceso (no lleva datos personales).
export const ERROR_GOOGLE = {
  CUENTA_BLOQUEADA: 'cuenta_bloqueada',
  CORREO_PENDIENTE: 'correo_pendiente',
  INSTITUCION_EN_REVISION: 'institucion_en_revision',
  INSTITUCION_SIN_ACCESO: 'institucion_sin_acceso',
  CUENTA_SIN_ROL: 'cuenta_sin_rol',
};
