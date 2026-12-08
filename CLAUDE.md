# Nexo Ñuu: reglas para trabajar en este repositorio

Plataforma web gratuita que vincula instituciones y voluntariado para apoyar la alfabetización en Oaxaca. La plataforma organiza; las instituciones enseñan. El plan vigente está en `PROMPT_NEXO_NUU_V2.md` y el avance en `AVANCE_V2.md`. `PROMPT_ROLES_CAPACITACION_EVALUACION.md` quedó sustituido: no construir nada de él.

## Reglas de trabajo

- Responder en español sencillo: Carlos debe poder explicar el código en su exposición.
- Hacer solo el incremento pedido. Leer los archivos antes de editarlos. Si el código contradice una regla RN, gana la RN.
- Arquitectura: `routes/` (HTTP, permisos y SQL con parámetros), `lib/` (reglas puras con pruebas), `services/` (correo). Sin ORM, TypeScript, controladores, repositorios ni dependencias nuevas sin preguntar.
- Reutilizar `PanelLayout`, `Tarjeta`, `Vacio`, `AccionConMotivo`, `Icon`, `CampoPassword` y el CSS existente.
- Una rama por incremento (`feat/v2-e-acceso`, `feat/v2-f-municipios`, `feat/v2-g-circulos`, `feat/v2-h-capacitacion`). Commits locales pequeños. **Sin push, merge, despliegue ni cambios en el VPS sin autorización expresa.**
- Migraciones solo en bases locales y desechables. Antes de migrar, mostrar a qué base se conecta (sin contraseña).
- El repositorio es público: nada de `.env`, contraseñas, respaldos ni datos personales.
- No inventar claves del INEGI, tasas, variantes, citas ni resultados: marcar `[completar]` o `[verificar]`.
- Nunca decir que una prueba pasó sin ejecutarla.
- El permiso siempre se comprueba en el backend; el frontend solo oculta opciones.

## Trampas que rompen el despliegue

1. **`deploy/instalar-vps.sh` ejecuta todas las migraciones `database/0*.sql` en cada despliegue**, sin registro de aplicadas. Toda migración nueva debe poder repetirse. Las reversas van en `database/rollback/`, nunca en `database/`.
2. **La 009 vuelve a crear en cada despliegue los CHECK de `decisiones_institucionales.accion` y `jornadas_historial.accion`.** Si se agregan acciones nuevas a esas tablas, el siguiente despliegue falla. Reutilizar las existentes. `decisiones_usuarios` sí se puede ampliar.
3. **Un CHECK `NOT VALID` también se aplica al actualizar filas antiguas.** Por eso las reglas nuevas de duración usan `jornadas.reglas_v2`: las jornadas anteriores se pueden cerrar o cancelar.

## Comandos (Windows: usar `npm.cmd` en PowerShell)

```powershell
npm.cmd --prefix backend test                 # pruebas unitarias e integración (node --test)
npm.cmd --prefix frontend run build           # build de producción
npm.cmd --prefix backend run dev              # API en http://localhost:3001
npm.cmd --prefix frontend run dev             # sitio en http://localhost:5173
npm.cmd --prefix backend run db:seed:demo -- --confirmar
```

Pruebas de integración: definir `TEST_DATABASE_URL` con una base cuyo nombre termine en `_test`. Sin esa variable se omiten (y hay que decirlo en el informe).
