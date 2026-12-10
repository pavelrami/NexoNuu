# Nexo Ñuu, versión 2: prompt maestro para Claude Code

## Cómo se usa (para Carlos)

1. Guarda este archivo en la raíz del repositorio como `PROMPT_NEXO_NUU_V2.md`.
2. Abre Claude Code en esa carpeta y pega el **mensaje 0**. Cuando termine y lo revises, pega el siguiente.
3. Usa una conversación nueva por incremento. El archivo conserva el contexto.

| Mensaje | Qué pegar |
|---|---|
| 0 | `Lee completo PROMPT_NEXO_NUU_V2.md y haz solo la Fase 0. No cambies código de la aplicación. Al final espera mi confirmación.` |
| 1 | `Lee completo PROMPT_NEXO_NUU_V2.md y AVANCE_V2.md. Haz solo el Incremento E y detente.` |
| 2 | El mismo mensaje, con **Incremento F** |
| 3 | El mismo mensaje, con **Incremento G** |
| 4 | El mismo mensaje, con **Incremento H** |
| 5 | `Lee completo PROMPT_NEXO_NUU_V2.md y AVANCE_V2.md. Haz solo la Fase final y detente. No despliegues.` |

Si hay poco tiempo, E y F son el mínimo con sentido propio: corrigen el acceso de instituciones y la elección de municipios. Cada incremento debe quedar funcionando sin el siguiente.

---

# Instrucciones para Claude Code

## 1. Tu tarea

Implementa la versión 2 de Nexo Ñuu sobre el código existente, por incrementos. El diseño ya está aprobado; aquí están las reglas, el SQL de referencia, la API, las pantallas y las pruebas.

Responde en español sencillo. Carlos es estudiante del Instituto Tecnológico de Oaxaca (Gestión de Proyectos de Software, SCG-1009) y debe poder explicar el código en su exposición.

### Reglas de trabajo

- Haz **solo** el incremento pedido y detente.
- Antes de editar, lee los archivos que vas a tocar. Si el código contradice la **descripción técnica** de este documento, gana el código y lo avisas. Si contradice una **regla RN**, gana la RN: eso es lo que hay que cambiar.
- No cambies una RN por tu cuenta. Si no se puede cumplir, detente y explica por qué.
- Conserva la arquitectura: `routes/` (HTTP, permisos y SQL con parámetros), `lib/` (reglas puras con pruebas), `services/` (correo). No agregues ORM, TypeScript, controladores, repositorios ni dependencias sin preguntar.
- Conserva el diseño visual. Reutiliza `PanelLayout`, `Tarjeta`, `Vacio`, `AccionConMotivo`, `Icon`, `CampoPassword` y el CSS existente.
- Trabaja en una rama por incremento (`feat/v2-e-acceso`, `feat/v2-f-municipios`, `feat/v2-g-circulos`, `feat/v2-h-capacitacion`). Cada una parte de la anterior ya aprobada.
- Puedes hacer commits locales pequeños. **No hagas push, merge, despliegue ni cambios en el VPS sin autorización expresa.**
- No borres datos ni ejecutes migraciones en una base que no sea local y desechable. Antes de migrar, muestra a qué base te conectas, sin mostrar la contraseña.
- El repositorio es **público**: nada de `.env`, contraseñas, respaldos, credenciales ni datos personales.
- No inventes claves del INEGI, tasas, variantes, citas, convenios, datos de contacto ni resultados. Marca `[completar]` o `[verificar]`.
- Nunca digas que una prueba pasó si no la ejecutaste.

## 2. Qué es el proyecto y qué no es

Plataforma web gratuita que vincula instituciones y voluntariado para apoyar la alfabetización en Oaxaca. La plataforma organiza; las instituciones enseñan.

Límites que no se cruzan:

- No imparte clases, no certifica y no expide constancias. La acreditación corresponde al INEA o al IEEA.
- No hay padrón de personas beneficiarias. Solo totales, sin nombres.
- No evalúa el aprendizaje. Solo la participación de la persona asesora.
- No administra pagos. Solo informa si la institución ofrece apoyo.
- No guarda copias de identificaciones ni de comprobantes de estudios.
- INEA, IEEA, INEGI e INALI son fuentes, no aliados: sin logotipos ni patrocinios.
- Los datos de demostración son ficticios y se identifican como tales.

### No construir

Un prompt anterior (`PROMPT_ROLES_CAPACITACION_EVALUACION.md`) quedó **sustituido** por este. No construyas sus niveles 1 a 5, mentor, responsable de grupo, nivel mínimo por jornada, favoritos, solicitudes de revisión ni corrección de evaluaciones. Su numeración RN-10 a RN-24 tampoco es válida. Siguen descartados los turnos y la bitácora de horas.

## 3. Estado actual del código

Revisado en `main`, commit `497023e`. La Fase 0 debe confirmar que sigue vigente.

- **Backend:** Node 20+ (22 en el VPS), Express 5, `pg`, módulos ES, puerto 3001. **Frontend:** React 19, Vite 7, React Router 7, GSAP, Lenis, Leaflet.
- **Datos:** PostgreSQL 15+, 24 tablas, migraciones `001` a `009` en `backend/database`.
- **API:** 52 endpoints más `/api/health`. **Pruebas:** 64 unitarias con `node --test`; no hay pruebas de integración.
- **Sesión:** token aleatorio en cookie HttpOnly, hash en `sesiones_usuario`, 7 días. Contraseñas con `scrypt`. No hay JWT ni bcrypt.
- **Roles actuales:** `voluntario`, `representante`, `administrador`.
- **Mapa:** 51 sedes en `frontend/src/data/alfabetizacion-oaxaca.js`, no en una tabla. No se tocan.

| Tema | Archivos principales |
|---|---|
| Registro, login, recuperación | `backend/src/routes/auth.js`, `google.js`, `lib/security.js` |
| Solicitud institucional (v1) | `routes/instituciones.js`, `lib/institucionValidation.js`, `pages/SolicitarInstitucion.jsx` |
| Decisiones de administración | `routes/admin.js`, `lib/adminDecisions.js`, `pages/AdminPanel.jsx` |
| Jornadas | `routes/panelInstitucional.js`, `routes/jornadas.js`, `lib/panelInstitucionalValidation.js`, `lib/jornadaLifecycle.js`, `pages/PanelInstitucional.jsx`, `components/JornadaGestion.jsx` |
| Postulaciones y perfil | `routes/postulaciones.js`, `routes/voluntarios.js`, `lib/volunteerValidation.js`, `pages/PerfilVoluntario.jsx` |
| Menús y permisos visuales | `App.jsx`, `components/panel/navegacion.js`, `components/panel/CuentaShell.jsx` |
| Llamadas a la API | `frontend/src/api.js` |
| Datos de ejemplo y despliegue | `scripts/seedDemo.js`, `deploy/instalar-vps.sh` |

### Trampas comprobadas: léelas antes de programar

1. **Todas las migraciones se ejecutan en cada despliegue.** `instalar-vps.sh` recorre `database/0*.sql`, sin registro de aplicadas. Toda migración nueva debe poder repetirse. Las reversas van en `database/rollback/`, nunca en `database/`, porque el script las ejecutaría.
2. **La 009 vuelve a crear dos CHECK en cada despliegue**: los de `decisiones_institucionales.accion` y `jornadas_historial.accion`. Si agregas acciones a esas tablas, el siguiente despliegue falla. Reutiliza las existentes. `decisiones_usuarios` sí se puede ampliar.
3. **Un CHECK `NOT VALID` también se aplica al actualizar filas antiguas.** Con un límite de 3 días sin excepción, no se podría cerrar ni cancelar una jornada anterior de 7. Por eso existe `jornadas.reglas_v2`.
4. **Orden de roles.** `admin.js` inserta `representante` antes de quitar `voluntario`, y al revocar devuelve `voluntario`. Con el disparador de RN-15 lo primero falla; lo segundo contradice RN-16.
5. **Google crea cuentas de voluntariado** sin declaración de edad ni aviso. Su botón está oculto, pero la ruta existe.
6. **El callback de Google modifica la cuenta antes de crear la sesión** (verifica correo, cambia contraseña). La revisión de RN-14 va antes de esos cambios.
7. **`rolPrincipal()` devuelve `voluntario` a quien no tiene rol**, y `SoloVoluntariado` depende de eso.
8. **Aprobar una institución con correo sin confirmar** la deja verificada y sin representante, porque la consulta filtra correos confirmados.
9. **El catálogo de variantes tiene `LIMIT 300`** en `routes/voluntarios.js`. El INALI cataloga más: si cargas el catálogo completo, se cortaría.
10. **`variantes` está vacía.** Sin variantes verificadas no puede existir un círculo bilingüe.
11. **Con `EMAIL_MODE=console` y `NODE_ENV=production` no se envían correos.** Nadie podría confirmar una cuenta. El SMTP es requisito para publicar el Incremento E.
12. **`index.js` abre el puerto al importarse.** Para probar la API, separa `app.js` (exporta `app`) de `index.js` (solo `listen`).
13. **El script despliega `feat/demo-publica`**, no `main`, y hace `reset --hard`. También ejecuta `seedDemo.js` siempre.
14. **`instalar-vps.sh` no se detiene si falla `npm test`**: solo muestra un aviso.

