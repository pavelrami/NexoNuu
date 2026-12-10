import test from 'node:test';
import assert from 'node:assert/strict';
import { sumarMeses, fechaValida, revisarDuracionCirculo, validarEtapas, validarCirculo, transicionCirculo, decisionRevisionCirculo,
  etapaAdmite, cumpleLengua, validarDecisionAsesor, validarFormacion, validarCierreEtapa } from '../src/lib/circulos.js';

const base = { titulo: 'Círculo de estudio de prueba', descripcion: 'Círculo ficticio para comprobar las reglas de duración y etapas.',
  comunidadId: '4', tipo: 'espanol', motivoSinJornada: 'La comunidad pidió el círculo directamente a la institución.',
  inicio: '2027-01-10', fin: '2027-11-10', horario: 'Lunes y miércoles de 17:00 a 19:00', horasSemana: 4 };

test('sumarMeses se comporta como PostgreSQL (fin de mes)', () => {
  assert.equal(sumarMeses('2027-01-10', 10), '2027-11-10');
  assert.equal(sumarMeses('2027-01-31', 1), '2027-02-28');
  assert.equal(sumarMeses('2027-11-15', 24), '2029-11-15');
  assert.equal(fechaValida('2027-02-30'), false);
});

test('RN-12: se aceptan 10 meses en español y 24 en bilingüe; se rechaza un día más sin prórroga', () => {
  assert.equal(revisarDuracionCirculo({ tipo: 'espanol', inicio: '2027-01-10', fin: '2027-11-10' }).ok, true);
  const unDiaMas = revisarDuracionCirculo({ tipo: 'espanol', inicio: '2027-01-10', fin: '2027-11-11' });
  assert.equal(unDiaMas.code, 'DURACION_CIRCULO');
  assert.equal(revisarDuracionCirculo({ tipo: 'bilingue', inicio: '2027-01-10', fin: '2029-01-10' }).ok, true);
  assert.equal(revisarDuracionCirculo({ tipo: 'bilingue', inicio: '2027-01-10', fin: '2029-01-11' }).code, 'DURACION_CIRCULO');
});

test('RN-12: la prórroga bilingüe exige un motivo de 30 caracteres o más; en español no hay prórroga', () => {
  const motivo = 'El grupo necesita más tiempo por las lluvias de temporada.';
  assert.deepEqual(revisarDuracionCirculo({ tipo: 'bilingue', inicio: '2027-01-10', fin: '2029-06-10', motivoProrroga: motivo }), { ok: true, prorroga: true });
  assert.equal(revisarDuracionCirculo({ tipo: 'bilingue', inicio: '2027-01-10', fin: '2029-06-10', motivoProrroga: 'corto' }).ok, false);
  assert.equal(revisarDuracionCirculo({ tipo: 'espanol', inicio: '2027-01-10', fin: '2028-01-10', motivoProrroga: motivo }).ok, false);
});

test('RN-18: se aceptan etapas de 4 (español) y 6 meses (bilingüe); se rechazan 5 y 7', () => {
  const c = { inicio: '2027-01-01', fin: '2029-01-01' };
  assert.equal(validarEtapas([{ modulo: 'Módulo 1', inicio: '2027-01-01', fin: '2027-05-01', vacantes: 2 }], { ...c, tipo: 'espanol' }).ok, true);
  assert.equal(validarEtapas([{ modulo: 'Módulo 1', inicio: '2027-01-01', fin: '2027-06-01', vacantes: 2 }], { ...c, tipo: 'espanol' }).code, 'DURACION_ETAPA');
  assert.equal(validarEtapas([{ modulo: 'Módulo 1', inicio: '2027-01-01', fin: '2027-07-01', vacantes: 2 }], { ...c, tipo: 'bilingue' }).ok, true);
  assert.equal(validarEtapas([{ modulo: 'Módulo 1', inicio: '2027-01-01', fin: '2027-08-01', vacantes: 2 }], { ...c, tipo: 'bilingue' }).code, 'DURACION_ETAPA');
});

test('etapas en orden, sin encimarse y dentro del círculo', () => {
  const c = { tipo: 'espanol', inicio: '2027-01-01', fin: '2027-10-31' };
  const e1 = { modulo: 'Módulo 1', inicio: '2027-01-01', fin: '2027-04-30', vacantes: 2 };
  const ok = validarEtapas([e1, { modulo: 'Módulo 2', inicio: '2027-05-01', fin: '2027-08-31', vacantes: 1 }], c);
  assert.deepEqual(ok.value.map((e) => e.orden), [1, 2]);
  assert.equal(validarEtapas([e1, { modulo: 'Módulo 2', inicio: '2027-04-30', fin: '2027-08-01', vacantes: 1 }], c).code, 'ETAPAS_ENCIMADAS');
  assert.equal(validarEtapas([{ ...e1, inicio: '2026-12-31' }], c).code, 'ETAPA_FUERA_DEL_CIRCULO');
  assert.equal(validarEtapas([{ ...e1, vacantes: 0 }], c).ok, false);
});

