import test from 'node:test';
import assert from 'node:assert/strict';
import { youtubeId, urlReproductor } from '../src/lib/youtube.js';
import { validarContenido, decisionRevision, puedeRevisar, edicionContenido, validarCapacitacion, contenidoUsable,
  avance, validarEvaluacion, puedeEvaluar, resumenParaInstitucion } from '../src/lib/capacitacion.js';

const ID = 'Ab3_-xY9zQ1'; // identificador ficticio con el formato válido (11 caracteres)

test('RN-23: se aceptan los tres formatos de YouTube, con o sin www, y solo se guarda el identificador', () => {
  for (const url of [`https://www.youtube.com/watch?v=${ID}`, `https://youtube.com/watch?v=${ID}&t=30`, `https://youtu.be/${ID}`,
    `https://www.youtube.com/embed/${ID}`, `https://youtube.com/embed/${ID}`]) {
    assert.deepEqual(youtubeId(url), { ok: true, id: ID }, url);
  }
  assert.equal(urlReproductor(ID), `https://www.youtube-nocookie.com/embed/${ID}`);
});

test('RN-23: se rechazan otros dominios, javascript:, usuario en la URL, http e identificadores largos', () => {
  for (const url of [`https://youtube.com.malo.mx/watch?v=${ID}`, `https://malo.mx/?u=https://youtu.be/${ID}`, 'javascript:alert(1)',
    `https://usuario@www.youtube.com/watch?v=${ID}`, `https://www.youtube.com:8443/watch?v=${ID}`, `http://www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}x`, `https://youtu.be/${ID}/extra`, `https://m.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=<script>`, 'no es un enlace', '']) {
    assert.equal(youtubeId(url).code, 'ENLACE_NO_VALIDO', url);
  }
  assert.equal(urlReproductor('"><script>'), null);
});

test('contenido: autor y resumen obligatorios; el enlace es opcional pero solo de YouTube', () => {
  const base = { titulo: 'Cómo acompañar a una persona adulta', cuerpo: 'Resumen del material para quien no pueda ver el video completo.', autor: 'Equipo ficticio' };
  assert.deepEqual(validarContenido(base).value.youtubeId, null);
  assert.equal(validarContenido({ ...base, enlace: `https://youtu.be/${ID}` }).value.youtubeId, ID);
  assert.equal(validarContenido({ ...base, enlace: 'https://vimeo.com/123' }).code, 'ENLACE_NO_VALIDO');
  assert.equal(validarContenido({ ...base, autor: '' }).ok, false);
  assert.equal(validarContenido({ ...base, cuerpo: 'corto' }).ok, false);
});

test('revisión: aprobar exige la lista; devolver y retirar exigen comentario; transiciones válidas', () => {
  const lista = { abre: true, reproduce: true, autor: true, adecuado: true };
  assert.equal(decisionRevision({ estado: 'en_revision', accion: 'aprobar', lista, conVideo: true }).estado, 'aprobado');
  assert.equal(decisionRevision({ estado: 'en_revision', accion: 'aprobar', lista: { ...lista, reproduce: false }, conVideo: true }).code, 'LISTA_INCOMPLETA');
  assert.equal(decisionRevision({ estado: 'en_revision', accion: 'aprobar', lista: { ...lista, reproduce: false }, conVideo: false }).ok, true, 'sin video no se pide «se reproduce»');
  assert.equal(decisionRevision({ estado: 'en_revision', accion: 'devolver', comentario: 'corto' }).ok, false);
  assert.equal(decisionRevision({ estado: 'en_revision', accion: 'devolver', comentario: 'Falta citar la fuente del material.' }).estado, 'devuelto');
  assert.equal(decisionRevision({ estado: 'aprobado', accion: 'retirar', comentario: 'El video ya no está disponible.' }).estado, 'retirado');
  assert.equal(decisionRevision({ estado: 'devuelto', accion: 'aprobar', lista }).code, 'ESTADO_INVALIDO');
  assert.equal(edicionContenido('devuelto').estado, 'en_revision', 'corregir lo reenvía a revisión');
  assert.equal(edicionContenido('aprobado').code, 'ESTADO_INVALIDO');
});

test('RN-24: nadie revisa lo propio ni lo de su institución', () => {
  assert.equal(puedeRevisar({ revisorId: '5', creadoPor: '5', institucionId: '1' }), false);
  assert.equal(puedeRevisar({ revisorId: '5', creadoPor: '9', institucionId: '1', institucionesDelRevisor: ['1'] }), false);
  assert.equal(puedeRevisar({ revisorId: '5', creadoPor: '9', institucionId: '1', institucionesDelRevisor: ['2'] }), true);
});

test('capacitación: pasos sin repetir; activar exige pasos; no se usa contenido institucional de otra', () => {
  assert.equal(validarCapacitacion({ titulo: 'Capacitación inicial', pasos: ['1', '2'], activa: true }).ok, true);
  assert.equal(validarCapacitacion({ titulo: 'Capacitación inicial', pasos: ['1', '1'] }).ok, false);
  assert.equal(validarCapacitacion({ titulo: 'Capacitación inicial', pasos: [], activa: true }).code, 'SIN_PASOS');
  assert.equal(contenidoUsable({ institucionId: '1' }, { institucion_id: '1', visibilidad: 'institucional', estado: 'en_revision' }), true);
  assert.equal(contenidoUsable({ institucionId: '1' }, { institucion_id: '2', visibilidad: 'institucional', estado: 'aprobado' }), false);
  assert.equal(contenidoUsable({ institucionId: '1' }, { institucion_id: '2', visibilidad: 'publica', estado: 'aprobado' }), true);
});

test('avance: un recurso retirado no cuenta pero su progreso no se borra', () => {
  const pasos = [{ estado: 'aprobado', visto: true }, { estado: 'retirado', visto: true }, { estado: 'aprobado', visto: false }];
  assert.deepEqual(avance(pasos), { total: 2, vistos: 1, porcentaje: 50 });
});

test('RN-25: tres criterios de 1 a 3, sin texto libre, una sola vez y sobre una participación concluida', () => {
  assert.equal(validarEvaluacion({ asistencia: 3, trato: 2, cumplimiento: 1 }).ok, true);
  assert.equal(validarEvaluacion({ asistencia: 4, trato: 2, cumplimiento: 1 }).code, 'ESCALA_INVALIDA');
  assert.equal(validarEvaluacion({ asistencia: '3', trato: 2, cumplimiento: 1 }).ok, false);
  assert.equal(validarEvaluacion({ asistencia: 3, trato: 2, cumplimiento: 1, comentario: 'Muy puntual' }).ok, false);
  assert.equal(puedeEvaluar({ estado: 'activa' }).code, 'ESTADO_INVALIDO');
  assert.equal(puedeEvaluar({ estado: 'concluida', yaEvaluada: true }).code, 'YA_EVALUADA');
});

test('RN-26: sin consentimiento o sin solicitud vigente no se devuelve ningún dato', () => {
  const evaluaciones = [{ asistencia: 3, trato: 2, cumplimiento: 3 }, { asistencia: 2, trato: 2, cumplimiento: 2 }];
  assert.deepEqual(resumenParaInstitucion({ consentimiento: false, solicitudVigente: true, evaluaciones }), { compartido: false });
  assert.deepEqual(resumenParaInstitucion({ consentimiento: true, solicitudVigente: false, evaluaciones }), { compartido: false });
  assert.deepEqual(resumenParaInstitucion({ consentimiento: true, solicitudVigente: true, evaluaciones }),
    { compartido: true, evaluaciones: 2, asistencia: 2.5, trato: 2, cumplimiento: 2.5 });
});