## 4. Decisiones aprobadas

«Criterio propio» es una decisión del equipo, no una obligación de la fuente. No lo presentes como ley.

| Tarjeta | Inc. | Qué se encontró | Decisión | Fuente | Criterio propio |
|---|---|---|---|---|---|
| DEC-01 Acceso institucional | E | Toda cuenta nueva recibía el rol de voluntariado; la institución podía entrar y postularse mientras esperaba la aprobación. | La cuenta institucional queda en revisión, sin rol, hasta que la administración la autoriza. | Separación de funciones mediante roles en conflicto (Hu et al., 2006) y denegar por defecto (OWASP Foundation, s. f.). | Que la cuenta revocada quede sin acceso en vez de volver a voluntariado. |
| DEC-02 Mayoría de edad y aviso de privacidad | E | El registro no preguntaba la edad y el sitio no tenía aviso de privacidad. | Se registran la declaración de 18 años o más y la aceptación del aviso; la institución comprueba la edad antes de aceptar. | El INEA pide mayoría de edad a sus voluntarios (INEA, 2025b); el aviso es obligatorio (Cámara de Diputados, 2025, arts. 14 y 15). | Comprobar la edad a la vista, sin guardar copias de identificaciones. |
| DEC-03 Municipios prioritarios | F | El catálogo no tenía un criterio: 10 de 12 comunidades estaban en municipios con menos analfabetismo que el promedio estatal. | Solo municipios con tasa mayor que la estatal (11.8 %), ordenados de mayor a menor. | Censo de Población y Vivienda 2020 (INEGI, 2021; Secretaría de Economía, s. f.). | Usar la tasa estatal como límite y su doble como prioridad muy alta. |
| DEC-04 Lenguas y variantes | F | El formulario de jornada no permitía indicar lengua y el catálogo tenía cinco lenguas originarias sin variantes. | Lengua y variante, obligatorias en los círculos bilingües. | El zapoteco tiene 62 variantes con distinta inteligibilidad (INALI, s. f.); derecho a educación bilingüe (Cámara de Diputados, 2023, arts. 11 y 13). | Aplicar a un proyecto académico un criterio que la ley dirige a las autoridades. |
| DEC-05 Duración de la jornada | F | El límite de 7 días era un valor fijo en el código, sin fuente localizada. | Máximo 3 días: la jornada difunde e invita; no enseña a leer. | El INEA realiza jornadas nacionales de 3 días (SEP, 2026). | Convertir una práctica del INEA en un límite del sistema. |
| DEC-06 Círculos de estudio | G | El sistema solo manejaba jornadas cortas, insuficientes para alfabetizar. | Hasta 10 meses en español y hasta 24 en un círculo bilingüe, por etapas. | 5 a 10 meses en español y 18 a 24 en la ruta bilingüe (INEA, 2014); plazos de 4 y 6 meses (INEA, 2025a). | Usar los plazos de pago de 2025 como duración máxima de cada etapa. |
| DEC-07 Asesores | G | No existían vacantes por círculo y nadie podía postularse después del inicio. | La institución publica, comprueba requisitos y elige. | Estudios y edad (INEA, 2025b); 24 y 48 horas de formación inicial (INEA, 2014). | Tres perfiles: promotor, asesor y asesor bilingüe. |
| DEC-08 Capacitación y revisión de contenido | H | No había capacitación ni una revisión independiente de los materiales. | La institución propone y la administración aprueba (cambio del incremento K: ya no hay un rol revisor aparte). | Separación de funciones (Hu et al., 2006); requisitos del reproductor (Google, s. f.). | Que los videos orienten sin sustituir la formación inicial. |
| DEC-09 Evaluación de la persona asesora | H | No existía una referencia del desempeño para otras instituciones. | Asistencia, trato y cumplimiento, de 1 a 3. | Obligaciones del voluntariado (INEA, 2025b); consentimiento revocable (Cámara de Diputados, 2025, art. 7). | La escala de 1 a 3 y el número de criterios. |
| DEC-10 Contraseña de 15 caracteres | E | El mínimo era de 12 caracteres. | Mínimo de 15 caracteres para cuentas nuevas y cambios de contraseña. | El NIST (2025) pide 15 cuando es el único factor. | No obligar a cambiar las contraseñas existentes. |

### Reglas del negocio y su prueba

| ID | Regla | Prueba mínima |
|---|---|---|
| RN-11 | Una jornada dura como máximo 3 días naturales. | Se aceptan 3 días y se rechazan 4. |
| RN-12 | Un círculo en español dura hasta 10 meses y uno bilingüe hasta 24, con días y horario; la prórroga bilingüe exige motivo. | Se aceptan 10 y 24 meses; se rechaza un día más sin prórroga. |
| RN-13 | Solo se crean o publican jornadas en municipios cuya tasa de analfabetismo sea mayor que la estatal del mismo año y fuente. *(Actualizada el 2026-12-09: los círculos ya no piden municipio; el lugar se marca en el mapa y la administración lo revisa.)* | Se acepta Coicoyán de las Flores; se rechazan Oaxaca de Juárez y un municipio sin dato. |
| RN-14 | Una cuenta institucional no autorizada no puede iniciar sesión por ningún medio. | Contraseña y Google responden 403 y no crean sesión. |
| RN-15 | Una cuenta no puede tener a la vez los roles de voluntariado y representante. | La base de datos rechaza la segunda asignación. |
| RN-16 | Al rechazar o revocar una institución, su cuenta queda sin acceso y no recibe otro rol. | Tras revocar, se cierran las sesiones y el ingreso responde 403. |
| RN-17 | *(Actualizada el 2026-12-09.)* Un círculo no necesita jornada de origen ni comunidad: necesita el lugar marcado en el mapa (con localidad y municipio) y la revisión de la administración, que lo publica o lo devuelve con observaciones. | Sin etapas o sin lugar no se envía a revisión; en revisión no se edita; solo la administración publica. |
| RN-18 | Cada etapa dura hasta 4 meses en español y hasta 6 en un círculo bilingüe. | Se rechazan 5 y 7 meses. |
| RN-19 | Solo se postulan personas que declaran tener 18 años o más; la institución lo comprueba antes de aceptar. | Sin la declaración se responde 403. |
| RN-20 | Un círculo bilingüe exige lengua y variante, y la persona asesora debe declarar ambas. | Se rechaza a quien declara otra variante. |
| RN-21 | La institución confirma la formación inicial antes de que la persona asesora comience. | Sin confirmación no se activa la participación. |
| RN-22 | Se admiten postulaciones para una etapa mientras haya vacantes. | Se acepta un reemplazo con el círculo en curso. |
| RN-23 | Todo contenido propuesto por una institución inicia en revisión. Se acepta un identificador válido de YouTube o un documento https de un sitio oficial terminado en `gob.mx` [verificar si se agregan otros dominios oficiales]. No se suben archivos. | Se rechaza un enlace de otro dominio. |
| RN-24 | Nadie aprueba su propio material ni el de una institución con la que tiene vínculo. Desde el incremento K revisa la administración. | El intento responde 403. |
| RN-25 | La evaluación usa tres criterios con escala de 1 a 3, sin texto libre, una vez por etapa y solo por la institución organizadora. | Se rechazan el valor 4 y una segunda evaluación. |
| RN-26 | Otra institución ve el resumen solo si la persona se postuló con ella y dio su consentimiento, que es revocable. | Sin consentimiento no se devuelve ningún dato. |
| RN-27 | No se crea una cuenta sin registrar la versión aceptada del aviso de privacidad. | El registro sin aceptación se rechaza. |

**RNF-08.** Las contraseñas nuevas tienen entre 15 y 128 caracteres. Las existentes siguen funcionando.

Siguen vigentes RN-01 a RN-10 de la versión 1, entre ellas: solo publica una institución verificada, cada representante actúa solo en su institución, una solicitud por jornada y el cupo se controla con transacción.

### Requisitos funcionales