test('Ajuste 2026-12-09: la comunidad y la jornada de origen son opcionales; RN-20: el bilingüe exige lengua y variante', () => {
  assert.equal(validarCirculo(base).ok, true);
  const sinOrigen = validarCirculo({ ...base, comunidadId: '', motivoSinJornada: '', lugar: 'Santiago Yaitepec, Oaxaca' });
  assert.equal(sinOrigen.ok, true);
  assert.equal(sinOrigen.value.comunidadId, null); assert.equal(sinOrigen.value.lugar, 'Santiago Yaitepec, Oaxaca');
  assert.equal(validarCirculo({ ...base, lugar: 'ab' }).code, 'DATOS_INVALIDOS');
  assert.equal(validarCirculo({ ...base, motivoSinJornada: '', jornadaId: '7' }).ok, true);
  assert.equal(validarCirculo({ ...base, tipo: 'bilingue', lenguaId: '2' }).code, 'LENGUA_REQUERIDA');
  assert.equal(validarCirculo({ ...base, tipo: 'bilingue', lenguaId: '2', varianteId: '5' }).ok, true);
  assert.equal(validarCirculo({ ...base, horasSemana: 3 }).ok, false);
});

test('estados: enviar a revisión exige etapas y lugar; iniciar exige un asesor activo en la etapa 1; cancelar exige motivo', () => {
  assert.equal(transicionCirculo({ estado: 'borrador', accion: 'enviar', etapas: 0, conLugar: true }).code, 'SIN_ETAPAS');
  assert.equal(transicionCirculo({ estado: 'borrador', accion: 'enviar', etapas: 1, conLugar: false }).code, 'SIN_LUGAR');
  assert.equal(transicionCirculo({ estado: 'borrador', accion: 'enviar', etapas: 1, conLugar: true }).estado, 'en_revision');
  assert.equal(transicionCirculo({ estado: 'borrador', accion: 'publicar', etapas: 1 }).ok, false, 'la institución ya no publica');
  assert.equal(transicionCirculo({ estado: 'en_revision', accion: 'cancelar', motivo: 'Motivo suficientemente largo' }).estado, 'cancelado');
  assert.equal(transicionCirculo({ estado: 'publicado', accion: 'iniciar', activosPrimeraEtapa: 0 }).code, 'SIN_ASESOR_ACTIVO');
  assert.equal(transicionCirculo({ estado: 'publicado', accion: 'iniciar', activosPrimeraEtapa: 1 }).estado, 'en_curso');
  assert.equal(transicionCirculo({ estado: 'en_curso', accion: 'concluir' }).estado, 'concluido');
  assert.equal(transicionCirculo({ estado: 'en_curso', accion: 'cancelar', motivo: 'corto' }).ok, false);
  assert.equal(transicionCirculo({ estado: 'concluido', accion: 'cancelar', motivo: 'Motivo suficientemente largo' }).ok, false);
});

test('RN-22: se admite un reemplazo con el círculo en curso mientras haya vacantes y la etapa no termine', () => {
  const etapa = { vacantes: 2, fin: '2027-05-01', cerrada_en: null };
  assert.equal(etapaAdmite({ estadoCirculo: 'en_curso', etapa, ocupadas: 1, hoy: '2027-03-01' }).ok, true);
  assert.equal(etapaAdmite({ estadoCirculo: 'en_curso', etapa, ocupadas: 2, hoy: '2027-03-01' }).code, 'SIN_VACANTES');
  assert.equal(etapaAdmite({ estadoCirculo: 'en_curso', etapa, ocupadas: 0, hoy: '2027-05-02' }).code, 'ETAPA_TERMINADA');
  assert.equal(etapaAdmite({ estadoCirculo: 'borrador', etapa, ocupadas: 0, hoy: '2027-03-01' }).code, 'CIRCULO_NO_DISPONIBLE');
});

test('RN-20: en un bilingüe la persona debe declarar esa lengua y esa variante', () => {
  const c = { tipo: 'bilingue', lenguaId: '2', varianteId: '9' };
  assert.equal(cumpleLengua(c, [{ lengua_id: '2', variante_id: '9' }]), true);
  assert.equal(cumpleLengua(c, [{ lengua_id: '2', variante_id: null }]), false, 'solo la lengua no basta');
  assert.equal(cumpleLengua(c, [{ lengua_id: '2', variante_id: '8' }]), false, 'otra variante');
  assert.equal(cumpleLengua({ tipo: 'espanol' }, []), true);
});

test('aceptar exige confirmar requisitos; la formación muestra la referencia sin bloquear', () => {
  assert.equal(validarDecisionAsesor({ estado: 'aceptada' }).code, 'REQUISITOS_NO_CONFIRMADOS');
  assert.equal(validarDecisionAsesor({ estado: 'aceptada', requisitosConfirmados: true }).ok, true);
  assert.equal(validarDecisionAsesor({ estado: 'rechazada' }).ok, true);
  assert.equal(validarFormacion(24, 'espanol').aviso, null);
  assert.match(validarFormacion(30, 'bilingue').aviso, /48 horas/);
  assert.equal(validarFormacion(0, 'espanol').ok, false);
  assert.equal(validarCierreEtapa({ personasActivas: 8, personasConcluyeron: 6 }).ok, true);
  assert.equal(validarCierreEtapa({ personasActivas: -1, personasConcluyeron: 0 }).ok, false);
});

test('revisión de la administración: aprobar publica; devolver exige observaciones y regresa a borrador', () => {
  assert.equal(decisionRevisionCirculo({ estado: 'en_revision', decision: 'aprobar' }).estado, 'publicado');
  assert.equal(decisionRevisionCirculo({ estado: 'en_revision', decision: 'devolver', motivo: 'corto' }).code, 'DATOS_INVALIDOS');
  const d = decisionRevisionCirculo({ estado: 'en_revision', decision: 'devolver', motivo: 'Corrige el horario y el lugar.' });
  assert.equal(d.estado, 'borrador'); assert.equal(d.observacion, 'Corrige el horario y el lugar.');
  assert.equal(decisionRevisionCirculo({ estado: 'publicado', decision: 'aprobar' }).code, 'ESTADO_INVALIDO');
});
