# Nexo Ñuu v2: tablero de avance

Columnas: Pendiente → Lista para desarrollar → En proceso (máximo 2) → En revisión (máximo 2) → Terminada.
Solo Carlos mueve una tarjeta a «Terminada».

| Tarjeta | Inc. | Columna | Fecha | Nota |
|---|---|---|---|---|
| DEC-01 Acceso institucional | E | En revisión | 2026-12-08 | Rama `feat/v2-e-acceso` |
| DEC-02 Mayoría de edad y aviso de privacidad | E | En revisión | 2026-12-08 | Rama `feat/v2-e-acceso` |
| DEC-10 Contraseña de 15 caracteres | E | En revisión | 2026-12-08 | Rama `feat/v2-e-acceso` |
| DEC-03 Municipios prioritarios | F | En revisión | 2026-12-08 | Rama `feat/v2-f-municipios` |
| DEC-04 Lenguas y variantes | F | En revisión | 2026-12-08 | Rama `feat/v2-f-municipios`. Variantes del INALI sin cargar `[completar]` |
| DEC-05 Duración de la jornada | F | En revisión | 2026-12-08 | Rama `feat/v2-f-municipios` |
| DEC-06 Círculos de estudio | G | En revisión | 2026-12-08 | Rama `feat/v2-g-circulos`. Sin círculo bilingüe de ejemplo: faltan variantes `[completar]` |
| DEC-07 Asesores | G | En revisión | 2026-12-08 | Rama `feat/v2-g-circulos` |
| DEC-08 Capacitación y revisión de contenido | H | En revisión | 2026-12-08 | Rama `feat/v2-h-capacitacion` |
| DEC-09 Evaluación de la persona asesora | H | En revisión | 2026-12-08 | Rama `feat/v2-h-capacitacion` |

## Fase 0 (2026-12-08)

- Rama de partida: `main` en `11520f6` (dos commits de README sobre `9b2759d`). `feat/demo-publica` está en `9b2759d`: no tiene nada que `main` no tenga. `origin/main` va un commit adelante (`497023e`, solo «refresh GitHub contributors»).
- Sin guardar al empezar: `.claude/` y `PROMPT_ROLES_CAPACITACION_EVALUACION.md` (no se tocaron).
- Pruebas del backend: **64 pasan, 0 fallan** (`node --test`). Build del frontend: correcto.
- PostgreSQL local: 18.6 en el puerto 5432 (también hay un servicio 16). Base `nexo_nuu` con 24 tablas.
- Node local: v24.21 (el documento pide 20 o más: cumple).

### Diferencias con la sección 3 del prompt

| Punto del prompt | Lo que hay en el código |
|---|---|
| Revisado en el commit `497023e` | Ese commit está en `origin/main`; local `main` está en `11520f6`. El código de la aplicación es el mismo. |
| 52 endpoints más `/api/health` | Coincide: 52. |
| 64 pruebas unitarias | Coincide: 64. |
| 24 tablas, migraciones 001 a 009 | Coincide. |
| `variantes` vacía | Coincide (0 filas). `contenidos` también está vacía. |
| Datos locales | La base local tiene **una cuenta con voluntario y representante a la vez**: la migración 010 la corrige. |

## Incremento E: acceso, edad, aviso de privacidad y contraseñas (2026-12-08)

Rama `feat/v2-e-acceso`. Sin push ni merge.

- Pruebas del backend con `TEST_DATABASE_URL` (base `nexo_nuu_test`): **92 pasan, 0 fallan** (79 unitarias y 13 de integración). Sin esa variable las 13 de integración se omiten.
- Migración 010 aplicada dos veces seguidas sin error en `nexo_nuu_test` (vacía) y en `nexo_nuu_v1copia_test` (copia de la base local de la versión 1). En la copia: 0 cuentas con dos roles y 0 solicitudes antiguas pendientes después de migrar.
- La base local `nexo_nuu` **no se migró**.
- Build del frontend: correcto.
- Revisado en el navegador (API contra `nexo_nuu_v1copia_test`): registro de institución, aviso de privacidad, ingreso de una institución en revisión (403 sin sesión), bandeja de la administración con CLUNI y correo confirmado, aprobación, y casilla de comprobación de edad en postulaciones (escritorio y 375 px).
- Pendiente para publicar: los datos `[completar]` del aviso de privacidad y el cotejo `[verificar]` con los artículos 14 y 15 de la LFPDPPP.

