# Nexo Ñuu v2: tablero de avance

Columnas: Pendiente → Lista para desarrollar → En proceso (máximo 2) → En revisión (máximo 2) → Terminada.
Solo Carlos mueve una tarjeta a «Terminada».

| Tarjeta | Inc. | Columna | Fecha | Nota |
|---|---|---|---|---|
| DEC-01 Acceso institucional | E | Lista para desarrollar | 2026-12-08 | |
| DEC-02 Mayoría de edad y aviso de privacidad | E | Lista para desarrollar | 2026-12-08 | |
| DEC-10 Contraseña de 15 caracteres | E | Lista para desarrollar | 2026-12-08 | |
| DEC-03 Municipios prioritarios | F | Lista para desarrollar | 2026-12-08 | |
| DEC-04 Lenguas y variantes | F | Lista para desarrollar | 2026-12-08 | |
| DEC-05 Duración de la jornada | F | Pendiente | 2026-12-08 | |
| DEC-06 Círculos de estudio | G | Pendiente | 2026-12-08 | |
| DEC-07 Asesores | G | Pendiente | 2026-12-08 | |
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
