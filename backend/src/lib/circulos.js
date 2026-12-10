// Reglas de los círculos de estudio y sus asesores (DEC-06, DEC-07). Funciones puras: sin base de datos.
// La jornada encuentra e invita; el círculo enseña. La LENGUA DEL GRUPO decide si es en español o bilingüe.
//
//   Tipo       Cada etapa (RN-18)   Total (RN-12)
//   espanol    hasta 4 meses        hasta 10 meses
//   bilingue   hasta 6 meses        hasta 24 meses; más solo con prórroga justificada (30+ caracteres)
//
// La base de datos repite estas reglas con CHECK (migración 012): si la ruta fallara, la base las detiene.

// Fuente de personasPorAsesor y etapaMeses: Reglas de Operación del Programa Educación para Adultos (INEA) 2025,
// DOF 14/02/2025, anexo de apoyos económicos (p. 121-122): en alfabetización en español el apoyo por persona
// educanda se paga "del educando 1 al 14" si se alfabetiza en no más de 4 meses; en bilingüe, "del educando 1 al 5"
// en no más de 6 meses. Las RO NO fijan cuántas personas asesoras tiene un círculo: eso lo decide la institución.
export const LIMITES = {
  espanol: { totalMeses: 10, etapaMeses: 4, formacionHoras: 24, personasPorAsesor: 14 },
  bilingue: { totalMeses: 24, etapaMeses: 6, formacionHoras: 48, personasPorAsesor: 5 },
};
export const ETAPAS_MAX = 12;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const idValido = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? ''));
const err = (status, code, message) => ({ ok: false, status, code, message });

