// Lectura y validación de los CSV del catálogo (municipios y variantes). Funciones puras, sin base de datos:
// el script valida TODO el archivo antes de escribir y reporta los errores por número de línea.

export const REGIONES_OAXACA = ['Cañada', 'Costa', 'Istmo de Tehuantepec', 'Mixteca', 'Papaloapan', 'Sierra Norte', 'Sierra Sur', 'Valles Centrales'];

/** CSV sencillo: separador coma, comillas dobles opcionales, fin de línea \n o \r\n, BOM opcional. */
export function leerCsv(texto) {
  const filas = [];
  let fila = [], campo = '', entreComillas = false;
  const t = String(texto).replace(/^﻿/, '');
  for (let i = 0; i < t.length; i += 1) {
    const c = t[i];
    if (entreComillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i += 1; }
      else if (c === '"') entreComillas = false;
      else campo += c;
    } else if (c === '"') entreComillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i += 1;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter((f) => !(f.length === 1 && f[0].trim() === '')); // ignora líneas vacías
}

function encabezado(filas, esperado) {
  const enc = (filas[0] || []).map((c) => c.trim().toLowerCase());
  return enc.join(',') === esperado.join(',');
}

/**
 * Columnas: clave_inegi,nombre,region,tasa
 * - clave_inegi: 5 dígitos que empiezan con 20 (Oaxaca), o vacía si aún no se tiene.
 * - tasa: porcentaje de 0 a 100 con hasta 2 decimales, o vacía si no hay dato (NO se rellena).
 */
export function validarMunicipios(texto) {
  const filas = leerCsv(texto);
  const errores = [];
  if (!encabezado(filas, ['clave_inegi', 'nombre', 'region', 'tasa'])) {
    return { ok: false, filas: [], errores: [{ linea: 1, mensaje: 'El encabezado debe ser: clave_inegi,nombre,region,tasa' }] };
  }
  const nombres = new Set(), claves = new Set(), salida = [];
  filas.slice(1).forEach((f, i) => {
    const linea = i + 2;
    if (f.length !== 4) { errores.push({ linea, mensaje: `Se esperaban 4 columnas y hay ${f.length}.` }); return; }
    const [clave, nombre, region, tasaTxt] = f.map((c) => c.trim());
    if (clave && !/^20\d{3}$/.test(clave)) errores.push({ linea, mensaje: `Clave INEGI inválida: «${clave}» (5 dígitos que empiezan con 20).` });
    if (nombre.length < 2 || nombre.length > 140) errores.push({ linea, mensaje: 'El nombre debe tener entre 2 y 140 caracteres.' });
    if (!REGIONES_OAXACA.includes(region)) errores.push({ linea, mensaje: `Región desconocida: «${region}».` });
    let tasa = null;
    if (tasaTxt !== '') {
      if (!/^\d{1,3}(\.\d{1,2})?$/.test(tasaTxt) || Number(tasaTxt) > 100) errores.push({ linea, mensaje: `Tasa inválida: «${tasaTxt}» (0 a 100, hasta 2 decimales, punto decimal).` });
      else tasa = Number(tasaTxt);
    }
    const clavNombre = nombre.toLocaleLowerCase('es');
    if (nombres.has(clavNombre)) errores.push({ linea, mensaje: `Municipio repetido: «${nombre}».` });
    if (clave && claves.has(clave)) errores.push({ linea, mensaje: `Clave repetida: «${clave}».` });
    nombres.add(clavNombre); if (clave) claves.add(clave);
    salida.push({ linea, claveInegi: clave || null, nombre, region, tasa });
  });
  if (!salida.length && !errores.length) errores.push({ linea: 2, mensaje: 'El archivo no tiene filas de datos.' });
  return { ok: errores.length === 0, filas: errores.length ? [] : salida, errores };
}

/** Columnas: lengua,variante. La lengua debe existir en el catálogo; eso lo comprueba el script. */
export function validarVariantes(texto) {
  const filas = leerCsv(texto);
  const errores = [];
  if (!encabezado(filas, ['lengua', 'variante'])) {
    return { ok: false, filas: [], errores: [{ linea: 1, mensaje: 'El encabezado debe ser: lengua,variante' }] };
  }
  const vistos = new Set(), salida = [];
  filas.slice(1).forEach((f, i) => {
    const linea = i + 2;
    if (f.length !== 2) { errores.push({ linea, mensaje: `Se esperaban 2 columnas y hay ${f.length}.` }); return; }
    const [lengua, variante] = f.map((c) => c.trim());
    if (lengua.length < 2 || lengua.length > 100) errores.push({ linea, mensaje: 'La lengua debe tener entre 2 y 100 caracteres.' });
    if (variante.length < 2 || variante.length > 140) errores.push({ linea, mensaje: 'La variante debe tener entre 2 y 140 caracteres.' });
    const clave = `${lengua}|${variante}`.toLocaleLowerCase('es');
    if (vistos.has(clave)) errores.push({ linea, mensaje: `Variante repetida: «${lengua} · ${variante}».` });
    vistos.add(clave);
    salida.push({ linea, lengua, variante });
  });
  return { ok: errores.length === 0, filas: errores.length ? [] : salida, errores };
}