## Incremento F: municipios prioritarios, lenguas y duración (2026-12-08)

Rama `feat/v2-f-municipios` (sale de `feat/v2-e-acceso`). Sin push ni merge.

- **Aviso sobre el límite del tablero:** «En revisión» admite 2 tarjetas y ahora hay 6 (E y F), porque Carlos pidió todos los incrementos seguidos. Solo Carlos puede pasarlas a «Terminada».
- Pruebas del backend con `TEST_DATABASE_URL` (`nexo_nuu_test`): **121 pasan, 0 fallan** (99 unitarias y 22 de integración).
- Migración 011 aplicada dos veces seguidas sin error en `nexo_nuu_test` y en `nexo_nuu_v1copia_test`. La base local `nexo_nuu` **no se migró**.
- Semilla probada en `nexo_nuu_v1copia_test`: 8 jornadas nuevas (1 a 3 días, todas en municipios prioritarios); repetirla no duplica. `--retirar-demo-v1` canceló las 9 jornadas demo de la versión 1 y repetirlo canceló 0.
- Build del frontend: correcto. Revisado en el navegador el formulario nuevo (municipio → comunidad, tasa, prioridad y fuente; lenguas).
- **Bloqueo para G:** `variantes` sigue vacía. El catálogo del INALI (inali.gob.mx/clin-inali) respondió 404 el 2026-12-08; `backend/datos/variantes_inali.csv` quedó como plantilla vacía.
- **Pendiente:** cargar los 570 municipios con `db:import:municipios` cuando Carlos tenga el archivo oficial (`backend/datos/LEEME_DATOS.md`).

## Incremento G: círculos de estudio y personas asesoras (2026-12-08)

Rama `feat/v2-g-circulos` (sale de `feat/v2-f-municipios`). Sin push ni merge.

- «En revisión» tiene ahora 8 tarjetas (E, F y G), por la misma razón que en F. Solo Carlos puede pasarlas a «Terminada».
- Pruebas del backend con `TEST_DATABASE_URL` (`nexo_nuu_test`): **140 pasan, 0 fallan** (109 unitarias y 31 de integración; 10 unitarias y 9 de integración son nuevas de G). Sin esa variable: 109 pasan y 31 se omiten.
- Migración 012 aplicada dos veces seguidas sin error en `nexo_nuu_test` y en `nexo_nuu_v1copia_test`. La base local `nexo_nuu` **no se migró**.
- Semilla probada dos veces en `nexo_nuu_v1copia_test`: crea un círculo en español en curso (Coatecas Altas, 2 etapas de 4 meses) con la cuenta voluntaria como asesora activa de la etapa 1 y una vacante libre; la segunda vez no duplica.
- Build del frontend: correcto. Revisado en el navegador: lista y detalle públicos, vista «Círculos de estudio» del panel (avisos de 10 meses + 1 día y de etapa de 5 meses antes de enviar, borrador guardado), solicitudes de la etapa, «Mis postulaciones» separada en jornadas y círculos, postulación a la etapa 2 y aviso de postulación repetida.
- Para no repetir código se creó `backend/src/routes/comun.js` (sesión y pertenencia a la institución, municipio de una comunidad, fecha de hoy en Oaxaca); `panelInstitucional.js` lo usa.
- **Pendiente:** el círculo bilingüe de ejemplo y su prueba en el navegador esperan las variantes del INALI `[completar]`. Las pruebas de integración usan dos variantes ficticias que solo existen en la base de prueba.

## Incremento H: capacitación, revisión de contenido y evaluación (2026-12-08)

Rama `feat/v2-h-capacitacion` (sale de `feat/v2-g-circulos`). Sin push ni merge.