/** ¿Es una fecha real con formato AAAA-MM-DD? (rechaza 2026-02-30). */
export function fechaValida(v) {
  if (typeof v !== 'string' || !FECHA.test(v)) return false;
  const [a, m, d] = v.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/** Suma meses como PostgreSQL (`fecha + INTERVAL 'n months'`): si el día no existe, usa el último del mes. */
export function sumarMeses(fecha, meses) {
  const [a, m, d] = fecha.split('-').map(Number);
  const total = m - 1 + meses;
  const anio = a + Math.floor(total / 12), mes = ((total % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return `${anio}-${String(mes + 1).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`;
}

/** RN-12: duración total del círculo. Devuelve { ok } o el error 422. */
export function revisarDuracionCirculo({ tipo, inicio, fin, motivoProrroga }) {
  if (!(fin > inicio)) return err(400, 'DATOS_INVALIDOS', 'La fecha de término debe ser posterior al inicio.');
  const limite = sumarMeses(inicio, LIMITES[tipo].totalMeses);
  if (fin <= limite) return { ok: true };
  if (tipo === 'bilingue' && texto(motivoProrroga).length >= 30) return { ok: true, prorroga: true };
  return err(422, 'DURACION_CIRCULO', tipo === 'bilingue'
    ? 'Un círculo bilingüe dura hasta 24 meses. Para más tiempo escribe el motivo de la prórroga (30 caracteres o más).'
    : 'Un círculo en español dura hasta 10 meses.');
}

/**
 * RN-18 y orden de las etapas: cada etapa dura hasta 4 meses (español) o 6 (bilingüe), van en orden,
 * no se enciman y quedan dentro de las fechas del círculo. El orden lo da la posición en la lista.
 */
export function validarEtapas(lista, { tipo, inicio, fin }) {
  if (lista === undefined || lista === null) return { ok: true, value: [] };
  if (!Array.isArray(lista)) return err(400, 'DATOS_INVALIDOS', 'Las etapas deben enviarse como una lista.');
  if (lista.length > ETAPAS_MAX) return err(400, 'DATOS_INVALIDOS', `Indica como máximo ${ETAPAS_MAX} etapas.`);
  const value = [];
  for (const [i, e] of lista.entries()) {
    const n = i + 1;
    const modulo = texto(e?.modulo);
    if (modulo.length < 3 || modulo.length > 200) return err(400, 'DATOS_INVALIDOS', `Etapa ${n}: escribe el módulo o contenido (3 a 200 caracteres).`);
    if (!fechaValida(e?.inicio) || !fechaValida(e?.fin) || !(e.fin > e.inicio)) return err(400, 'DATOS_INVALIDOS', `Etapa ${n}: revisa las fechas.`);
    if (!Number.isInteger(e.vacantes) || e.vacantes < 1 || e.vacantes > 50) return err(400, 'DATOS_INVALIDOS', `Etapa ${n}: las vacantes van de 1 a 50.`);
    if (e.fin > sumarMeses(e.inicio, LIMITES[tipo].etapaMeses)) {
      return err(422, 'DURACION_ETAPA', `Etapa ${n}: cada etapa dura hasta ${LIMITES[tipo].etapaMeses} meses en un círculo ${tipo === 'bilingue' ? 'bilingüe' : 'en español'}.`);
    }
    if (e.inicio < inicio || e.fin > fin) return err(422, 'ETAPA_FUERA_DEL_CIRCULO', `Etapa ${n}: debe quedar dentro de las fechas del círculo.`);
    if (i > 0 && !(e.inicio > value[i - 1].fin)) return err(422, 'ETAPAS_ENCIMADAS', `Etapa ${n}: debe empezar después de que termine la etapa ${i}.`);
    value.push({ orden: n, modulo, inicio: e.inicio, fin: e.fin, vacantes: e.vacantes });
  }
  return { ok: true, value };
}

/** Valida el formulario completo del círculo (con sus etapas). La ruta comprueba lo que requiere la base. */
export function validarCirculo(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return err(400, 'DATOS_INVALIDOS', 'Formulario inválido.');
  const titulo = texto(body.titulo), descripcion = texto(body.descripcion), horario = texto(body.horario);
  if (titulo.length < 8 || titulo.length > 220) return err(400, 'DATOS_INVALIDOS', 'El título debe tener entre 8 y 220 caracteres.');
  if (descripcion.length < 30 || descripcion.length > 2000) return err(400, 'DATOS_INVALIDOS', 'La descripción debe tener entre 30 y 2000 caracteres.');
  // Ajuste del 2026-12-09: la comunidad y la jornada de origen ya no se piden (el lugar se marca en el mapa).
  // Si llegan (círculos anteriores o formularios viejos), se validan y se guardan.
  const comunidadId = body.comunidadId ? String(body.comunidadId) : null;
  if (comunidadId && !idValido(comunidadId)) return err(400, 'DATOS_INVALIDOS', 'Comunidad inválida.');
  const lugar = texto(body.lugar);
  if (lugar && (lugar.length < 3 || lugar.length > 200)) return err(400, 'DATOS_INVALIDOS', 'La localidad y el municipio van de 3 a 200 caracteres.');
  if (!['espanol', 'bilingue'].includes(body.tipo)) return err(400, 'DATOS_INVALIDOS', 'Indica si el círculo es en español o bilingüe.');
  const tipo = body.tipo;
  const jornadaId = body.jornadaId ? String(body.jornadaId) : null;
  if (jornadaId && !idValido(jornadaId)) return err(400, 'DATOS_INVALIDOS', 'Jornada de origen inválida.');
  const motivoSinJornada = jornadaId ? null : texto(body.motivoSinJornada).slice(0, 1000);
  // RN-20: el círculo bilingüe exige lengua y variante.
  let lenguaId = null, varianteId = null;
  if (tipo === 'bilingue') {
    if (!idValido(body.lenguaId) || !idValido(body.varianteId)) return err(422, 'LENGUA_REQUERIDA', 'Un círculo bilingüe necesita la lengua y la variante del grupo.');
    lenguaId = String(body.lenguaId); varianteId = String(body.varianteId);
  }
  if (!fechaValida(body.inicio) || !fechaValida(body.fin)) return err(400, 'DATOS_INVALIDOS', 'Indica las fechas de inicio y término (AAAA-MM-DD).');
  const motivoProrroga = tipo === 'bilingue' && texto(body.motivoProrroga) ? texto(body.motivoProrroga) : null;
  if (motivoProrroga && motivoProrroga.length > 1000) return err(400, 'DATOS_INVALIDOS', 'El motivo de la prórroga admite hasta 1000 caracteres.');
  const duracion = revisarDuracionCirculo({ tipo, inicio: body.inicio, fin: body.fin, motivoProrroga });
  if (!duracion.ok) return duracion;
  if (horario.length < 5 || horario.length > 200) return err(400, 'DATOS_INVALIDOS', 'Escribe los días y el horario (5 a 200 caracteres).');
  const horasSemana = Number(body.horasSemana);
  if (!Number.isFinite(horasSemana) || horasSemana < 4 || horasSemana > 40 || Math.round(horasSemana * 10) !== horasSemana * 10) {
    return err(400, 'DATOS_INVALIDOS', 'Las horas por semana van de 4 a 40.');
  }
  const apoyoOfrecido = body.apoyoOfrecido === true;
  const apoyoDetalle = apoyoOfrecido ? texto(body.apoyoDetalle).slice(0, 300) || null : null;
  const etapas = validarEtapas(body.etapas, { tipo, inicio: body.inicio, fin: body.fin });
  if (!etapas.ok) return etapas;
  return { ok: true, value: { titulo, descripcion, comunidadId, lugar: lugar || null, tipo, jornadaId, motivoSinJornada: motivoSinJornada || null,
    lenguaId, varianteId, inicio: body.inicio, fin: body.fin, motivoProrroga: duracion.prorroga ? motivoProrroga : null,
    horario, horasSemana, apoyoOfrecido, apoyoDetalle, etapas: etapas.value } };
}

/**
 * Cambios de estado que hace la institución: borrador → en_revision (la administración publica) → en_curso → concluido;
 * cancelar antes de concluir. `etapas` = número de etapas; `conLugar` = tiene punto en el mapa y localidad;
 * `activosPrimeraEtapa` = asesores activos en la etapa 1.
 */
export function transicionCirculo({ estado, accion, etapas = 0, conLugar = false, activosPrimeraEtapa = 0, motivo = '' }) {
  const m = texto(motivo);
  if (accion === 'enviar') {
    if (estado !== 'borrador') return err(409, 'ESTADO_INVALIDO', 'Solo se envía a revisión un borrador.');
    if (etapas < 1) return err(409, 'SIN_ETAPAS', 'Agrega al menos una etapa antes de enviarlo a revisión.');
    if (!conLugar) return err(409, 'SIN_LUGAR', 'Marca el lugar en el mapa y escribe la localidad antes de enviarlo a revisión.');
    return { ok: true, estado: 'en_revision' };
  }
  if (accion === 'iniciar') {
    if (estado !== 'publicado') return err(409, 'ESTADO_INVALIDO', 'Solo se inicia un círculo publicado.');
    if (activosPrimeraEtapa < 1) return err(409, 'SIN_ASESOR_ACTIVO', 'Para iniciar hace falta al menos una persona asesora activa (con formación confirmada) en la primera etapa.');
    return { ok: true, estado: 'en_curso' };
  }
  if (accion === 'concluir') {
    if (estado !== 'en_curso') return err(409, 'ESTADO_INVALIDO', 'Solo se concluye un círculo en curso.');
    return { ok: true, estado: 'concluido' };
  }
  if (accion === 'cancelar') {
    if (!['borrador', 'en_revision', 'publicado', 'en_curso'].includes(estado)) return err(409, 'ESTADO_INVALIDO', 'Este círculo ya concluyó o fue cancelado.');
    if (m.length < 12 || m.length > 1000) return err(400, 'DATOS_INVALIDOS', 'Escribe el motivo de la cancelación (12 a 1000 caracteres).');
    return { ok: true, estado: 'cancelado', motivo: m };
  }
  return err(400, 'DATOS_INVALIDOS', 'Acción no permitida.');
}

/** Estados que ocupan vacante (RN-22). */
export const OCUPAN_VACANTE = ['aceptada', 'activa'];

/**
 * ¿Se admite (o se acepta) una postulación para esta etapa? RN-22: mientras haya vacantes y la etapa no
 * haya terminado, aunque el círculo ya esté en curso. `hoy` en formato AAAA-MM-DD.
 */
export function etapaAdmite({ estadoCirculo, etapa, ocupadas, hoy }) {
  if (!['publicado', 'en_curso'].includes(estadoCirculo)) return err(409, 'CIRCULO_NO_DISPONIBLE', 'Este círculo no recibe postulaciones.');
  if (etapa.cerrada_en || etapa.fin < hoy) return err(409, 'ETAPA_TERMINADA', 'Esta etapa ya terminó.');
  if (ocupadas >= etapa.vacantes) return err(409, 'SIN_VACANTES', 'Esta etapa ya no tiene vacantes.');
  return { ok: true };
}

/** RN-20: en un círculo bilingüe la persona debe declarar ESA lengua y ESA variante. Declarar solo la lengua no basta. */
export function cumpleLengua({ tipo, lenguaId, varianteId }, lenguasPerfil = []) {
  if (tipo !== 'bilingue') return true;
  return lenguasPerfil.some((l) => String(l.lengua_id) === String(lenguaId) && l.variante_id != null && String(l.variante_id) === String(varianteId));
}

/** Decisión sobre una postulación de asesor: aceptar exige confirmar edad, estudios y lengua. */
export function validarDecisionAsesor(body) {
  const estado = body?.estado;
  if (!['aceptada', 'rechazada'].includes(estado)) return err(400, 'DATOS_INVALIDOS', 'Indica si aceptas o rechazas la postulación.');
  if (estado === 'aceptada' && body.requisitosConfirmados !== true) {
    return err(422, 'REQUISITOS_NO_CONFIRMADOS', 'Antes de aceptar confirma que comprobaste la edad, los estudios y la lengua de la persona.');
  }
  return { ok: true, estado };
}

/** RN-21: horas de formación inicial confirmadas. Las horas de referencia se muestran, no bloquean. */
export function validarFormacion(horas, tipo) {
  if (!Number.isInteger(horas) || horas < 1 || horas > 500) return err(400, 'DATOS_INVALIDOS', 'Indica las horas de formación inicial (1 a 500).');
  const referencia = LIMITES[tipo].formacionHoras;
  return { ok: true, horas, aviso: horas < referencia ? `La referencia para un círculo ${tipo === 'bilingue' ? 'bilingüe' : 'en español'} es de ${referencia} horas o más.` : null };
}

/** Al cerrar una etapa: totales sin nombres (RF-26). */
export function validarCierreEtapa(body) {
  const a = body?.personasActivas, c = body?.personasConcluyeron;
  const ok = (v) => Number.isInteger(v) && v >= 0 && v <= 100000;
  if (!ok(a) || !ok(c)) return err(400, 'DATOS_INVALIDOS', 'Indica cuántas personas siguen activas y cuántas concluyeron (enteros de 0 o más).');
  return { ok: true, personasActivas: a, personasConcluyeron: c };
}

/**
 * Revisión de la administración (ajuste del 2026-12-09): un círculo `en_revision` se publica o vuelve a borrador
 * con observaciones (12 a 1000 caracteres) para que la institución lo corrija.
 */
export function decisionRevisionCirculo({ estado, decision, motivo = '' }) {
  if (estado !== 'en_revision') return err(409, 'ESTADO_INVALIDO', 'Este círculo ya no está en revisión.');
  if (decision === 'aprobar') return { ok: true, estado: 'publicado', observacion: null };
  if (decision === 'devolver') {
    const m = texto(motivo);
    if (m.length < 12 || m.length > 1000) return err(400, 'DATOS_INVALIDOS', 'Escribe qué debe corregir la institución (12 a 1000 caracteres).');
    return { ok: true, estado: 'borrador', observacion: m };
  }
  return err(400, 'DATOS_INVALIDOS', 'Decisión no permitida.');
}
