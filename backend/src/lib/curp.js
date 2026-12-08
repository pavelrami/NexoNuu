// CURP del voluntariado (Incremento I). Sirve para dos cosas y NO se guarda:
//  1) comprobar que tiene el formato oficial y su dígito verificador, y calcular la edad (18 años o más);
//  2) obtener una «huella» (HMAC-SHA256 con una clave del servidor) para impedir dos cuentas con la misma CURP.
// La huella no permite recuperar la CURP sin la clave. Nexo Ñuu no consulta al RENAPO: la institución
// sigue comprobando la identificación en la entrevista (RN-19).
import { createHmac } from 'node:crypto';

const ESTADOS = 'AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE';
const FORMATO = new RegExp(`^[A-Z][AEIOUX][A-Z]{2}\\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\\d|3[01])[HMX](${ESTADOS})[B-DF-HJ-NP-TV-Z]{3}[A-Z\\d]\\d$`);
const VALORES = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';

export const normalizarCurp = (v) => (typeof v === 'string' ? v.trim().toUpperCase() : '');

/** Dígito verificador: suma de cada carácter por su peso (18 a 2); el dígito completa la decena. */
export function digitoVerificador(curp17) {
  let suma = 0;
  for (let i = 0; i < 17; i += 1) suma += VALORES.indexOf(curp17[i]) * (18 - i);
  return (10 - (suma % 10)) % 10;
}

/** Fecha de nacimiento: AAMMDD; el carácter 17 es dígito para 1900-1999 y letra para 2000 en adelante. */
export function fechaNacimiento(curp) {
  const siglo = /\d/.test(curp[16]) ? 1900 : 2000;
  const anio = siglo + Number(curp.slice(4, 6));
  const mes = Number(curp.slice(6, 8));
  const dia = Number(curp.slice(8, 10));
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  // 31 de febrero, por ejemplo, no existe.
  if (fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) return null;
  return { anio, mes, dia };
}

/** Años cumplidos a la fecha «hoy» (AAAA-MM-DD, en la hora de Oaxaca). */
export function edadCumplida({ anio, mes, dia }, hoy) {
  const [a, m, d] = hoy.split('-').map(Number);
  return a - anio - (m < mes || (m === mes && d < dia) ? 1 : 0);
}

/** Valida la CURP y la mayoría de edad. Devuelve { ok, curp } o { ok:false, message }. */
export function validarCurp(valor, hoy) {
  const curp = normalizarCurp(valor);
  if (!curp) return { ok: false, message: 'Escribe tu CURP.' };
  if (curp.length !== 18 || !FORMATO.test(curp)) return { ok: false, message: 'La CURP no tiene el formato correcto. Revisa que tenga 18 caracteres.' };
  if (digitoVerificador(curp) !== Number(curp[17])) return { ok: false, message: 'La CURP no es válida: revisa que esté bien escrita.' };
  const nacimiento = fechaNacimiento(curp);
  if (!nacimiento) return { ok: false, message: 'La fecha de nacimiento de la CURP no existe.' };
  // RN-19: es una regla del negocio, no un error de formato (422).
  if (edadCumplida(nacimiento, hoy) < 18) return { ok: false, regla: true, message: 'Para participar como voluntariado necesitas tener 18 años o más.' };
  return { ok: true, curp };
}

/** Nombre real: al menos nombre y un apellido (dos palabras de 2 letras o más). */
export function esNombreCompleto(nombre) {
  if (typeof nombre !== 'string' || nombre.trim().length > 140) return false;
  const partes = nombre.trim().split(/\s+/).filter((p) => p.replace(/[^\p{L}]/gu, '').length >= 2);
  return partes.length >= 2;
}

/** Huella que se guarda en lugar de la CURP. Misma CURP y misma clave → misma huella. */
export function huellaCurp(curp, clave) {
  if (!clave) throw new Error('Falta la clave para la huella de la CURP');
  return createHmac('sha256', clave).update(normalizarCurp(curp)).digest('hex');
}