- «En revisión» tiene ahora 10 tarjetas (E, F, G y H), por la misma razón que en F. Solo Carlos puede pasarlas a «Terminada».
- Pruebas del backend con `TEST_DATABASE_URL` (`nexo_nuu_test`): **156 pasan, 0 fallan** (118 unitarias y 38 de integración; 9 unitarias y 7 de integración son nuevas de H). Sin esa variable: 118 pasan y 38 se omiten.
- Migración 013 (copia del anexo) aplicada dos veces seguidas sin error en `nexo_nuu_v1copia_test`; las pruebas de integración la aplican en cada corrida sobre `nexo_nuu_test`. La base local `nexo_nuu` **no se migró**. Reversa en `database/rollback/013_capacitacion_y_evaluacion.down.sql`.
- Semilla probada dos veces en `nexo_nuu_v1copia_test`: agrega la cuenta ficticia de revisión, un material aprobado y público, uno en revisión y una capacitación activa; la segunda vez no duplica.
- Build del frontend: correcto. Revisado en el navegador (también a 375 px): biblioteca pública y recurso; bandeja `/revision` con la cuenta revisora (aprobar bloqueado hasta completar la lista, devolver con comentario); vista «Capacitaciones» del panel (comentario visible, enlace que no es de YouTube rechazado, corrección reenviada, pasos reordenados); «Mi capacitación» (paso marcado como visto); «Mis evaluaciones» (permiso activado y retirado); resumen de evaluaciones que respeta el permiso; cierre de etapa y evaluación de 1 a 3; botones de revisión en «Usuarios» de la administración.
- La política de seguridad de contenido del VPS (`deploy/instalar-vps.sh`) agrega `frame-src https://www.youtube-nocookie.com`. El video solo se carga si la persona pulsa «Cargar video».
- Aviso de privacidad: versión `2026-12-08.2` (participación, evaluaciones, permiso del resumen y YouTube). Las cuentas deberán aceptarlo de nuevo.
- **No verificado:** la reproducción de un video real de YouTube (la demostración no trae videos y no se cargó ninguno).
- **Pendiente:** responsable del aviso de privacidad `[completar]`.

## Incremento K: materiales con documento, revisión por la administración y lugar exacto (2026-12-08)

Rama `feat/v2-k-materiales-ubicacion` (sale de `feat/v2-j-flujo-sencillo`). Sin push ni merge.

- **Crear jornada:** el formulario ocupa todo el ancho; se quitó la tarjeta «Cómo sigue tu jornada» y el texto largo. La clase de los 4 pasos del voluntariado se llama ahora `v-pasos` para no chocar con `.p-pasos` de `panel.css`.
- **Materiales (RN-23 cambiada):** un material es un video de YouTube o un documento https de un sitio terminado en `gob.mx` (`lib/documento.js`) [verificar si se agregan otros dominios oficiales]. No se suben archivos. El PDF se lee dentro del sitio y siempre hay «Abrir documento original».
- **«Lo terminé»:** tabla nueva `contenido_progreso`; aparece en «Mis avances → Materiales leídos». Solo voluntariado y solo materiales aprobados y públicos.
- **Revisión (DEC-08 y RN-24 cambiadas):** la administración revisa en `/admin/materiales` (`/revision` redirige) y puede agregar materiales propios, que se publican de inmediato. Nadie decide sobre lo que creó: un material de la administración solo lo retira otra cuenta de administración. El rol `revisor_contenido` ya no da acceso ni se asigna; sigue en la base porque la migración 013 lo crea en cada despliegue.
- **Lugar exacto:** columnas opcionales `ubicacion_lat`, `ubicacion_lng` y `ubicacion_ref` en `jornadas` y `circulos`, con CHECK de que el punto esté dentro de Oaxaca. La institución lo marca en un mapa («Lugar exacto» en la gestión de la jornada o del círculo). `GET /api/ubicaciones/...` responde solo a la persona aceptada (jornada: `aceptada`; círculo: `aceptada`, `activa` o `concluida`) y a la institución; a cualquier otra cuenta, 403 sin datos. La ficha muestra el mapa y «Cómo llegar» (OpenStreetMap).
- Migración `015_materiales_y_ubicacion.sql` aplicada dos veces seguidas sin error en la base local `nexo_nuu`; las pruebas de integración la aplican en `nexo_nuu_test`. Reversa en `database/rollback/015_materiales_y_ubicacion.down.sql`.
- Pruebas del backend con `TEST_DATABASE_URL` (`nexo_nuu_test`): **170 pasan, 0 fallan**. La prueba de «asignar revisor» se cambió por una que comprueba que esa ruta ya no existe.
- Build del frontend: correcto. Revisado en el navegador: Crear jornada a todo el ancho; formulario de material con documento o video; lugar marcado en el mapa por la institución y visto por la persona asesora activa con «Cómo llegar»; PDF de gob.mx leído dentro del sitio; «Materiales leídos» en Mis avances; `/admin/materiales` con la lista de revisión.
- `deploy/instalar-vps.sh`: la política de seguridad agrega `frame-src https://gob.mx https://*.gob.mx` para el lector de PDF. **No se desplegó.**
- **Datos de prueba en `nexo_nuu`:** quedaron dos materiales «prueba K», un lugar en el círculo 1 y otro en la jornada 4. La cuenta `revisor@nexonuu.test` ya no inicia sesión.
- **No verificado:** cómo se ve el PDF en un teléfono (muchos navegadores móviles no muestran PDF dentro de la página; ahí queda el botón «Abrir documento original»).

