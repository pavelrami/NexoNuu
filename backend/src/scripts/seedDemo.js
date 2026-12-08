// Datos de demostracion para ver la plataforma funcionando.
// Uso:  npm.cmd run db:seed:demo -- --confirmar            (crea lo que falte; conserva contrasenas existentes)
//       npm.cmd run db:seed:demo -- --confirmar --reiniciar-claves   (genera contrasenas nuevas para las cuentas)
//       npm.cmd run db:seed:demo -- --confirmar --retirar-demo-v1     (cancela las jornadas demo de la version 1)
// En un servidor con NODE_ENV=production agrega tambien --confirmar-produccion.
//
// Crea: una cuenta administradora, una cuenta institucional (representante de la
// "Institucion Demostrativa Nexo Nuu"), una cuenta voluntaria con perfil, una cuenta de
// institucion EN REVISION (para mostrar que no puede entrar: RN-14), una revisora de contenido ficticia, comunidades
// reales de las ocho regiones y jornadas de demostracion (es_demo = TRUE, se muestran
// con la etiqueta "Demostracion"). Las contrasenas se guardan en credenciales-demo.local.txt
// (fuera de Git) y nunca en este archivo.
import 'dotenv/config';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { pool } from '../db.js';
import { hashPassword, normalizeEmail, validEmail } from '../lib/security.js';
import { AVISO_VERSION } from '../lib/aceptaciones.js';

const args = process.argv.slice(2);
if (!args.includes('--confirmar') || (process.env.NODE_ENV === 'production' && !args.includes('--confirmar-produccion'))) {
  console.error('Agrega --confirmar (y --confirmar-produccion si NODE_ENV=production) para crear los datos de demostracion.');
  process.exit(1);
}
if (!pool) { console.error('DATABASE_URL no configurada'); process.exit(1); }
const reiniciar = args.includes('--reiniciar-claves');

// tipo: con qué formulario se registró la cuenta (versión 2). Todas tienen aceptado el aviso vigente;
// solo el voluntariado declara la mayoría de edad (datos ficticios de demostración).
const CUENTAS = [
  { clave: 'admin', nombre: 'Administración Nexo Ñuu', correo: process.env.SEED_ADMIN_CORREO || 'admin@nexonuu.test', roles: ['administrador'], tipo: 'voluntariado' },
  { clave: 'institucion', nombre: 'Representante Institución Demostrativa', correo: process.env.SEED_INSTITUCION_CORREO || 'institucion@nexonuu.test', roles: ['representante'], tipo: 'institucion' },
  { clave: 'voluntario', nombre: 'Voluntaria de demostración', correo: process.env.SEED_VOLUNTARIO_CORREO || 'voluntario@nexonuu.test', roles: ['voluntario'], tipo: 'voluntariado', mayorEdad: true },
  { clave: 'en_revision', nombre: 'Representante de institución en revisión', correo: process.env.SEED_PENDIENTE_CORREO || 'en-revision@nexonuu.test', roles: [], tipo: 'institucion' },
  // Versión 2 (Incremento H): persona revisora de contenido FICTICIA e independiente (sin vínculo con ninguna institución).
  { clave: 'revisor', nombre: 'Revisora de contenido de demostración', correo: process.env.SEED_REVISOR_CORREO || 'revisor@nexonuu.test', roles: ['revisor_contenido'], tipo: 'voluntariado' },
];
const INSTITUCION = 'Institución Demostrativa Nexo Ñuu';
const INSTITUCION_PENDIENTE = 'Colectivo ficticio en revisión';

// Comunidades reales de las ocho regiones de Oaxaca (nombre, municipio, region).
const COMUNIDADES = [
  ['San Bartolo Coyotepec', 'San Bartolo Coyotepec', 'Valles Centrales'],
  ['Teotitlán del Valle', 'Teotitlán del Valle', 'Valles Centrales'],
  ['Huajuapan de León', 'Heroica Ciudad de Huajuapan de León', 'Mixteca'],
  ['Juchitán de Zaragoza', 'Heroica Ciudad de Juchitán de Zaragoza', 'Istmo de Tehuantepec'],
  ['Guelatao de Juárez', 'Guelatao de Juárez', 'Sierra Norte'],
  ['Huautla de Jiménez', 'Huautla de Jiménez', 'Cañada'],
  ['San Juan Bautista Tuxtepec', 'San Juan Bautista Tuxtepec', 'Papaloapan'],
  ['Santa María Huatulco', 'Santa María Huatulco', 'Costa'],
  ['Miahuatlán de Porfirio Díaz', 'Miahuatlán de Porfirio Díaz', 'Sierra Sur'],
];