| ID | Requisito |
|---|---|
| RF-21 | Registrar jornadas y círculos de estudio con límites de duración distintos. |
| RF-22 | Ofrecer solo municipios prioritarios y mostrar su tasa de analfabetismo, fuente y año. |
| RF-23 | Registrar instituciones en un proceso separado, sin acceso hasta que la administración las autorice. |
| RF-24 | Publicar vacantes de asesor por círculo, con lengua, variante, requisitos y apoyo ofrecido. |
| RF-25 | Dividir el círculo en etapas, con renovación y evaluación de la persona asesora. |
| RF-26 | Registrar totales de personas interesadas, activas y que terminaron, sin nombres. |
| RF-27 | Permitir que la institución arme una capacitación con recursos de la biblioteca o videos de YouTube. |
| RF-28 | Revisar, aprobar, devolver o retirar contenido mediante un rol independiente. |
| RF-29 | Mostrar a otra institución un resumen de las evaluaciones, solo con consentimiento de la persona voluntaria. |
| RF-30 | Registrar la declaración de mayoría de edad y la aceptación del aviso de privacidad. |

### Duración

| Actividad | Cada etapa | Total | Sustento |
|---|---|---|---|
| Jornada | No aplica | Hasta 3 días | Jornadas nacionales del INEA de 3 días (SEP, 2026) |
| Círculo en español | Hasta 4 meses | Hasta 10 meses | 5 a 10 meses (INEA, 2014); plazo de 4 meses (INEA, 2025a) |
| Círculo bilingüe | Hasta 6 meses | Hasta 24 meses, con prórroga justificada | 18 a 24 meses en promedio (INEA, 2014); plazo de 6 meses (INEA, 2025a) |

### Requisitos de asesor

| Requisito | En español | Bilingüe | Fuente |
|---|---|---|---|
| Edad | 18 años o más | 18 años o más | INEA (2025b) |
| Estudios | Nivel medio superior | Secundaria, para alfabetización | INEA (2025b) |
| Lengua | Español | Conocer y usar la lengua del grupo, con su variante | INEA (2025a); INALI (s. f.) |
| Formación inicial | 24 horas o más | 48 horas o más | INEA (2014), duración deseable |
| Personas por asesor | Hasta 14 | Hasta 5 | INEA (2025a), topes del pago por persona, usados como referencia |

La institución comprueba edad, estudios y lengua fuera del sistema y confirma que lo hizo. Las horas de formación y el número de personas por asesor son **referencias que se muestran**, no bloqueos. Lo que bloquea es que falte la confirmación (RN-21). «Promotor» es quien apoya una jornada; «asesor» y «asesor bilingüe» se deducen del tipo de círculo. No se guardan como roles.

### Permisos

| Acción | Visitante | Voluntariado | Representante | Revisor | Administración |
|---|---|---|---|---|---|
| Ver jornadas, círculos publicados y biblioteca pública | sí | sí | sí | sí | sí |
| Postularse a jornadas o como asesor | no | **sí** | no | no | no |
| Crear jornadas, círculos, vacantes y capacitaciones | no | no | **solo su institución** | no | no |
| Resolver postulaciones y evaluar asesores | no | no | **solo su institución** | no | no |
| Aprobar, devolver o retirar contenido | no | no | no | **sí, nunca lo propio ni lo de su institución** | no |
| Autorizar instituciones y revisar materiales | no | no | no | no | **sí** |
| Ver evaluaciones completas | no | **solo las propias** | las que su institución hizo | no | no |
| Ver resumen de otras instituciones | no | no | solo con postulación y consentimiento | no | no |

`voluntario` y `representante` nunca se combinan. `revisor_contenido` ya no se usa desde el incremento K (sigue en la base porque la migración 013 lo crea en cada despliegue); la administración revisa los materiales y RN-24 se comprueba igual. Nadie se asigna roles por una ruta pública. El frontend oculta opciones; **el permiso siempre se comprueba en el backend**.

## 5. Fase 0: preparación

1. Revisa rama, commit, cambios sin guardar y diferencias entre `main` y `feat/demo-publica`. Si hay cambios sin guardar, no los toques: avisa.
2. Instala dependencias y ejecuta las pruebas del backend y `npm run build` del frontend. Reporta el número real.
3. Confirma que hay PostgreSQL 15+ local. Si falta, da los pasos para el sistema de Carlos. En Windows usa `npm.cmd`.
4. Contrasta la sección 3 con el código y lista las diferencias.
5. Crea `AVANCE_V2.md` con las diez tarjetas DEC y las columnas Pendiente, Lista para desarrollar, En proceso (máximo 2), En revisión (máximo 2) y Terminada. DEC-01, 02, 03, 04 y 10 empiezan en «Lista para desarrollar». No pongas fechas anteriores al 8 de diciembre de 2026.
6. Crea un `CLAUDE.md` breve con las reglas de trabajo, las trampas 1 a 3 y los comandos. Si ya existe, complétalo.
7. Entrega el plan del Incremento E por archivos y espera.

## 6. Incremento E: acceso, edad, privacidad y contraseña

**Resuelve:** DEC-01, DEC-02 y DEC-10. **Migración:** `010_acceso_y_privacidad.sql`.

### Backend

- **Pruebas primero.** Separa `app.js` de `index.js` y crea la base de las pruebas de integración (sección 10).
- **`POST /api/auth/registro`** (voluntariado): exige `mayorEdad === true` y `aceptaAviso === true`. El servidor guarda la versión vigente del aviso; no confía en la que mande el cliente.
- **`POST /api/auth/registro-institucion`** (nuevo, público, con límite de peticiones): recibe nombre, correo, contraseña, aviso y datos de la organización (nombre oficial, tipo, descripción, sitio web, CLUNI si aplica). En una sola transacción crea el usuario con `tipo_registro='institucion'` y **sin fila en `usuario_rol`**, la institución `pendiente`, el vínculo `pendiente` y el enlace de correo. Conserva los bloqueos que evitan duplicados. Verifica el formato oficial de la CLUNI antes de validarlo; si no lo confirmas, limita solo la longitud.
- **`POST /api/instituciones/solicitudes`** deja de crear solicitudes: responde 410 con `REGISTRO_SEPARADO`.
- **`lib/accesoCuenta.js`** (nuevo): función pura que decide si una cuenta puede entrar. Úsala en login, Google y `/me`. Las rutas con sesión que hoy no exigen rol también rechazan cuentas sin rol.

| Situación, con contraseña correcta | Respuesta |
|---|---|
| Correo sin confirmar | 403 `CORREO_PENDIENTE` (ya existe) |
| Institución pendiente | 403 `INSTITUCION_EN_REVISION`: «Tu solicitud está en revisión.» |
| Institución rechazada o revocada | 403 `INSTITUCION_SIN_ACCESO`, sin crear sesión |
| Sin rol por otra causa | 403 `CUENTA_SIN_ROL` |

  Con contraseña incorrecta la respuesta sigue siendo 401 genérica: no se revela el estado de la cuenta.
- **Google:** comprueba el acceso antes de modificar la cuenta. Si el correo no existe, no crea cuenta: redirige a `/registro` con un aviso. Como es una navegación del navegador, el rechazo es una redirección 302 a `/iniciar-sesion?error=…` sin crear sesión, no una página 403 en blanco; equivale al 403 de RN-14 y debe explicarse así en el informe.
- **Aprobar institución:** exige que la persona solicitante haya confirmado su correo (409 si no). Asigna `representante` directamente; nunca pasa por `voluntario`.
- **Rechazar o revocar:** quita `representante` si no le queda otra institución activa, cierra todas sus sesiones, no asigna otro rol y envía el motivo por correo. Corrige también la revocación individual de representantes.
- **Solicitudes antiguas** hechas desde una cuenta de voluntariado (`tipo_registro='voluntariado'`): no se aprueban (409). Al rechazarlas se cancela solo el vínculo y la persona **conserva** su cuenta de voluntariado. Indícale que use el registro de institución con otro correo. Reporta cuántas hay.
- **Cuentas anteriores sin aceptación:** pueden entrar. `POST /api/auth/aceptaciones` registra aviso y, para voluntariado, edad. Sin ambos datos, postularse responde 403 `ACEPTACION_PENDIENTE`.
- **Aceptar una postulación a jornada** exige `edadComprobada === true` y guarda quién y cuándo.
- **Contraseña:** una constante única de 15 en `lib/security.js`, usada en registro y restablecimiento. El login no valida la longitud mínima.
- Corrige los textos de correo que dicen que la cuenta «ahora es institucional» o que enlazan a «mis solicitudes».

### Frontend

- `/registro`: al elegir «Institución» aparece un formulario distinto; después, «Confirma tu correo y espera la autorización».
- Casillas **sin marcar** para edad y aviso, con enlace a la página. Las instituciones solo aceptan el aviso.
- `/aviso-de-privacidad`: identidad y domicilio del responsable, datos que se tratan, finalidades, quién los ve, derechos y medio para ejercerlos, cómo retirar el consentimiento y cambios al aviso. Coteja los artículos 14 y 15 de la ley vigente. Responsable, domicilio y contacto quedan `[completar]`. **No se publica con esos campos vacíos.**
- `/instituciones/solicitar` redirige a `/registro?tipo=institucion`. Actualiza menús, pie, página Instituciones y textos de Registro que describen el flujo anterior.
- Login muestra los mensajes nuevos. `rolPrincipal()` deja de suponer voluntariado.
- Mi espacio muestra un aviso para completar las aceptaciones faltantes.
- El panel de administración muestra CLUNI, correo confirmado, antigüedad de la solicitud y contador de pendientes.