### Ajustes del incremento K (2026-12-09)

- **Lugar al crear:** «Nueva jornada» y el paso «Fechas y horario» de «Nuevo círculo» tienen un mapa opcional para tocar el lugar y escribir una referencia. El servidor lo valida (dentro de Oaxaca) en las mismas rutas de crear y editar. La ficha explica qué falta: «se muestra cuando la institución te acepta» o «la institución todavía no marca el lugar».
- **Postulaciones de círculos:** «Postulaciones» tiene dos pestañas, Jornadas y Círculos de estudio. En la segunda aparecen las etapas con solicitudes nuevas, con Aceptar o Rechazar y la confirmación de formación. La insignia del menú y la campana cuentan también esas solicitudes.
- **Personas asesoras por etapa:** antes el formulario proponía 2 sin fuente. Ahora propone 1 y sugiere una persona asesora por cada 14 personas que aprenden (español) o por cada 5 (bilingüe). Fuente: Reglas de Operación del Programa Educación para Adultos (INEA) 2025, DOF 14/02/2025, anexo de apoyos económicos, p. 121-122 (apoyo «del educando 1 al 14» si se alfabetiza en no más de 4 meses; bilingüe «del educando 1 al 5» en no más de 6 meses). Las RO definen el círculo como un grupo de personas educandas y **no fijan cuántas personas asesoras tiene**: lo decide la institución.
- Pruebas con `nexo_nuu_test`: **171 pasan, 0 fallan**. Revisado en el navegador: aceptar una solicitud de círculo desde Postulaciones y el mapa de «Nueva jornada».

### Círculos más sencillos y revisados por la administración (2026-12-09)

- **Formulario en 4 pasos:** Datos (título, descripción, tipo y lengua) → Fechas y lugar → Etapas → Revisión.
  - El **término se llena solo** con el máximo del tipo: 10 meses en español y 24 en bilingüe. Se puede acortar.
  - Las **etapas se proponen solas** y cubren todo el círculo (español: 4 + 4 + 2 meses; bilingüe: 6 + 6 + 6 + 6).
- **Sin municipio, comunidad ni jornada de origen** (RN-13 y RN-17 actualizadas solo para círculos; las jornadas no cambian).
  - El lugar es obligatorio. Tiene un **buscador de direcciones** (Nominatim, de OpenStreetMap), consultado por el servidor con un segundo de espera entre consultas.
  - La localidad y el municipio se llenan solos y son públicos. El punto exacto sigue privado.
- **Revisión de la administración:** la institución pulsa «Enviar a revisión».
  - En **Administración → Círculos por revisar** aparecen los datos, las etapas, el mapa y una lista de comprobación.
  - La administración aprueba y publica, o devuelve con observaciones. La institución recibe un correo y un aviso en la campana.
  - Nadie revisa círculos de una institución con la que tiene vínculo.
- **Panel de círculos de la institución:**
  - una guía de 4 pasos;
  - una barra de avance (Borrador → En revisión → Publicado → En curso → Concluido);
  - un cuadro **«Qué sigue»** en cada círculo;
  - etapas con «Revisar solicitudes» resaltado cuando hay algo pendiente;
  - el mapa del lugar con «Cómo llegar».
- **Aceptar:** el botón ya no está desactivado. Al pulsarlo se piden los requisitos y luego «Sí, cumple: aceptar». El paso 2 es confirmar las horas de formación.
- **Detalles corregidos:**
  - se quitó el «Etapa 1: Etapa 1:» repetido;
  - el botón «Nuevo círculo» ya no se encima con el texto;
  - «Quitar punto» ya no ocupa todo el ancho.
- **Migración 016_circulos_revision.sql** (repetible; la reversa está en `database/rollback/`). Se probó dos veces seguidas en la base local.
- Pruebas con `nexo_nuu_test`: **175 pasan, 0 fallan**. En el navegador se revisó todo el flujo: crear con buscador, enviar, aprobar como administración, verlo en la lista pública y aceptar una solicitud.