const AVISO = 'Jornada de demostración creada para mostrar cómo funciona Nexo Ñuu: no es una convocatoria real.';
// Versión 2 (DEC-03, DEC-05): una jornada por región, en municipios prioritarios (migración 011), de 1 a 3 días.
// La jornada difunde e invita: no enseña a leer. Por eso no se llaman «Círculo de lectura» ni «Taller».
// [titulo, comunidad cabecera (= municipio), días desde hoy, duración en días, cupo, lenguas [[nombre, prioridad]], descripcion, estado]
const JORNADAS = [
  ['Jornada de difusión e invitación en Coicoyán de las Flores', 'Coicoyán de las Flores', 9, 3, 12, [['Mixteco', 'deseable']],
    'Recorrido de tres días para informar a las familias sobre las opciones gratuitas de alfabetización que ya existen y cómo inscribirse. Se valora hablar mixteco para conversar con quienes lo prefieran.', 'publicada'],
  ['Invitación comunitaria a la alfabetización en Santa María la Asunción', 'Santa María la Asunción', 16, 2, 10, [['Mazateco', 'deseable']],
    'Visitas a espacios públicos y reuniones comunitarias para invitar a personas adultas a inscribirse en los servicios de alfabetización. Hablar mazateco ayuda a llevar la invitación a más familias.', 'publicada'],
  ['Jornada de difusión en Santiago Yaitepec', 'Santiago Yaitepec', 23, 2, 10, [['Chatino', 'deseable']],
    'Difusión de horarios y lugares de inscripción, entrega de materiales informativos y registro de cuántas personas muestran interés, sin pedir nombres.', 'publicada'],
  ['Invitación a círculos de estudio en Coatecas Altas', 'Coatecas Altas', 30, 1, 8, [['Zapoteco', 'deseable']],
    'Un día de perifoneo y visitas casa por casa para invitar a personas adultas a conocer las opciones de alfabetización cercanas.', 'publicada'],
  ['Jornada informativa en San Juan Guichicovi', 'San Juan Guichicovi', 37, 3, 14, [['Mixe', 'deseable']],
    'Tres días de difusión en la cabecera y localidades cercanas: carteles, reuniones breves y orientación sobre cómo inscribirse. Hablar mixe facilita la conversación.', 'publicada'],
  ['Difusión de servicios de alfabetización en San José Lachiguiri', 'San José Lachiguiri', 44, 2, 8, [['Zapoteco', 'deseable']],
    'Jornada para explicar a la comunidad qué servicios gratuitos de alfabetización existen y acompañar a quienes quieran inscribirse.', 'publicada'],
  ['Jornada de invitación en San José Independencia', 'San José Independencia', 58, 2, 10, [['Mazateco', 'deseable']],
    'Visitas a espacios comunitarios para invitar a personas adultas a retomar sus estudios y orientar sobre los requisitos de inscripción.', 'publicada'],
  ['Difusión comunitaria en Mixistlán de la Reforma', 'Mixistlán de la Reforma', 72, 1, 8, [['Mixe', 'deseable']],
    'Borrador de jornada: un día de difusión e invitación en la cabecera municipal. La institución lo revisará antes de publicarlo.', 'borrador'],
];
// Títulos de las jornadas de demostración de la versión 1 (municipios no prioritarios y nombres que sugieren clases).
// Solo `--retirar-demo-v1` las cancela; nunca se hace automáticamente.
const TITULOS_V1 = [
  'Círculo de lectura bilingüe en San Bartolo Coyotepec',
  'Taller de lectura y escritura para personas adultas en Huajuapan',
  'Jornada de alfabetización comunitaria en Juchitán',
  'Acompañamiento a círculos de estudio en Guelatao de Juárez',
  'Elaboración de materiales de lectura en Huautla de Jiménez',
  'Jornada de apoyo logístico en centros comunitarios de Tuxtepec',
  'Círculo de lectura costero en Santa María Huatulco',
  'Difusión de servicios de alfabetización en Miahuatlán',
  'Taller de escritura con personas mayores en Teotitlán del Valle',
];
const retirarV1 = args.includes('--retirar-demo-v1');

const generarClave = () => `Nexo-${randomBytes(9).toString('base64url')}`;
const fechaEn = (dias, hora) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + dias);
  d.setUTCHours(hora + 6, 0, 0, 0); // hora local de Oaxaca (UTC-6)
  return d.toISOString();
};