### Datos de ejemplo

`seedDemo.js` registra aviso y edad ficticios en sus cuentas. Agrega una institución pendiente, ficticia, para demostrar el 403.

### Terminado cuando

Pasan las pruebas de RN-14, 15, 16, 19 y 27 y RNF-08; una institución pendiente recibe 403 con contraseña, el rechazo equivalente con Google, y no existe ninguna sesión suya en la base.

## 7. Incremento F: municipios, lenguas y duración

**Resuelve:** DEC-03, DEC-04 y DEC-05. **Migración:** `011_municipios_prioritarios.sql`.

### El criterio

El planteamiento parte de que 11.8 % de la población de 15 años y más de Oaxaca no sabía leer ni escribir en 2020, pero 10 de las 12 comunidades cargadas estaban por debajo de ese promedio. Ahora se usa la tasa municipal.

| Prioridad | Condición | ¿Se puede elegir? |
|---|---|---|
| Muy alta | 23.6 % o más (el doble de la tasa estatal) | Sí, aparece primero |
| Alta | Más de 11.8 % y menos de 23.6 % | Sí |
| Sin prioridad | 11.8 % o menos | No |
| Sin dato | Falta la cifra oficial | No, hasta cargarla |

Comunidades de la versión 1:

| Municipio | Tasa 2020 (%) | Resultado |
|---|---|---|
| Huautla de Jiménez | 27.9 | Se conserva |
| San Mateo del Mar | Sin dato en Data México | Pendiente |
| Miahuatlán de Porfirio Díaz | 10.8 | Sale |
| Juchitán de Zaragoza | 9.39 | Sale |
| Teotitlán del Valle | 8.41 | Sale |
| San Juan Bautista Tuxtepec | 7.11 | Sale |
| Santa María Huatulco | 6.44 | Sale |
| Huajuapan de León | 5.15 | Sale |
| San Bartolo Coyotepec | 3.32 | Sale |
| Santa Cruz Xoxocotlán | 3.07 | Sale |
| Oaxaca de Juárez | 2.68 | Sale |
| Guelatao de Juárez | 1.61 | Sale |

Municipios de la demostración, uno por región. Son una muestra que cumple el criterio, **no** los más altos de cada región:

| Región | Municipio | Tasa 2020 (%) | Prioridad |
|---|---|---|---|
| Cañada | Santa María la Asunción | 49.8 | Muy alta |
| Costa | Santiago Yaitepec | 43.5 | Muy alta |
| Mixteca | Coicoyán de las Flores | 42.7 | Muy alta |
| Valles Centrales | Coatecas Altas | 30.5 | Muy alta |
| Istmo de Tehuantepec | San Juan Guichicovi | 28.6 | Muy alta |
| Sierra Sur | San José Lachiguiri | 28.6 | Muy alta |
| Papaloapan | San José Independencia | 28.4 | Muy alta |
| Sierra Norte | Mixistlán de la Reforma | 18.7 | Alta |

San José Independencia procede del Consejo Estatal de Información Estadística y Geográfica (2021); los demás, de Data México. Ambos publican datos del Censo 2020.

### Backend

- **`lib/municipioPrioritario.js`:** `prioridad(tasa, tasaEstatal)` devuelve `muy_alta`, `alta`, `sin_prioridad` o `sin_dato`. El límite se lee de la fuente vigente; no escribas 11.8 en la lógica. Igual a la tasa estatal **no** es prioritario.
- **`GET /api/panel-institucional/municipios`:** solo prioritarios, de mayor a menor tasa, con región, prioridad, fuente, año y comunidades.
- **Crear, editar y publicar jornada** vuelven a comprobar RN-11 y RN-13 en el servidor y guardan `reglas_v2=TRUE`. Responde 422 con `MUNICIPIO_NO_PRIORITARIO`, `MUNICIPIO_SIN_DATO` o `DURACION_JORNADA`. Un borrador antiguo debe cumplir las reglas para publicarse. Las jornadas antiguas ya publicadas se conservan.
- **Duración:** 3 días **naturales** en `America/Mexico_City`. Del lunes a las 8:00 al miércoles a las 20:00 es válido; hasta el jueves a las 7:00 no, aunque sean menos de 72 horas.
- **Jornada con lenguas:** acepta de 0 a 6 combinaciones de lengua, variante opcional y prioridad, y las guarda en `jornada_lengua`.
- **Al finalizar** una jornada se pide `personasInteresadas`, un entero de 0 o más, sin nombres.
- **Carga del catálogo:** `npm run db:import:municipios -- archivo.csv`, con columnas `clave_inegi,nombre,region,tasa`. Valida todo antes de escribir, informa errores por línea, usa una transacción y admite repetirse. Vincula las filas ya cargadas por nombre. Documenta de dónde se descarga el dato oficial. No rellenes tasas faltantes: los 570 municipios se cargan cuando Carlos tenga el archivo.
- **Variantes:** `npm run db:import:variantes -- archivo.csv`, con `lengua,variante`. Carga solo variantes verificadas en el catálogo del INALI; al menos las de las comunidades de la demostración. Si no puedes consultarlo, deja la plantilla vacía y avisa que bloquea los círculos bilingües. Ajusta el `LIMIT 300`.

### Frontend

- Nueva jornada: primero municipio, con región, tasa, prioridad y «Fuente: INEGI, Censo 2020»; después comunidad. Explica por qué no aparecen todos.
- Lenguas y variantes en el formulario y al editar un borrador.
- Texto visible: «La jornada dura hasta 3 días: difunde e invita. El aprendizaje continúa en un círculo de estudio.» Hasta terminar G, omite la segunda oración.
- La ficha pública muestra la tasa del municipio, su fuente y su año. Redacta con respeto: es un dato del municipio, no una etiqueta para su gente.
- Las comunidades siguen completas en el perfil de voluntariado: la regla limita dónde se trabaja, no dónde vive quien ayuda.

### Datos de ejemplo

Sustituye las jornadas urbanas por ocho en los municipios propuestos, de 1 a 3 días, con tareas de difusión e invitación. Cambia títulos como «Círculo de lectura» o «Taller», que contradicen la regla. Agrega `--retirar-demo-v1`, que cancela **solo** las jornadas `es_demo=TRUE` de la institución demostrativa con los títulos antiguos y lo registra en el historial. No debe ejecutarse automáticamente.

### Terminado cuando

Se acepta Coicoyán de las Flores (42.7 %); se rechazan Oaxaca de Juárez (2.68 %) y San Mateo del Mar (sin dato), también con una petición directa a la API. Se aceptan 3 días y se rechazan 4. Una jornada antigua de 7 días todavía puede cerrarse.

## 8. Incremento G: círculos de estudio y asesores

**Resuelve:** DEC-06 y DEC-07, y completa DEC-04. **Migración:** `012_circulos_de_estudio.sql`.

La jornada encuentra e invita; el círculo enseña. La **lengua del grupo**, no el municipio, decide si es en español o bilingüe.

### Estados

- **Círculo:** `borrador → publicado → en_curso → concluido`. Puede cancelarse con motivo antes de concluir; al cancelarse, las solicitudes pendientes se rechazan y los asesores aceptados o activos pasan a `baja`, con aviso por correo.
- **Solicitud de asesor:** `pendiente → aceptada → activa → concluida`. También `rechazada`, `retirada` (por la persona, si está pendiente) y `baja` (aceptada o activa que deja el grupo; libera la vacante).

### Reglas que la base no puede comprobar sola

- La jornada de origen es de la misma institución y está `finalizada`. Sin jornada, se exige el motivo.
- El municipio cumple RN-13 al crear, editar y publicar.
- La lengua de un círculo bilingüe no es español.
- Las etapas tienen orden consecutivo, no se enciman y quedan dentro de las fechas del círculo.
- Para publicar hace falta al menos una etapa. Para pasar a `en_curso`, al menos un asesor activo en la primera (R14).
- Ocupan vacante `aceptada` y `activa`. Se aceptan solicitudes mientras haya vacantes y la etapa no termine, **aunque el círculo esté en curso**. Al aceptar, bloquea la etapa con `FOR UPDATE`.
- Para un círculo bilingüe, el perfil debe declarar **esa lengua y esa variante**. Declarar solo la lengua no basta.
- Continuar no es automático: la persona se postula a la siguiente etapa. Si ya tiene formación confirmada con la misma institución y tipo de círculo, la institución puede reutilizarla con un clic.
- Al cerrar una etapa: totales de personas activas y que concluyeron; los asesores activos pasan a `concluida`.

