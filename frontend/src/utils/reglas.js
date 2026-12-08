// Reglas que el navegador muestra ANTES de enviar un formulario. El servidor las vuelve a comprobar:
// estos valores solo ayudan a la persona; el permiso y la validación reales están en el backend.
export const PASSWORD_MIN = 15; // RNF-08 (NIST SP 800-63B-4)
export const AVISO_VERSION = '2026-12-08.2'; // Debe coincidir con backend/src/lib/aceptaciones.js
