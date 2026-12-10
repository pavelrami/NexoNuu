// Textos y reglas de los círculos de estudio que se muestran en pantalla (Incremento G).
// Son una copia de backend/src/lib/circulos.js solo para AVISAR antes de enviar: el servidor decide.

export const LIMITES = {
  espanol: { totalMeses: 10, etapaMeses: 4, formacionHoras: 24, personasPorAsesor: 14 },
  bilingue: { totalMeses: 24, etapaMeses: 6, formacionHoras: 48, personasPorAsesor: 5 },
};
export const TIPO = { espanol: 'En español', bilingue: 'Bilingüe' };
export const ESTADO_CIRCULO = {
  borrador: ['Borrador', 'neutro'], en_revision: ['En revisión', 'aviso'], publicado: ['Publicado', 'ok'], en_curso: ['En curso', 'ok'],
  concluido: ['Concluido', 'neutro'], cancelado: ['Cancelado', 'alerta'],
};
export const COMPROMISO = 'Te postulas a una sola etapa. Al terminarla, decides si sigues con la siguiente.';

// Requisitos de asesor (prompt v2, tabla «Requisitos de asesor»). La institución los comprueba fuera del sistema.
export const REQUISITOS = {
  espanol: [
    ['Edad', '18 años o más'],
    ['Estudios', 'Nivel medio superior'],
    ['Lengua', 'Español'],
    ['Formación inicial', '24 horas o más (referencia)'],
    ['Personas por asesor', 'Hasta 14 (referencia)'],
  ],
  bilingue: [
    ['Edad', '18 años o más'],
    ['Estudios', 'Secundaria, para alfabetización'],
    ['Lengua', 'Conocer y usar la lengua del grupo, con su variante'],
    ['Formación inicial', '48 horas o más (referencia)'],
    ['Personas por asesor', 'Hasta 5 (referencia)'],
  ],
};

const ZONA = 'America/Mexico_City';
// Las fechas de los círculos son días (AAAA-MM-DD), sin hora: se leen a mediodía para no cambiar de día.
const comoDia = (v) => new Date(`${String(v).slice(0, 10)}T12:00:00Z`);
export const dia = (v) => (v ? comoDia(v).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA }).replace('.', '') : '—');

/** Suma meses como PostgreSQL: si el día no existe en el mes destino, usa el último. */
export function sumarMeses(fecha, meses) {
  const [a, m, d] = fecha.split('-').map(Number);
  const total = m - 1 + meses;
  const anio = a + Math.floor(total / 12), mes = ((total % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return `${anio}-${String(mes + 1).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`;
}

/** RN-20: ¿el perfil declara la lengua y la variante del grupo? En español no hay requisito de lengua originaria. */
export function esCompatible(circulo, lenguasPerfil = []) {
  if (circulo.tipo !== 'bilingue') return true;
  return lenguasPerfil.some((l) => String(l.lenguaId) === String(circulo.lengua_id) && l.varianteId != null
    && String(l.varianteId) === String(circulo.variante_id));
}

export const libresTotal = (c) => (c.etapas || []).filter((e) => e.abierta).reduce((n, e) => n + Number(e.libres || 0), 0);

/** Quita un «Etapa 1:» que la institución haya escrito al inicio del módulo, para no repetirlo en pantalla. */
export const nombreModulo = (m = '') => m.replace(/^\s*etapa\s*\d+\s*[:.\-–]\s*/i, '') || m;