### API

| Ruta | Quién |
|---|---|
| `GET /api/circulos`, `GET /api/circulos/:id` | Público: solo publicados y en curso de instituciones verificadas, sin datos personales |
| `POST /api/postulaciones-asesor` (`etapaId`), `GET /mias`, `PATCH /:id/retirar`, `PATCH /:id/baja` | Voluntariado con edad y aviso registrados |
| `GET, POST /api/panel-institucional/instituciones/:id/circulos`; `GET, PUT …/circulos/:circuloId` | Representante; se edita en borrador |
| `PATCH …/circulos/:circuloId/estado` | Representante: publicar, iniciar, concluir o cancelar |
| `PATCH …/etapas/:etapaId/cerrar` | Representante: totales |
| `GET …/etapas/:etapaId/postulaciones` | Representante |
| `PATCH …/postulaciones-asesor/:postulacionId/decision` | Representante; aceptar exige confirmar edad, estudios y lengua |
| `PATCH …/postulaciones-asesor/:postulacionId/formacion` | Representante: horas confirmadas; activa a la persona |
| `PATCH …/postulaciones-asesor/:postulacionId/baja` | Representante: con motivo en el correo |

Las etapas se envían dentro del círculo y se guardan en la misma transacción. Crea `routes/circulos.js`, `routes/postulacionesAsesor.js` y `routes/panelCirculos.js`, en vez de alargar `panelInstitucional.js`. Extrae la comprobación de sesión y pertenencia para no copiarla. El correo de la persona se muestra a la institución solo después de aceptarla, igual que hoy.

### Frontend

- Público: `/circulos` y `/circulos/:id`, con horario, etapas, vacantes, lengua, variante, requisitos, apoyo ofrecido y tasa municipal.
- Panel institucional: vista «Círculos de estudio» con formulario por pasos (origen, tipo y lengua, fechas y horario, etapas y vacantes, revisión), solicitudes y cierre de etapa. Muestra los límites de duración antes de enviar.
- Voluntariado: vacantes compatibles con sus lenguas y «Mis postulaciones» separada en jornadas y círculos. Explica que el compromiso es por etapa.
- Datos de ejemplo: un círculo en español y, solo si hay variantes verificadas, uno bilingüe; más una vacante con el círculo en curso.

### Terminado cuando

Se aceptan 10 y 24 meses y se rechaza un día más sin prórroga; se rechazan etapas de 5 y 7 meses; no inicia quien no tiene formación confirmada; entra un reemplazo con el círculo en curso; dos aceptaciones simultáneas no rebasan las vacantes.

## 9. Incremento H: capacitación, revisión y evaluación

**Resuelve:** DEC-08 y DEC-09. **Migración:** `013_capacitacion_y_evaluacion.sql`.

### Contenido y revisión

- Estados: `en_revision → aprobado` o `devuelto`; `devuelto → en_revision` al corregir; `aprobado → retirado`. Devolver o retirar exige un comentario de 10 caracteres o más.
- `lib/youtube.js` acepta `https://www.youtube.com/watch?v=`, `https://youtu.be/` y `https://www.youtube.com/embed/`, también sin `www`. Analiza con `new URL()`, compara el dominio exacto y valida `^[A-Za-z0-9_-]{11}$`. **Guarda solo el identificador**, nunca HTML ni la URL. Prueba `youtube.com.malo.mx`, `javascript:`, usuario en la URL e identificadores largos.
- `cuerpo` guarda un resumen en texto, siempre visible aunque el video no cargue. `autor` es obligatorio al proponer.
- Lo que propone una institución nace `institucional`; solo el revisor lo hace `publica`.
- RN-24: 403 si el revisor creó el contenido o tiene vínculo con la institución que lo propuso.
- La administración asigna y retira el rol con motivo, en `decisiones_usuarios`.

### Capacitación

- La institución ordena recursos de la biblioteca pública o propios. No puede usar contenido `institucional` de otra.
- El voluntariado ve solo capacitaciones activas de instituciones verificadas y solo pasos aprobados. Marca cada paso como visto.
- Si se retira un recurso, el paso aparece «No disponible», no cuenta en el avance y se conserva el progreso.
- La capacitación **orienta; no sustituye** la formación inicial ni activa a un asesor. No genera constancia.

### Reproductor

- No hace ninguna conexión a YouTube, ni miniaturas, hasta pulsar «Cargar video». Usa `https://www.youtube-nocookie.com/embed/ID`, mínimo 200 × 200 px, sin elementos encima, con `title` y `referrerPolicy="strict-origin-when-cross-origin"`.
- En la CSP de `instalar-vps.sh` agrega `frame-src https://www.youtube-nocookie.com`. Conserva `Referrer-Policy`. No abras `script-src`.
- Agrega YouTube al aviso de privacidad, cambia su versión y vuelve a pedir la aceptación.

### Evaluación

- Tres criterios: asistencia, trato y cumplimiento. Escala: 1 necesita mejorar, 2 cumple, 3 destaca. **Sin texto libre.**
- Solo la institución organizadora, sobre una participación `concluida`, una vez. La segunda responde 409.
- La persona ve sus evaluaciones completas, con institución, etapa y fecha.
- Consentimiento desactivado por defecto: `comparte_evaluaciones_en`. Activar guarda la fecha; desactivar la borra con efecto inmediato.
- Otra institución ve un resumen (promedio por criterio y número de evaluaciones) solo si hay consentimiento **y** una solicitud `pendiente`, `aceptada` o `activa` en uno de sus círculos. Si no, responde `{ compartido: false }`, sin indicar si existen evaluaciones.
- No ordenes ni descartes personas automáticamente por su evaluación.

### API

| Ruta | Quién |
|---|---|
| `GET /api/contenidos`, `GET /api/contenidos/:id` | Público: aprobado y `publica` |
| `GET, POST /api/panel-institucional/instituciones/:id/contenidos`; `PUT …/contenidos/:contenidoId` | Representante; editar un contenido devuelto lo reenvía |
| `GET, POST …/capacitaciones`; `PUT …/capacitaciones/:capacitacionId` | Representante; incluye pasos y orden |
| `GET /api/revision/contenidos`; `PATCH /api/revision/contenidos/:id` | Revisor |
| `GET /api/capacitaciones`, `GET /:id`, `POST /:id/pasos/:pasoId/visto` | Voluntariado |
| `PATCH /api/admin/usuarios/:id/revisor` | Administración |
| `POST …/postulaciones-asesor/:postulacionId/evaluacion`; `GET …/resumen-evaluaciones` | Representante |
| `GET /api/voluntarios/me/evaluaciones`; `PATCH /api/voluntarios/me/compartir-evaluaciones` | Voluntariado |

### Frontend

`/biblioteca` y `/biblioteca/:id`; «Mi capacitación» y «Mis evaluaciones» para voluntariado; «Capacitaciones» en el panel institucional; `/revision` con lista de comprobación (abre, se reproduce, tiene autor, es adecuado); asignación de revisor en administración. Una cuenta que solo es revisora entra a `/revision`; si tiene otro rol, ve un enlace en su menú. Agrega una cuenta revisora ficticia a los datos de ejemplo.

### Terminado cuando

Un enlace de otro dominio se rechaza; el revisor no aprueba lo propio ni lo de su institución; el valor 4 y la segunda evaluación se rechazan; sin consentimiento, otra institución no recibe ningún dato.

## 10. Pruebas

Una tarjeta termina cuando pasa su prueba **positiva, negativa y de permisos**.

- **Unitarias:** cada función nueva de `lib/`, con `node --test`. Conserva las actuales; si una cambia por una RN, explica cuál y por qué.
- **Integración:** en `backend/test/integracion/`, con `fetch` contra `app` en un puerto temporal y PostgreSQL real. Solo se conectan a `TEST_DATABASE_URL`, y se niegan a correr si el nombre de la base no termina en `_test`. Nunca usan `DATABASE_URL`. Sin esa variable se marcan como omitidas, para no romper el despliegue, y en tu informe dices que **no se ejecutaron**. Controla el límite de peticiones, que es por IP y en memoria, sin desactivarlo en producción.
- **Migraciones:** aplica `schema.sql` y todas las migraciones, **dos veces**, sobre una base vacía y sobre una con datos de la versión 1.
- **Manual:** recorre la pantalla nueva en escritorio y a 375 px, con teclado y sin errores en la consola.
- **Google:** prueba la decisión con dobles de prueba; no hace falta una cuenta real.

Pruebas de permisos obligatorias: visitante (401), cada rol equivocado (403), institución A sobre recursos de B (403 o 404), cuenta sin rol, institución revocada con una sesión antigua e intento de enviar `rol`, `usuario_id` o `institucion_id` en el cuerpo.