const client = await pool.connect().catch(() => null);
if (!client) { console.error('No se pudo conectar a PostgreSQL'); process.exit(1); }
const claves = {};
try {
  await client.query('BEGIN');
  const roles = Object.fromEntries((await client.query('SELECT codigo, id FROM roles')).rows.map((r) => [r.codigo, r.id]));
  for (const r of ['voluntario', 'representante', 'administrador']) if (!roles[r]) throw new Error(`Falta el rol ${r}: aplica las migraciones 001 y 006.`);
  if (!roles.revisor_contenido) throw new Error('Falta el rol revisor_contenido: aplica la migración 013.');

  // 1. Cuentas
  const ids = {};
  for (const c of CUENTAS) {
    const correo = normalizeEmail(c.correo);
    if (!validEmail(correo)) throw new Error(`Correo invalido para ${c.clave}`);
    const previa = (await client.query('SELECT id FROM usuarios WHERE lower(correo)=$1', [correo])).rows[0];
    if (previa) {
      ids[c.clave] = previa.id;
      if (reiniciar) {
        claves[c.clave] = generarClave();
        await client.query("UPDATE usuarios SET password_hash=$1, estado='activo', correo_verificado_en=COALESCE(correo_verificado_en, now()) WHERE id=$2", [await hashPassword(claves[c.clave]), previa.id]);
      }
    } else {
      claves[c.clave] = generarClave();
      ids[c.clave] = (await client.query(`INSERT INTO usuarios (nombre, correo, password_hash, estado, correo_verificado_en)
        VALUES ($1,$2,$3,'activo',now()) RETURNING id`, [c.nombre, correo, await hashPassword(claves[c.clave])])).rows[0].id;
    }
    // Versión 2: tipo de registro y aceptaciones (aviso vigente; mayoría de edad solo en voluntariado).
    await client.query(`UPDATE usuarios SET tipo_registro=$2::varchar, aviso_version=$3, aviso_aceptado_en=COALESCE(aviso_aceptado_en, now()),
        mayor_edad_declarada_en=CASE WHEN $4::boolean THEN COALESCE(mayor_edad_declarada_en, now()) ELSE mayor_edad_declarada_en END
      WHERE id=$1`, [ids[c.clave], c.tipo, AVISO_VERSION, c.mayorEdad === true]);
    for (const rol of c.roles) {
      await client.query('INSERT INTO usuario_rol (usuario_id, rol_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [ids[c.clave], roles[rol]]);
    }
  }

  // 2. Institucion demostrativa verificada con su representante
  let inst = (await client.query('SELECT id FROM instituciones WHERE nombre=$1', [INSTITUCION])).rows[0];
  if (!inst) {
    inst = (await client.query(`INSERT INTO instituciones (nombre, tipo, descripcion, estado_verificacion)
      VALUES ($1,'Institución ficticia de prueba','Institución ficticia para demostrar el funcionamiento de Nexo Ñuu.','verificada') RETURNING id`, [INSTITUCION])).rows[0];
  } else {
    await client.query("UPDATE instituciones SET estado_verificacion='verificada' WHERE id=$1", [inst.id]);
  }
  await client.query(`INSERT INTO institucion_usuario (institucion_id, usuario_id, estado) VALUES ($1,$2,'activo')
    ON CONFLICT (institucion_id, usuario_id) DO UPDATE SET estado='activo'`, [inst.id, ids.institucion]);

  // 2b. Institucion ficticia EN REVISION: su cuenta no tiene rol y al iniciar sesion recibe 403 (RN-14).
  //     Sirve para mostrar en la exposicion la bandeja de la administracion.
  let pendiente = (await client.query('SELECT id FROM instituciones WHERE nombre=$1', [INSTITUCION_PENDIENTE])).rows[0];
  if (!pendiente) {
    pendiente = (await client.query(`INSERT INTO instituciones (nombre, tipo, descripcion, estado_verificacion)
      VALUES ($1,'Institución ficticia de prueba','Organización ficticia que espera la verificación de la administración. Sirve para demostrar el flujo de revisión.','pendiente') RETURNING id`, [INSTITUCION_PENDIENTE])).rows[0];
  }
  await client.query(`INSERT INTO institucion_usuario (institucion_id, usuario_id, estado) VALUES ($1,$2,'pendiente')
    ON CONFLICT (institucion_id, usuario_id) DO NOTHING`, [pendiente.id, ids.en_revision]);

  // 3. Comunidades
  const comunidad = {};
  for (const [nombre, municipio, region] of COMUNIDADES) {
    await client.query('INSERT INTO comunidades (nombre, municipio, region) VALUES ($1,$2,$3) ON CONFLICT (nombre, municipio) DO NOTHING', [nombre, municipio, region]);
    comunidad[nombre] = (await client.query('SELECT id FROM comunidades WHERE nombre=$1 AND municipio=$2', [nombre, municipio])).rows[0].id;
  }
  const lenguas = Object.fromEntries((await client.query('SELECT nombre, id FROM lenguas')).rows.map((l) => [l.nombre, l.id]));

  // 4. Jornadas de demostracion (version 2): en las cabeceras de municipios prioritarios que crea la migracion 011.
  const cabecera = async (nombre) => (await client.query(`SELECT c.id FROM comunidades c JOIN municipios m ON m.id=c.municipio_id
    WHERE c.nombre=$1 AND m.nombre=$1`, [nombre])).rows[0]?.id;
  const jornadaId = {};
  let creadas = 0;
  for (const [titulo, comunidadNombre, dias, duracion, cupo, lenguasJ, descripcion, estado] of JORNADAS) {
    const existente = (await client.query('SELECT id FROM jornadas WHERE institucion_id=$1 AND titulo=$2', [inst.id, titulo])).rows[0];
    if (existente) { jornadaId[titulo] = existente.id; continue; }
    const comunidadId = await cabecera(comunidadNombre);
    if (!comunidadId) throw new Error(`Falta la comunidad «${comunidadNombre}»: aplica la migración 011.`);
    // reglas_v2=TRUE: cumple RN-11 (de 9:00 del primer día a 17:00 del último, máximo 3 días) y RN-13.
    const j = (await client.query(`INSERT INTO jornadas (institucion_id, comunidad_id, creado_por, titulo, descripcion, inicio, fin, cupo, estado, es_demo, postulaciones_habilitadas, reglas_v2)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,$10,TRUE) RETURNING id`,
      [inst.id, comunidadId, ids.institucion, titulo, `${descripcion}\n\n${AVISO}`, fechaEn(dias, 9), fechaEn(dias + duracion - 1, 17), cupo, estado, estado === 'publicada'])).rows[0];
    jornadaId[titulo] = j.id;
    creadas += 1;
    for (const [lengua, prioridad] of lenguasJ) {
      if (lenguas[lengua]) await client.query('INSERT INTO jornada_lengua (jornada_id, lengua_id, prioridad) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [j.id, lenguas[lengua], prioridad]);
    }
    await client.query(`INSERT INTO jornadas_historial (jornada_id, actor_id, accion, estado_anterior, estado_nuevo, motivo)
      VALUES ($1,$2,'creacion','borrador','borrador','Jornada de demostración creada por el script de datos de ejemplo')`, [j.id, ids.institucion]);
    if (estado === 'publicada') {
      await client.query(`INSERT INTO jornadas_historial (jornada_id, actor_id, accion, estado_anterior, estado_nuevo, motivo)
        VALUES ($1,$2,'publicacion','borrador','publicada','Publicación de la jornada de demostración')`, [j.id, ids.institucion]);
    }
  }

  // 5. Perfil de la cuenta voluntaria y dos postulaciones pendientes
  await client.query(`INSERT INTO perfiles_voluntario (usuario_id, comunidad_id, biografia, disponibilidad)
    VALUES ($1,$2,$3,'fin_semana') ON CONFLICT (usuario_id) DO NOTHING`,
  [ids.voluntario, comunidad['San Bartolo Coyotepec'], 'Cuenta de demostración: estudiante interesada en acompañar círculos de lectura los fines de semana.']);
  const habilidades = (await client.query("SELECT id FROM habilidades WHERE nombre IN ('Apoyo en actividades de lectura','Interpretación y comunicación bilingüe','Elaboración de materiales')")).rows;
  for (const h of habilidades) await client.query('INSERT INTO voluntario_habilidad (usuario_id, habilidad_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [ids.voluntario, h.id]);
  for (const [lengua, nivel] of [['Español', 'fluido'], ['Zapoteco', 'conversacional']]) {
    if (lenguas[lengua]) {
      await client.query(`INSERT INTO voluntario_lengua (usuario_id, lengua_id, variante_id, nivel) VALUES ($1,$2,NULL,$3)
        ON CONFLICT DO NOTHING`, [ids.voluntario, lenguas[lengua], nivel]);
    }
  }
  for (const titulo of [JORNADAS[0][0], JORNADAS[1][0]]) {
    await client.query(`INSERT INTO postulaciones (jornada_id, voluntario_id, estado) VALUES ($1,$2,'pendiente')
      ON CONFLICT (jornada_id, voluntario_id) DO NOTHING`, [jornadaId[titulo], ids.voluntario]);
  }

  // 5b. Versión 2 (Incremento G): un círculo de estudio EN ESPAÑOL, en curso, con una vacante libre.
  //     Las etapas siguen el nivel de alfabetización del INEA: «La palabra», y después «Para empezar» y
  //     «Matemáticas para empezar» (INEA, Cuaderno para la Formación Inicial, 2024, pp. 14-16).
  //     La cuenta voluntaria es asesora activa de la etapa 1 (requisitos y 24 h de formación confirmados).
  //     No se crea un círculo bilingüe: todavía no hay variantes del INALI verificadas [completar].
  let circuloCreado = false;
  if ((await client.query("SELECT to_regclass('public.circulos') AS t")).rows[0].t) {
    const titulo = 'Alfabetización en español para personas adultas · Coatecas Altas';
    const tituloAnterior = 'Círculo de estudio de demostración en Coatecas Altas';
    const descripcion = [
      'Grupo de personas adultas que quieren aprender a leer, escribir y hacer cuentas básicas en español. Nos reunimos dos tardes por semana en la cabecera municipal.',
      'Etapa 1 · Módulo «La palabra» (INEA): se aprende con palabras de la vida diaria como pala, piñata, familia, casa, vacuna, mercado y tortilla. Cada sesión parte de una imagen y una conversación, separa la palabra en sílabas y forma palabras nuevas.',
      'Etapa 2 · Módulos «Para empezar» y «Matemáticas para empezar» (INEA): se refuerza la lectura, la escritura y el cálculo para usarlos en casa, en el trabajo y en la comunidad.',
      'Al acreditar los módulos de alfabetización, cada persona puede pedir su constancia al IEEA Oaxaca.',
    ].join('\n\n');
    const motivo = 'La comunidad pidió el grupo directamente a la institución, sin pasar por una jornada.';
    const apoyo = 'Transporte desde la ciudad de Oaxaca hasta la cabecera municipal los días de sesión.';
    let circulo = (await client.query('SELECT id FROM circulos WHERE institucion_id=$1 AND titulo IN ($2,$3) ORDER BY id LIMIT 1',
      [inst.id, titulo, tituloAnterior])).rows[0];
    if (!circulo) {
      const comunidadId = await cabecera('Coatecas Altas');
      if (!comunidadId) throw new Error('Falta la comunidad «Coatecas Altas»: aplica la migración 011.');
      // Empezó hace 30 días (hora de Oaxaca) y dura 9 meses: dentro del límite de 10 (RN-12).
      circulo = (await client.query(`INSERT INTO circulos (institucion_id, comunidad_id, motivo_sin_jornada, creado_por, titulo, descripcion, tipo,
          inicio, fin, horario, horas_semana, apoyo_ofrecido, apoyo_detalle, estado, es_demo)
        SELECT $1,$2,$3,$4,$5,$6,'espanol', d, (d + INTERVAL '9 months')::date, 'Martes y jueves de 17:00 a 19:00', 4, TRUE,
          $7, 'en_curso', TRUE
        FROM (SELECT ((now() AT TIME ZONE 'America/Mexico_City')::date - 30) AS d) hoy RETURNING id, inicio::text`,
      [inst.id, comunidadId, motivo, ids.institucion, titulo, descripcion, apoyo])).rows[0];
      // Dos etapas de hasta 4 meses (RN-18), seguidas y dentro del círculo.
      await client.query(`INSERT INTO circulo_etapas (circulo_id, tipo, orden, modulo, inicio, fin, vacantes) VALUES
        ($1,'espanol',1,'La palabra', $2::date, ($2::date + INTERVAL '4 months')::date, 2),
        ($1,'espanol',2,'Para empezar y Matemáticas para empezar', ($2::date + INTERVAL '4 months')::date + 1, ($2::date + INTERVAL '8 months')::date, 2)`,
      [circulo.id, circulo.inicio]);
      circuloCreado = true;
    } else {
      // Bases creadas con una versión anterior de este script: se actualizan los textos, no las fechas ni las postulaciones.
      await client.query(`UPDATE circulos SET titulo=$2, descripcion=$3, motivo_sin_jornada=$4, apoyo_detalle=$5 WHERE id=$1`,
        [circulo.id, titulo, descripcion, motivo, apoyo]);
      await client.query(`UPDATE circulo_etapas SET modulo = CASE orden WHEN 1 THEN 'La palabra' WHEN 2 THEN 'Para empezar y Matemáticas para empezar' ELSE modulo END
        WHERE circulo_id=$1`, [circulo.id]);
    }
    const etapa1 = (await client.query('SELECT id FROM circulo_etapas WHERE circulo_id=$1 AND orden=1', [circulo.id])).rows[0];
    await client.query(`INSERT INTO postulaciones_asesor (etapa_id, voluntario_id, estado, requisitos_confirmados_por, requisitos_confirmados_en,
        formacion_horas, formacion_confirmada_por, formacion_confirmada_en)
      VALUES ($1,$2,'activa',$3,now(),24,$3,now()) ON CONFLICT (etapa_id, voluntario_id) DO NOTHING`, [etapa1.id, ids.voluntario, ids.institucion]);
  } else {
    console.log('AVISO: falta la migración 012 (círculos de estudio): no se creó el círculo de demostración.');
  }

  // 5c. Versión 2 (Incremento H): materiales REALES y públicos para la biblioteca y la capacitación.
  //     Cada enlace se comprobó el 8 de diciembre de 2026 (los videos con el servicio oEmbed de YouTube).
  //     Los resúmenes están escritos con nuestras palabras a partir del Cuaderno para la Formación Inicial del INEA.
  const VERIFICADO = '2026-12-08';
  const CUADERNO = 'https://www.ivea.gob.mx/wp-content/uploads/2025/01/10_Cuaderno_Formacion_Inicial_v24.pdf';
  const contenido = async ({ titulo, cuerpo, autor, youtube = null, fuente = null }, estado = 'aprobado') => {
    const previo = (await client.query('SELECT id FROM contenidos WHERE institucion_id=$1 AND titulo=$2', [inst.id, titulo])).rows[0];
    if (previo) return previo.id;
    return (await client.query(`INSERT INTO contenidos (creado_por, titulo, cuerpo, autor, youtube_id, fuente_url, fecha_verificacion, estado, visibilidad,
        institucion_id, revisado_por, revisado_en)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
    [ids.institucion, titulo, cuerpo, autor, youtube, fuente, VERIFICADO, estado, estado === 'aprobado' ? 'publica' : 'institucional', inst.id,
      estado === 'aprobado' ? ids.revisor : null, estado === 'aprobado' ? new Date() : null])).rows[0].id;
  };
  const MATERIALES = [
    { titulo: 'Qué hace una persona asesora educativa del INEA',
      autor: 'INEA Nacional (canal oficial de YouTube)', youtube: 'C74pN5DN0UU',
      cuerpo: 'Video corto del INEA que invita a sumarse como persona asesora educativa.\n\nUna persona asesora acompaña a jóvenes y adultos que estudian alfabetización, primaria o secundaria en un círculo de estudio. No es una maestra frente a un grupo: guía, escucha y ayuda a que cada persona avance a su ritmo con sus módulos.' },
    { titulo: 'Cómo se trabaja una sesión: la metodología PIDA+Experiencia',
      autor: 'INEA · Cuaderno para la Formación Inicial (2024), tema 1.4', fuente: CUADERNO,
      cuerpo: 'El INEA propone cinco momentos para cada sesión del círculo de estudio:\n\n1. Problematización: empieza preguntando qué saben del tema y qué les falta aprender.\n2. Indagación: revisan el tema en su material y buscan más información, también con su familia o su comunidad.\n3. Diálogos: todas las personas participan con respeto y aportan desde su experiencia.\n4. Aprendizaje logrado: al cerrar, cada quien dice qué aprendió y cómo lo usará en su vida diaria.\n5. +Experiencia: llevan lo aprendido a un proyecto en su comunidad y lo comparten en el círculo.' },
    { titulo: 'La palabra generadora: los siete pasos para aprender a leer y escribir',
      autor: 'INEA · Cuaderno para la Formación Inicial (2024), tema 1.3', fuente: CUADERNO,
      cuerpo: 'El módulo «La palabra» usa el método de la palabra generadora, ideado por Paulo Freire. Parte de lo que la persona ya sabe: muchas escriben su nombre, conocen letras o hacen cuentas mentales con precisión.\n\nPasos de cada palabra:\n1. Conversar sobre la imagen y lo que significa.\n2. Separar la palabra en sílabas y presentar sus familias silábicas.\n3. Formar palabras nuevas.\n4. Sumar elementos del lenguaje escrito.\n5. Escribir textos con sentido para la persona.\n6. Dejar y revisar tareas útiles.\n7. Reflexionar y evaluar el avance.\n\nEl módulo tiene tres fases. Fase 1: nombre propio, vocales y las palabras pala, piñata y familia. Fase 2: basura, medicina, casa, vacuna y cantina. Fase 3: mercado, trabajo, tortilla, leche, guitarra y México. Hay una evaluación al terminar las fases 1 y 2, y un examen final.' },
    { titulo: 'Módulo «La palabra», unidad 1: las vocales (tutorial en video)',
      autor: 'Creciendo Juntos Puebla (canal de YouTube; no es un canal oficial del INEA)', youtube: 'ucR1nBUT_Sk',
      cuerpo: 'Tutorial que recorre la primera unidad del módulo «La palabra»: las vocales. Sirve para ver cómo se presentan las primeras letras a una persona adulta antes de trabajar con palabras completas.\n\nRevisa que el material coincida con la edición del módulo que usa tu círculo.' },
    { titulo: 'Módulo «La palabra», unidad 2: PALA (tutorial en video)',
      autor: 'Creciendo Juntos Puebla (canal de YouTube; no es un canal oficial del INEA)', youtube: 'IyzLvep8tyc',
      cuerpo: 'Tutorial de la unidad en la que la persona aprende a leer y escribir la palabra PALA, la primera palabra generadora del módulo. Muestra cómo pasar de la imagen a las sílabas pa y la, y de ahí a palabras nuevas.\n\nRevisa que el material coincida con la edición del módulo que usa tu círculo.' },
    { titulo: 'Módulo «La palabra»: cómo se trabaja la segunda fase (tutorial en video)',
      autor: 'INEA Baja California (canal Inea Bc en YouTube)', youtube: 'ruV4kZh0im0',
      cuerpo: 'Presentación y tutorial del Departamento de Servicios Educativos del INEA en Baja California sobre la segunda fase del módulo «La palabra», la de las palabras basura, medicina, casa, vacuna y cantina.' },
    { titulo: 'Cuaderno para la Formación Inicial del INEA (documento completo)',
      autor: 'Instituto Nacional para la Educación de los Adultos (INEA), 2024', fuente: CUADERNO,
      cuerpo: 'Documento oficial que prepara a quienes quieren ser figuras educativas del INEA. Explica qué es el INEA y su oferta (alfabetización, primaria y secundaria), los módulos de alfabetización «La palabra», «Para empezar» y «Matemáticas para empezar», la metodología PIDA+Experiencia, las reglas de operación y las funciones de cada figura educativa.\n\nDato útil: en alfabetización, la persona asesora acompaña al círculo de estudio por lo menos 4 horas a la semana.' },
  ];
  const pasosIds = [];
  for (const m of MATERIALES) pasosIds.push(await contenido(m));
  // Un material real que todavía espera revisión, para que la bandeja de /revision tenga trabajo.
  await contenido({ titulo: 'Actualización del MEVyT: cómo está organizado el modelo educativo del INEA',
    autor: 'Instituto Nacional para la Educación de los Adultos (INEA), documento publicado en gob.mx',
    fuente: 'https://www.gob.mx/cms/uploads/attachment/file/123527/Actualizacion_del_MEVyT.pdf',
    cuerpo: 'Documento del INEA sobre la actualización del Modelo Educación para la Vida y el Trabajo (MEVyT), el modelo con el que se organizan los módulos de alfabetización, primaria y secundaria. Falta que la persona revisora confirme que es adecuado para la biblioteca pública.' }, 'en_revision');
  // Los materiales y la capacitación ficticios de versiones anteriores de este script se retiran (no se borran).
  await client.query(`UPDATE contenidos SET estado='retirado', comentario_revision='Material de prueba sustituido por materiales reales del INEA.'
    WHERE institucion_id=$1 AND titulo IN ('Guía breve para acompañar a una persona adulta (demostración)','Material en revisión (demostración)')
      AND estado IN ('aprobado','en_revision')`, [inst.id]);
  await client.query(`UPDATE capacitaciones SET activa=FALSE WHERE institucion_id=$1 AND titulo='Capacitación de bienvenida para personas asesoras (demostración)'`, [inst.id]);
  const tituloCap = 'Primeros pasos como persona asesora de alfabetización';
  let cap = (await client.query('SELECT id FROM capacitaciones WHERE institucion_id=$1 AND titulo=$2', [inst.id, tituloCap])).rows[0];
  if (!cap) {
    cap = (await client.query(`INSERT INTO capacitaciones (institucion_id, titulo, descripcion, activa) VALUES ($1,$2,$3,TRUE) RETURNING id`,
      [inst.id, tituloCap, 'Siete pasos con materiales públicos del INEA: qué hace una persona asesora, cómo se lleva una sesión, cómo se enseña con la palabra generadora y tres videos del módulo «La palabra». Al final está el cuaderno oficial completo. No sustituye la formación inicial ni genera constancia.'])).rows[0];
    for (const [i, contenidoId] of pasosIds.entries()) {
      await client.query('INSERT INTO capacitacion_pasos (capacitacion_id, contenido_id, orden) VALUES ($1,$2,$3)', [cap.id, contenidoId, i + 1]);
    }
  }

  // 6. Solo con --retirar-demo-v1: cancela las jornadas de demostracion de la version 1 de la institucion
  //    demostrativa (por titulo exacto). Las solicitudes pendientes se rechazan, como en la moderacion.
  let retiradas = 0;
  if (retirarV1) {
    const viejas = (await client.query(`SELECT id, estado FROM jornadas WHERE institucion_id=$1 AND es_demo=TRUE
      AND titulo = ANY($2::text[]) AND estado IN ('borrador','publicada','cerrada') FOR UPDATE`, [inst.id, TITULOS_V1])).rows;
    for (const v of viejas) {
      await client.query("UPDATE jornadas SET estado='cancelada', postulaciones_habilitadas=FALSE WHERE id=$1", [v.id]);
      await client.query("UPDATE postulaciones SET estado='rechazada', actualizada_en=now() WHERE jornada_id=$1 AND estado='pendiente'", [v.id]);
      await client.query(`INSERT INTO jornadas_historial (jornada_id, actor_id, accion, estado_anterior, estado_nuevo, motivo)
        VALUES ($1,$2,'cancelacion',$3,'cancelada','Jornada de demostración de la versión 1 retirada: no cumple los criterios de municipio prioritario y duración de la versión 2')`,
      [v.id, ids.institucion, v.estado]);
      retiradas += 1;
    }
  }

  await client.query('COMMIT');

  // 7. Credenciales fuera de Git
  if (Object.keys(claves).length) {
    const ruta = fileURLToPath(new URL('../../credenciales-demo.local.txt', import.meta.url));
    const lineas = [
      'NEXO ÑUU · CUENTAS DE DEMOSTRACIÓN (archivo local, NO subir a Git ni compartir)',
      `Generado: ${new Date().toISOString()}`,
      '',
      ...CUENTAS.filter((c) => claves[c.clave]).map((c) => `${c.clave.toUpperCase().padEnd(12)} ${normalizeEmail(c.correo)}   contraseña: ${claves[c.clave]}`),
      '',
      'Las cuentas que no aparecen aquí ya existían y conservan su contraseña.',
      'EN_REVISION no puede iniciar sesión hasta que la administración apruebe su institución (RN-14).',
      'REVISOR es una cuenta ficticia e independiente: entra a /revision para aprobar o devolver contenido.',
      'Para generar contraseñas nuevas: npm.cmd run db:seed:demo -- --confirmar --reiniciar-claves',
    ];
    await writeFile(ruta, `${lineas.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });
    console.log(`Contraseñas guardadas en: ${ruta}`);
  } else {
    console.log('Las cuentas ya existían: se conservaron sus contraseñas (usa --reiniciar-claves para generar nuevas).');
  }
  if (retirarV1) console.log(`Jornadas de la versión 1 retiradas: ${retiradas}.`);
  else console.log('Las jornadas de demostración de la versión 1 se conservan. Para cancelarlas: --retirar-demo-v1');
  console.log(`Círculo de estudio de demostración: ${circuloCreado ? 'creado' : 'ya existía o no se pudo crear'}.`);
  console.log(`Listo: ${creadas} jornadas nuevas, ${COMUNIDADES.length} comunidades revisadas, ${CUENTAS.length} cuentas de demostración (una institución en revisión).`);
  if (process.env.ALLOW_DEMO_POSTULACIONES !== '1') {
    console.log('AVISO: agrega ALLOW_DEMO_POSTULACIONES=1 en backend/.env para que las jornadas de demostración acepten postulaciones.');
  }
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('No se crearon los datos de demostración:', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
