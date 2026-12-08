// Declaración de mayoría de edad y aceptación del aviso de privacidad (DEC-02, RN-19, RN-27).
// El servidor decide la versión vigente del aviso: nunca confía en la que mande el navegador.
// Al cambiar el texto del aviso se cambia esta versión y el sistema vuelve a pedir la aceptación.
// 2026-12-08.2: se agregan los videos de YouTube (Incremento H), las evaluaciones y los círculos de estudio.
// 2026-12-08.3: el voluntariado da su CURP al registrarse; solo se guarda una huella (Incremento I).
export const AVISO_VERSION = '2026-12-08.3';

/** Lo que falta aceptar. La edad solo se pide al voluntariado; las instituciones solo aceptan el aviso. */
export function aceptacionesPendientes({ roles = [], tipoRegistro = 'voluntariado', avisoVersion = null, mayorEdadEn = null } = {}) {
  const pideEdad = tipoRegistro !== 'institucion' && (roles.length === 0 || roles.includes('voluntario'));
  const aviso = avisoVersion !== AVISO_VERSION;
  const edad = pideEdad && !mayorEdadEn;
  return { aviso, edad, completas: !aviso && !edad };
}

/** Registro: la casilla del aviso debe llegar marcada (true estricto, no "true" ni 1).
 *  Incremento I: la mayoría de edad del voluntariado ya no es una casilla; se calcula con la CURP (lib/curp.js). */
export function validarAceptacionesRegistro(body) {
  if (body?.aceptaAviso !== true) return { ok: false, message: 'Para crear la cuenta debes aceptar el aviso de privacidad.' };
  return { ok: true };
}