## 11. Calidad, seguridad y accesibilidad

- SQL con parámetros; transacción cuando cambia más de una tabla; `FOR UPDATE` para cupos y cambios de estado.
- Límite de peticiones y `sameOriginWrite` en toda escritura. `Cache-Control: no-store` en respuestas privadas.
- Errores con `{ code, message }`, en español claro, sin nombres de tablas ni detalles técnicos. Códigos: 400 formato, 401 sin sesión, 403 sin permiso, 404 no existe, 409 conflicto de estado, 422 regla del negocio. Excepción: RN-19 responde 403.
- Nada personal en la URL ni en los registros del servidor.
- Cada pantalla tiene estado de carga, vacío y error; etiquetas en campos; foco visible; controles de 44 px o más; y no depende solo del color.
- El límite se muestra antes de enviar el formulario, con su porqué en una línea.

## 12. Fase final

1. Ejecuta todas las pruebas, las migraciones dos veces y el build.
2. Recorre la demostración completa: la institución se registra y no puede entrar; la administración la autoriza; crea una jornada en un municipio prioritario; una persona se postula; la jornada finaliza; nace un círculo; se publica una vacante; un asesor se postula, confirma su formación y participa; termina la etapa; se le evalúa; otra institución no ve nada hasta que hay consentimiento. Usa una base local para adelantar fechas.
3. Revisa los pendientes menores de `documentacion/PENDIENTES_REPORTE_PRUEBAS.md` contra el código, porque algunos ya están resueltos: mensaje técnico en Jornadas, página 404, `robots.txt`, `sitemap.xml` y títulos de pestaña.
4. Actualiza `README.md` y `LEEME.md` con datos reales: tablas (34), endpoints contados, pruebas contadas, roles y comandos. Entrega una lista de lo que en los documentos Word ya puede pasar de «pendiente de programar» a «implementado». No edites los Word.
5. Prepara `deploy/PASOS_V2.md`, sin ejecutarlo:
   - respaldo con `pg_dump` fuera de `/var/www/nexo-nuu`, comprobado restaurándolo en otra base;
   - SMTP configurado y probado;
   - aviso de privacidad sin `[completar]`;
   - rama correcta en `RAMA`;
   - despliegue, revisión de `pm2 logs`, `/api/health` y cabecera CSP;
   - `--retirar-demo-v1`, una sola vez;
   - cómo volver atrás: commit anterior y restauración del respaldo.

## 13. Cómo entregar cada incremento

1. Qué funciona ahora, en 3 a 5 líneas sencillas.
2. Archivos cambiados y para qué.
3. Tabla: RN, prueba, resultado real.
4. Cómo probarlo paso a paso, con comandos y cuentas de ejemplo, sin mostrar contraseñas.
5. Cómo explicarlo en la exposición: pregunta probable y respuesta corta, separando la fuente del criterio propio.
6. Pendientes, dudas y `[completar]`.
7. `AVANCE_V2.md` actualizado. Pasa la tarjeta a «En revisión»; **solo Carlos la mueve a «Terminada»**.

## 14. Preguntas abiertas

Usa la opción indicada y recuérdala en tu informe.

| Pregunta | Mientras tanto |
|---|---|
| ¿Una institución rechazada puede volver a solicitar? | No desde el sitio; contacta a la administración |
| ¿La prórroga bilingüe tiene un máximo? | No; solo exige un motivo de 30 caracteres o más |
| ¿Quién será el revisor en la demostración? | Una cuenta ficticia independiente |
| ¿Cómo se corrige una evaluación equivocada? | Por el contacto del aviso de privacidad; sin pantalla |
| ¿Responsable, domicilio y contacto del aviso? | `[completar]`; bloquea la publicación |
| ¿Fecha de entrega? | Sin dato; E y F primero |

## 15. Fuentes

Úsalas en textos del sitio y comentarios. Algunas se consultaron solo en extractos: ábrelas antes de citarlas de nuevo.

- Cámara de Diputados. (2023). Ley General de Derechos Lingüísticos de los Pueblos Indígenas. Última reforma DOF 18-10-2023. https://www.diputados.gob.mx/LeyesBiblio/pdf/LGDLPI.pdf
- Cámara de Diputados. (2025). Ley Federal de Protección de Datos Personales en Posesión de los Particulares. Última reforma DOF 14-11-2025. https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf
- Consejo Estatal de Información Estadística y Geográfica. (2021). Presentación de resultados: Papaloapan. Censo de Población y Vivienda 2020. Gobierno del Estado de Oaxaca. https://www.oaxaca.gob.mx/ceieg/wp-content/uploads/sites/64/2021/02/Region-Papaloapan_Coplade_definitivo.pdf
- Google. (s. f.). YouTube API Services: Required minimum functionality. https://developers.google.com/youtube/terms/required-minimum-functionality
- Hu, V. C., Ferraiolo, D. F., & Kuhn, D. R. (2006). Assessment of access control systems (NISTIR 7316). National Institute of Standards and Technology. https://nvlpubs.nist.gov/nistpubs/legacy/ir/nistir7316.pdf
- Instituto Nacional de Estadística y Geografía. (2021). Presentación de resultados: Oaxaca. Censo de Población y Vivienda 2020. https://www.inegi.org.mx/contenidos/programas/ccpv/2020/doc/cpv2020_pres_res_oax.pdf
- Instituto Nacional de Lenguas Indígenas. (s. f.). Catálogo de las lenguas indígenas nacionales [Cuadernillo]. https://site.inali.gob.mx/publicaciones/cuadernillo_catalogo.pdf
- Instituto Nacional para la Educación de los Adultos. (2014, 10 de abril). Reglas de Operación del INEA 2014, Anexo 3. Diario Oficial de la Federación. https://transparencia.info.jalisco.gob.mx/sites/default/files/Reglas%20de%20operaci%C3%B3n%202014_0.pdf
- Instituto Nacional para la Educación de los Adultos. (2025a, 14 de febrero). Reglas de Operación del Programa Educación para Adultos 2025. Diario Oficial de la Federación. https://inaeba.guanajuato.gob.mx/documentos/datos_abiertos/Datos_abiertos_2.pdf
- Instituto Nacional para la Educación de los Adultos. (2025b, 30 de diciembre). Lineamientos de Operación del Programa Servicios de Educación para Adultos 2026. Diario Oficial de la Federación. https://sidofqa.segob.gob.mx/notas/docFuente/5777502
- National Institute of Standards and Technology. (2025). Digital identity guidelines: Authentication and authenticator management (NIST SP 800-63B-4). https://pages.nist.gov/800-63-4/sp800-63b.html
- OWASP Foundation. (s. f.). Authorization cheat sheet. https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- Secretaría de Economía. (s. f.). Data México: perfiles de los municipios de Oaxaca, tasa de analfabetismo 2020. Recuperado el 8 de diciembre de 2026, de https://www.economia.gob.mx/datamexico/es/profile/geo/oaxaca-oa
- Secretaría de Educación Pública. (2026, 24 de abril). Boletín 149: Anuncia Mario Delgado el inicio de la Jornada Nacional de Incorporación a la Alfabetización del INEA. https://www.gob.mx/sep/prensa/boletin-149-anuncia-mario-delgado-el-inicio-de-la-jornada-nacional-de-incorporacion-a-la-alfabetizacion-del-inea

---

# Anexo: SQL de referencia

Las cuatro migraciones se probaron el 8 de diciembre de 2026 en PostgreSQL 16, en una base desechable, sobre `schema.sql` y las migraciones 001 a 009, dos veces seguidas. Resultado: 34 tablas; se comprobaron RN-11, RN-12, RN-15, RN-18 y la exigencia de variante. **No se probaron con los datos del VPS.** Cópialas en `backend/database/` en su incremento, agrega su script `db:migrate:*` y su reversa en `database/rollback/`. Si necesitas cambiarlas, explica por qué.

`reglas_v2`, `tipo_registro`, `cluni`, las columnas de comprobación y algunos campos descriptivos no aparecen en el diagrama de los documentos: son detalles necesarios para aplicar las reglas sin dañar datos anteriores.

## `010_acceso_y_privacidad.sql`

