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
| DEC-08 Capacitación y revisión de contenido | H | Pendiente | 2026-12-08 | |
| DEC-09 Evaluación de la persona asesora | H | Pendiente | 2026-12-08 | |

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
