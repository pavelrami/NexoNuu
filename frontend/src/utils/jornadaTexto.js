// Textos que se muestran al público sobre una jornada.

// Las jornadas cargadas por el equipo aparecen organizadas por Nexo Ñuu.
export function nombreInstitucion(nombre = '') {
  return /instituci[oó]n demostrativa/i.test(nombre) ? 'Nexo Ñuu' : nombre;
}

// Quita del texto las notas internas de prueba que trae la descripción.
export function descripcionPublica(texto = '') {
  return texto
    .replace(/\s*Jornada de demostraci[oó]n creada para mostrar c[oó]mo funciona Nexo Ñuu:[^\n]*/gi, '')
    .trim();
}