```sql
-- Incremento E (DEC-01, DEC-02). Aditiva y repetible.
BEGIN;
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS tipo_registro VARCHAR(16) NOT NULL DEFAULT 'voluntariado'
    CHECK (tipo_registro IN ('voluntariado','institucion')),
  ADD COLUMN IF NOT EXISTS mayor_edad_declarada_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS aviso_version VARCHAR(20),
  ADD COLUMN IF NOT EXISTS aviso_aceptado_en TIMESTAMPTZ;
ALTER TABLE instituciones ADD COLUMN IF NOT EXISTS cluni VARCHAR(20);
ALTER TABLE postulaciones
  ADD COLUMN IF NOT EXISTS edad_comprobada_por BIGINT REFERENCES usuarios(id),
  ADD COLUMN IF NOT EXISTS edad_comprobada_en TIMESTAMPTZ;

-- Cuentas antiguas con ambos roles: conserva representante solo si tiene un vínculo activo.
UPDATE postulaciones p SET estado='retirada', actualizada_en=now()
 WHERE p.estado='pendiente'
   AND EXISTS (SELECT 1 FROM institucion_usuario iu WHERE iu.usuario_id=p.voluntario_id AND iu.estado='activo')
   AND EXISTS (SELECT 1 FROM usuario_rol ur JOIN roles r ON r.id=ur.rol_id
               WHERE ur.usuario_id=p.voluntario_id AND r.codigo='representante');
DELETE FROM usuario_rol d USING roles r
 WHERE r.id=d.rol_id AND r.codigo IN ('voluntario','representante')
   AND (SELECT count(*) FROM usuario_rol x JOIN roles y ON y.id=x.rol_id
         WHERE x.usuario_id=d.usuario_id AND y.codigo IN ('voluntario','representante'))=2
   AND r.codigo = CASE WHEN EXISTS (SELECT 1 FROM institucion_usuario iu
         WHERE iu.usuario_id=d.usuario_id AND iu.estado='activo') THEN 'voluntario' ELSE 'representante' END;

-- RN-15: voluntariado y representante no se combinan.
CREATE OR REPLACE FUNCTION impedir_roles_en_conflicto() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE nuevo text;
BEGIN
  SELECT codigo INTO nuevo FROM roles WHERE id=NEW.rol_id;
  IF nuevo IN ('voluntario','representante') THEN
    PERFORM 1 FROM usuarios WHERE id=NEW.usuario_id FOR UPDATE; -- serializa asignaciones simultáneas
    IF EXISTS (SELECT 1 FROM usuario_rol ur JOIN roles r ON r.id=ur.rol_id
               WHERE ur.usuario_id=NEW.usuario_id AND r.codigo IN ('voluntario','representante') AND r.codigo<>nuevo) THEN
      RAISE EXCEPTION 'RN-15: roles en conflicto' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_roles_en_conflicto ON usuario_rol;
CREATE TRIGGER trg_roles_en_conflicto BEFORE INSERT OR UPDATE ON usuario_rol
  FOR EACH ROW EXECUTE FUNCTION impedir_roles_en_conflicto();
COMMIT;
```

## `011_municipios_prioritarios.sql`

```sql
-- Incremento F (DEC-03, DEC-04, DEC-05). Aditiva y repetible.
BEGIN;
CREATE TABLE IF NOT EXISTS fuentes_indicador (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(200) NOT NULL,
  anio SMALLINT NOT NULL,
  url TEXT NOT NULL,
  fecha_consulta DATE NOT NULL,
  tasa_estatal NUMERIC(5,2) NOT NULL CHECK (tasa_estatal BETWEEN 0 AND 100),
  vigente BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (nombre, anio)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_fuente_vigente ON fuentes_indicador (vigente) WHERE vigente;
CREATE TABLE IF NOT EXISTS municipios (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave_inegi CHAR(5) UNIQUE CHECK (clave_inegi ~ '^20[0-9]{3}$'), -- nula hasta cargar el catálogo oficial
  nombre VARCHAR(140) NOT NULL UNIQUE,
  region VARCHAR(100) NOT NULL
);
CREATE TABLE IF NOT EXISTS municipio_tasa (
  municipio_id BIGINT NOT NULL REFERENCES municipios(id),
  fuente_id BIGINT NOT NULL REFERENCES fuentes_indicador(id),
  tasa NUMERIC(5,2) NOT NULL CHECK (tasa BETWEEN 0 AND 100),
  PRIMARY KEY (municipio_id, fuente_id)
);
ALTER TABLE comunidades ADD COLUMN IF NOT EXISTS municipio_id BIGINT REFERENCES municipios(id);
ALTER TABLE jornadas
  ADD COLUMN IF NOT EXISTS personas_interesadas INTEGER CHECK (personas_interesadas >= 0),
  ADD COLUMN IF NOT EXISTS reglas_v2 BOOLEAN NOT NULL DEFAULT FALSE;

-- RN-11: 3 días naturales en hora de Oaxaca. Las jornadas anteriores (reglas_v2 = FALSE) no se tocan.
ALTER TABLE jornadas DROP CONSTRAINT IF EXISTS jornadas_duracion_v2;
ALTER TABLE jornadas ADD CONSTRAINT jornadas_duracion_v2 CHECK (NOT reglas_v2 OR
  (fin AT TIME ZONE 'America/Mexico_City')::date - (inicio AT TIME ZONE 'America/Mexico_City')::date <= 2);

INSERT INTO fuentes_indicador (nombre, anio, url, fecha_consulta, tasa_estatal, vigente) VALUES
  ('INEGI, Censo de Población y Vivienda', 2020,
   'https://www.inegi.org.mx/contenidos/programas/ccpv/2020/doc/cpv2020_pres_res_oax.pdf', '2026-12-08', 11.8, TRUE)
ON CONFLICT (nombre, anio) DO NOTHING;

CREATE TEMP TABLE carga (nombre text, region text, tasa numeric, alias text) ON COMMIT DROP;
INSERT INTO carga VALUES
  ('Santa María la Asunción','Cañada',49.8,NULL),
  ('Santiago Yaitepec','Costa',43.5,NULL),
  ('Coicoyán de las Flores','Mixteca',42.7,NULL),
  ('Coatecas Altas','Valles Centrales',30.5,NULL),
  ('San Juan Guichicovi','Istmo de Tehuantepec',28.6,NULL),
  ('San José Lachiguiri','Sierra Sur',28.6,NULL),
  ('San José Independencia','Papaloapan',28.4,NULL),
  ('Mixistlán de la Reforma','Sierra Norte',18.7,NULL),
  ('Huautla de Jiménez','Cañada',27.9,NULL),
  ('San Mateo del Mar','Istmo de Tehuantepec',NULL,NULL), -- sin dato localizado: no se puede elegir
  ('Miahuatlán de Porfirio Díaz','Sierra Sur',10.8,NULL),
  ('Juchitán de Zaragoza','Istmo de Tehuantepec',9.39,'Heroica Ciudad de Juchitán de Zaragoza'),
  ('Teotitlán del Valle','Valles Centrales',8.41,NULL),
  ('San Juan Bautista Tuxtepec','Papaloapan',7.11,NULL),
  ('Santa María Huatulco','Costa',6.44,NULL),
  ('Huajuapan de León','Mixteca',5.15,'Heroica Ciudad de Huajuapan de León'),
  ('San Bartolo Coyotepec','Valles Centrales',3.32,NULL),
  ('Santa Cruz Xoxocotlán','Valles Centrales',3.07,NULL),
  ('Oaxaca de Juárez','Valles Centrales',2.68,NULL),
  ('Guelatao de Juárez','Sierra Norte',1.61,NULL);
INSERT INTO municipios (nombre, region) SELECT nombre, region FROM carga ON CONFLICT (nombre) DO NOTHING;
INSERT INTO municipio_tasa (municipio_id, fuente_id, tasa)
  SELECT m.id, f.id, c.tasa FROM carga c JOIN municipios m ON m.nombre=c.nombre
  JOIN fuentes_indicador f ON f.nombre='INEGI, Censo de Población y Vivienda' AND f.anio=2020
  WHERE c.tasa IS NOT NULL ON CONFLICT DO NOTHING;
-- Cabeceras de los ocho municipios de la demostración.
INSERT INTO comunidades (nombre, municipio, region)
  SELECT nombre, nombre, region FROM carga WHERE tasa > 11.8 ON CONFLICT (nombre, municipio) DO NOTHING;
UPDATE comunidades c SET municipio_id=m.id FROM carga x JOIN municipios m ON m.nombre=x.nombre
  WHERE c.municipio_id IS NULL AND c.municipio IN (x.nombre, x.alias);
INSERT INTO lenguas (nombre) VALUES ('Mazateco'),('Chatino') ON CONFLICT (nombre) DO NOTHING;
COMMIT;
```

## `012_circulos_de_estudio.sql`

```sql
-- Incremento G (DEC-06, DEC-07). Aditiva y repetible.
BEGIN;
CREATE TABLE IF NOT EXISTS circulos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institucion_id BIGINT NOT NULL REFERENCES instituciones(id),
  comunidad_id BIGINT NOT NULL REFERENCES comunidades(id),
  jornada_id BIGINT REFERENCES jornadas(id),
  motivo_sin_jornada TEXT CHECK (char_length(trim(motivo_sin_jornada)) BETWEEN 30 AND 1000),
  creado_por BIGINT NOT NULL REFERENCES usuarios(id),
  titulo VARCHAR(220) NOT NULL,
  descripcion TEXT NOT NULL,
  tipo VARCHAR(12) NOT NULL CHECK (tipo IN ('espanol','bilingue')),
  lengua_id BIGINT REFERENCES lenguas(id),
  variante_id BIGINT,
  inicio DATE NOT NULL,
  fin DATE NOT NULL,
  motivo_prorroga TEXT CHECK (char_length(trim(motivo_prorroga)) BETWEEN 30 AND 1000),
  horario VARCHAR(200) NOT NULL,
  horas_semana NUMERIC(4,1) NOT NULL CHECK (horas_semana BETWEEN 4 AND 40),
  apoyo_ofrecido BOOLEAN NOT NULL DEFAULT FALSE,
  apoyo_detalle VARCHAR(300),
  estado VARCHAR(12) NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','publicado','en_curso','concluido','cancelado')),
  motivo_cancelacion TEXT,
  es_demo BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, tipo),
  FOREIGN KEY (lengua_id, variante_id) REFERENCES variantes(lengua_id, id),
  CONSTRAINT circulo_origen CHECK (jornada_id IS NOT NULL OR motivo_sin_jornada IS NOT NULL),                    -- RN-17
  CONSTRAINT circulo_lengua CHECK (tipo='espanol' OR (lengua_id IS NOT NULL AND variante_id IS NOT NULL)),       -- RN-20
  CONSTRAINT circulo_duracion CHECK (fin > inicio AND (                                                         -- RN-12
    (tipo='espanol' AND fin <= inicio + INTERVAL '10 months') OR
    (tipo='bilingue' AND (fin <= inicio + INTERVAL '24 months' OR motivo_prorroga IS NOT NULL)))),
  CONSTRAINT circulo_cancelacion CHECK (estado<>'cancelado' OR char_length(trim(coalesce(motivo_cancelacion,''))) >= 12)
);
CREATE TABLE IF NOT EXISTS circulo_etapas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  circulo_id BIGINT NOT NULL,
  tipo VARCHAR(12) NOT NULL, -- copia protegida por la FK compuesta; permite el CHECK de RN-18
  orden SMALLINT NOT NULL CHECK (orden > 0),
  modulo VARCHAR(200) NOT NULL,
  inicio DATE NOT NULL,
  fin DATE NOT NULL,
  vacantes SMALLINT NOT NULL CHECK (vacantes BETWEEN 1 AND 50),
  personas_activas INTEGER CHECK (personas_activas >= 0),
  personas_concluyeron INTEGER CHECK (personas_concluyeron >= 0),
  cerrada_en TIMESTAMPTZ,
  UNIQUE (circulo_id, orden),
  FOREIGN KEY (circulo_id, tipo) REFERENCES circulos(id, tipo) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT etapa_duracion CHECK (fin > inicio AND fin <= inicio +
    CASE WHEN tipo='bilingue' THEN INTERVAL '6 months' ELSE INTERVAL '4 months' END)
);
CREATE TABLE IF NOT EXISTS postulaciones_asesor (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  etapa_id BIGINT NOT NULL REFERENCES circulo_etapas(id),
  voluntario_id BIGINT NOT NULL REFERENCES perfiles_voluntario(usuario_id),
  estado VARCHAR(12) NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente','aceptada','activa','concluida','rechazada','retirada','baja')),
  requisitos_confirmados_por BIGINT REFERENCES usuarios(id), -- edad, estudios y lengua
  requisitos_confirmados_en TIMESTAMPTZ,
  formacion_horas SMALLINT CHECK (formacion_horas BETWEEN 1 AND 500),
  formacion_confirmada_por BIGINT REFERENCES usuarios(id),
  formacion_confirmada_en TIMESTAMPTZ,
  creada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (etapa_id, voluntario_id),
  CONSTRAINT asesor_requisitos CHECK (estado NOT IN ('aceptada','activa','concluida') OR requisitos_confirmados_en IS NOT NULL),
  CONSTRAINT asesor_formacion CHECK (estado NOT IN ('activa','concluida') OR formacion_confirmada_en IS NOT NULL)   -- RN-21
);
CREATE INDEX IF NOT EXISTS idx_circulos_estado_inicio ON circulos(estado, inicio);
CREATE INDEX IF NOT EXISTS idx_postulaciones_asesor_etapa ON postulaciones_asesor(etapa_id, estado);
CREATE INDEX IF NOT EXISTS idx_postulaciones_asesor_persona ON postulaciones_asesor(voluntario_id, creada_en DESC);
COMMIT;
```

## `013_capacitacion_y_evaluacion.sql`

```sql
-- Incremento H (DEC-08, DEC-09). Repetible.
BEGIN;
INSERT INTO roles (codigo, descripcion) VALUES ('revisor_contenido','Revisa y aprueba materiales de capacitacion')
ON CONFLICT (codigo) DO NOTHING;
ALTER TABLE decisiones_usuarios DROP CONSTRAINT IF EXISTS decisiones_usuarios_accion_check;
ALTER TABLE decisiones_usuarios ADD CONSTRAINT decisiones_usuarios_accion_check
  CHECK (accion IN ('bloquear','desbloquear','otorgar_admin','retirar_admin','otorgar_revisor','retirar_revisor'));

-- contenidos existe desde la versión 1, sin endpoint: se cambian sus estados.
ALTER TABLE contenidos DROP CONSTRAINT IF EXISTS contenidos_estado_check;
UPDATE contenidos SET estado = CASE estado WHEN 'borrador' THEN 'en_revision' WHEN 'publicado' THEN 'aprobado' ELSE 'retirado' END
  WHERE estado IN ('borrador','publicado','archivado');
ALTER TABLE contenidos ALTER COLUMN estado SET DEFAULT 'en_revision';
ALTER TABLE contenidos ADD CONSTRAINT contenidos_estado_check CHECK (estado IN ('en_revision','aprobado','devuelto','retirado'));
ALTER TABLE contenidos
  ADD COLUMN IF NOT EXISTS youtube_id CHAR(11) CHECK (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  ADD COLUMN IF NOT EXISTS autor VARCHAR(200),
  ADD COLUMN IF NOT EXISTS visibilidad VARCHAR(14) NOT NULL DEFAULT 'publica' CHECK (visibilidad IN ('publica','institucional')),
  ADD COLUMN IF NOT EXISTS institucion_id BIGINT REFERENCES instituciones(id),
  ADD COLUMN IF NOT EXISTS revisado_por BIGINT REFERENCES usuarios(id),
  ADD COLUMN IF NOT EXISTS revisado_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS comentario_revision VARCHAR(1000);
ALTER TABLE contenidos DROP CONSTRAINT IF EXISTS contenido_revisor_distinto;
ALTER TABLE contenidos ADD CONSTRAINT contenido_revisor_distinto CHECK (revisado_por IS NULL OR revisado_por <> creado_por);

CREATE TABLE IF NOT EXISTS capacitaciones (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institucion_id BIGINT NOT NULL REFERENCES instituciones(id),
  titulo VARCHAR(220) NOT NULL,
  descripcion TEXT,
  activa BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS capacitacion_pasos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  capacitacion_id BIGINT NOT NULL REFERENCES capacitaciones(id),
  contenido_id BIGINT NOT NULL REFERENCES contenidos(id),
  orden SMALLINT NOT NULL CHECK (orden > 0),
  UNIQUE (capacitacion_id, contenido_id),
  UNIQUE (capacitacion_id, orden) DEFERRABLE INITIALLY DEFERRED -- permite reordenar en una transacción
);
CREATE TABLE IF NOT EXISTS capacitacion_progreso (
  paso_id BIGINT NOT NULL REFERENCES capacitacion_pasos(id) ON DELETE CASCADE,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  visto_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (paso_id, usuario_id)
);
CREATE TABLE IF NOT EXISTS evaluaciones_asesor (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  postulacion_asesor_id BIGINT NOT NULL UNIQUE REFERENCES postulaciones_asesor(id),
  asistencia SMALLINT NOT NULL CHECK (asistencia BETWEEN 1 AND 3),
  trato SMALLINT NOT NULL CHECK (trato BETWEEN 1 AND 3),
  cumplimiento SMALLINT NOT NULL CHECK (cumplimiento BETWEEN 1 AND 3),
  evaluado_por BIGINT NOT NULL REFERENCES usuarios(id),
  fecha TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE perfiles_voluntario ADD COLUMN IF NOT EXISTS comparte_evaluaciones_en TIMESTAMPTZ; -- NULL = no comparte
CREATE INDEX IF NOT EXISTS idx_contenidos_revision ON contenidos(estado, creado_en);
COMMIT;
```
