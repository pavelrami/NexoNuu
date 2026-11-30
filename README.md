# Nexo Ñuu

**Sistema web de vinculación comunitaria para apoyar iniciativas de alfabetización en Oaxaca.**

Nexo Ñuu es una plataforma web gratuita que reúne en un solo lugar la información sobre
iniciativas de alfabetización en Oaxaca y permite que instituciones verificadas publiquen
jornadas de trabajo comunitario y que personas voluntarias se postulen a ellas. El nombre
combina "Nexo" (conexión entre actores sociales) y "Ñuu", voz asociada con "pueblo" en
contextos de la lengua mixteca.

El proyecto se desarrolló como Proyecto Integrador de la materia SCG-1009 Gestión de
Proyectos de Software, de la carrera de Ingeniería en Sistemas Computacionales del
Instituto Tecnológico de Oaxaca (Tecnológico Nacional de México), durante el semestre
agosto-diciembre de 2026.

---

## Aviso importante antes de entrar

Para que nadie se confunda sobre qué es y qué no es este sitio:

- **No se dan clases.** La plataforma no enseña a leer ni a escribir, no evalúa
  aprendizajes y no entrega constancias ni certificados.
- **No hay convenios firmados.** El IEEA (Instituto Estatal de Educación para Adultos) y
  el INEA aparecen únicamente como información pública. Nexo Ñuu no tiene acuerdo con
  ellos ni los representa.
- **Es una versión de demostración académica.** Las jornadas y cuentas marcadas como
  demostración son ejemplos para probar el sistema, no convocatorias reales. No se ofrecen
  garantías de disponibilidad ni de respaldo.
- **No existe un padrón de personas.** El sistema nunca publica listas de personas que no
  saben leer o escribir, ni direcciones exactas de las jornadas.

---

## Acceso a la versión demo

| Recurso | Dirección |
| --- | --- |
| Sitio publicado | `https://xn--nexouu-zwa.tech/` |
| Repositorio | `https://github.com/pavelrami/NexoNuu` |
| Diseño en Figma | `https://www.figma.com/design/6t9hISGw9bZaNC9CUdA1rC/Nexo-Comunidad?node-id=0-1&t=cQw0nl7VjmvNQeaJ-1` |

Funciona en cualquier navegador actual, en computadora, tableta o teléfono. Requiere
conexión a internet. No hay aplicación móvil nativa.

---

## Contenido

1. [Qué hace el sitio](#1-que-hace-el-sitio)
2. [Para quién es: perfiles de uso](#2-para-quien-es-perfiles-de-uso)
3. [Guía rápida de uso](#3-guia-rapida-de-uso)
4. [Qué puede y qué no puede hacer cada rol](#4-que-puede-y-que-no-puede-hacer-cada-rol)
5. [Pantallas y diseño visual](#5-pantallas-y-diseno-visual)
6. [Cómo está construido](#6-como-esta-construido)
7. [Modelo de datos](#7-modelo-de-datos)
8. [API REST](#8-api-rest)
9. [Reglas de negocio y seguridad](#9-reglas-de-negocio-y-seguridad)
10. [Instalación en tu computadora](#10-instalacion-en-tu-computadora)
11. [Despliegue en el servidor](#11-despliegue-en-el-servidor)
12. [Pruebas y resultados](#12-pruebas-y-resultados)
13. [Limitaciones conocidas](#13-limitaciones-conocidas)
14. [Privacidad y datos](#14-privacidad-y-datos)
15. [Cómo se desarrolló el proyecto](#15-como-se-desarrollo-el-proyecto)
16. [Documentación del proyecto](#16-documentacion-del-proyecto)
17. [Trabajo futuro](#17-trabajo-futuro)
18. [Créditos](#18-creditos)

---

## 1. Qué hace el sitio

Nexo Ñuu está organizado en cinco módulos, que son los cinco ejes funcionales definidos
desde el modelo de negocio y que se mantuvieron sin cambios durante todo el proyecto.

| # | Módulo | Qué hace |
| --- | --- | --- |
| 1 | **Concientizar** | Muestra contenidos breves sobre la importancia de la alfabetización y la diversidad lingüística, con la fuente y la fecha de consulta de cada dato oficial. |
| 2 | **Informar** | Publica las jornadas vigentes con filtros por palabra clave, región, municipio, rango de fechas y lengua solicitada, más un esquema de las ocho regiones del estado y un mapa con 50 sedes públicas del IEEA y del INEA. |
| 3 | **Conectar** | Permite crear una cuenta, iniciar sesión y armar un perfil de voluntariado con comunidad de referencia, disponibilidad, habilidades y lenguas originarias con su variante y nivel declarados. |
| 4 | **Coordinar** | Deja que las instituciones verificadas creen, publiquen y cierren jornadas, y que resuelvan las postulaciones que reciben, con aviso por correo a la persona interesada. |
| 5 | **Dar seguimiento** | Registra el estado de cada convocatoria y postulación, guarda el avance agregado de la coordinación de cada jornada y ofrece a la administración un panel con indicadores y el estado de los servicios. |

### El recorrido completo, en una línea

Una persona **consulta** las jornadas publicadas, **crea su cuenta** y confirma su correo,
**completa su perfil**, **se postula** a la jornada que le interesa, la institución
organizadora **acepta o rechaza** la solicitud y le avisa por correo, y ambas partes
pueden **dar seguimiento** al estado de la participación.

### Lo que hace el sitio, función por función

- Consulta pública de contenidos informativos con fuente y fecha.
- Consulta pública de jornadas, con filtros combinables y etiquetas de los filtros activos.
- Ficha de detalle de cada jornada: título, descripción, comunidad, fechas, cupo e
  institución organizadora.
- Registro de cuenta con confirmación obligatoria del correo electrónico.
- Inicio de sesión con correo y contraseña, o con una cuenta de Google.
- Recuperación de contraseña mediante un enlace de un solo uso enviado por correo.
- Perfil de voluntariado con habilidades, disponibilidad, comunidad y hasta doce lenguas
  con variante y nivel.
- Mapa interactivo y vista de lista equivalente de 50 sedes públicas de alfabetización,
  con ficha de dirección y enlace de cómo llegar.
- Solicitud de alta de una institución y validación manual por la administración.
- Creación de jornadas en borrador, publicación en un segundo paso explícito y cierre.
- Postulación con un botón, sin formularios largos, y retiro de solicitudes pendientes.
- Resolución de postulaciones por la institución, con control de cupo dentro de una
  transacción y aviso por correo.
- Registro de seguimiento agregado de la coordinación de cada jornada.
- Panel de administración con indicadores operativos, mapa por región y estado de la API,
  la base de datos, el correo y el acceso con Google.
- Verificación de número telefónico por código, **en modo de prueba** (no se envían SMS
  reales).

---

## 2. Para quién es: perfiles de uso

| Perfil | Cómo se obtiene | Para qué sirve |
| --- | --- | --- |
| **Visitante** | No necesita cuenta | Leer el sitio, consultar jornadas y seguir las fuentes |
| **Voluntariado** | Toda cuenta nueva empieza aquí | Completar el perfil, ver el mapa de sedes, postularse y dar seguimiento |
| **Representante institucional** | La administración aprueba la solicitud de alta de una institución | Crear, publicar y cerrar jornadas, resolver postulaciones y registrar seguimiento |
| **Administración** | Cuenta creada por un procedimiento controlado del equipo | Validar instituciones, revisar cuentas y jornadas, supervisar la plataforma |

Un detalle que conviene saber: **toda cuenta nueva se crea como voluntariado**, incluso si
en el formulario de registro eliges "Institución". El rol institucional se obtiene solo
cuando la administración aprueba la solicitud de alta de la organización. Las cuentas de
administración no se pueden crear desde el formulario público.

---

## 3. Guía rápida de uso

### Si solo quieres mirar (visitante)

1. Entra al sitio. El menú principal tiene cinco secciones: Inicio, Jornadas,
   Voluntariado, Instituciones y Seguimiento.
2. Abre **Jornadas** para ver las convocatorias vigentes. Filtra por palabra clave,
   región, municipio, fechas, lengua solicitada u orden.
3. Toca una región en el esquema lateral para filtrar por zona. El número indica cuántas
   jornadas visibles tiene; las regiones en gris todavía no tienen comunidades registradas.
4. Abre una tarjeta para ver el detalle. Las jornadas finalizadas no aparecen aquí: se
   consultan como referencia histórica en **Seguimiento**.
5. Al pie de cada página están las fuentes de los datos oficiales con su fecha de consulta.

### Si quieres participar como voluntaria o voluntario

1. **Crea tu cuenta.** Pulsa Iniciar sesión y usa el enlace para crear una cuenta. Escribe
   tu nombre, tu correo y una contraseña de al menos 12 caracteres, y repítela.
2. **Confirma tu correo.** Busca el mensaje "Confirma tu correo · Nexo Ñuu" (revisa spam).
   El enlace funciona una sola vez y vence en 24 horas. Si venció, usa "Reenviar correo de
   verificación".
3. **Completa tu perfil** en Mi perfil: comunidad de referencia (opcional), disponibilidad
   (variable, entre semana o fines de semana), habilidades, lenguas con variante y nivel, y
   una presentación personal opcional.
4. **Explora oportunidades** en Mi espacio. Si indicaste tu región, aparecen primero las
   jornadas cercanas. Ahí mismo está el mapa de sedes.
5. **Postúlate** desde el detalle de la jornada con el botón Postularme. En las jornadas de
   demostración el botón dice "Simular postulación".
6. **Sigue tu solicitud** en Mis postulaciones. Los estados son pendiente, aceptada,
   rechazada o retirada. Cuando la institución decide, te llega un correo.
7. Si ya no puedes asistir, retira la solicitud pendiente. Ojo: después de retirarla **no
   podrás volver a postularte a esa misma jornada**.

### Si representas a una institución

1. Crea tu cuenta y confirma tu correo, igual que cualquier persona.
2. Entra a **Registrar institución** desde el menú lateral, o usa el formulario de la
   sección Instituciones.
3. Completa el nombre oficial y la descripción de actividades (obligatorios), y si quieres
   el tipo de organización y el sitio web.
4. Envía la solicitud y revisa su estado en Mis solicitudes. La administración verifica
   manualmente que la organización sea real.
5. Al aprobarse, tu cuenta pasa a representante institucional y, desde el siguiente
   ingreso, entras directo al panel institucional, que tiene cuatro vistas: Jornadas,
   Postulaciones, Nueva jornada y Seguimiento.
6. **Crea una jornada** con título, descripción, comunidad, fechas de inicio y fin, y cupo.
   Queda en borrador.
7. **Publícala** desde la vista Jornadas. Hasta ese momento no es visible al público.
8. **Resuelve las postulaciones** que recibas: revisa el perfil declarado de cada persona y
   pulsa Aceptar o Rechazar. El sistema no te deja aceptar más personas que el cupo.
9. **Cierra la jornada** cuando termine el periodo de postulación y registra el avance en
   la vista Seguimiento.

### Si administras la plataforma

1. Inicia sesión con tu cuenta de administración; entra directo al panel.
2. En **Validaciones** revisa las solicitudes pendientes, verifica manualmente la
   organización y aprueba o rechaza escribiendo el motivo, que queda registrado.
3. En **Instituciones verificadas** puedes retirar una verificación concedida; la cuenta
   vinculada vuelve a ser de voluntariado.
4. En **Panel central** consulta el resumen global: instituciones, usuarios, jornadas, cupo
   cubierto y un mapa por región.
5. Revisa el estado de los servicios: API, base de datos, correo y acceso con Google, y las
   cuentas que requieren atención.

### Problemas comunes

| Situación | Qué hacer |
| --- | --- |
| No llegó el correo de confirmación | Revisa spam y que la dirección esté bien escrita; usa "Reenviar enlace de verificación" |
| El enlace de confirmación venció | Vence a las 24 horas; solicita uno nuevo desde Iniciar sesión |
| No llega el correo para cambiar la contraseña | Solo se envía si la cuenta existe y su correo ya está verificado |
| El enlace de contraseña ya no funciona | Funciona una sola vez y vence en 30 minutos; pide otro |
| No puedo postularme | Revisa que hayas iniciado sesión con una cuenta de voluntariado y con el correo confirmado |
| No encuentro Mi espacio ni Mis postulaciones | Solo existen para cuentas de voluntariado |
| No aparecen jornadas | Puede que no haya vigentes o que los filtros sean muy estrictos; pulsa "Ver todas las próximas jornadas" |
| El mapa se ve sin imágenes de fondo | Revisa tu conexión y usa la vista de lista, que muestra las mismas sedes |
| Mi contraseña fue rechazada al registrarme | Debe tener al menos 12 caracteres |

---

## 4. Qué puede y qué no puede hacer cada rol

| Rol | Puede hacer | No puede hacer |
| --- | --- | --- |
| **Visitante** | Leer contenidos publicados, consultar jornadas vigentes con filtros e información de instituciones verificadas | Acceder a datos privados o postularse sin cuenta |
| **Voluntariado** | Editar su perfil, declarar habilidades, disponibilidad, comunidad y lenguas; consultar el mapa; postularse, retirar y consultar sus postulaciones | Aprobar su propia postulación, ver datos de otras personas voluntarias o publicar jornadas |
| **Representante institucional** | Editar la información de su organización, crear, publicar y cerrar sus jornadas, resolver postulaciones y registrar seguimientos | Publicar en nombre de terceros, ni administrar jornadas o usuarios de otras instituciones |
| **Administración** | Verificar instituciones y representantes, retirar verificaciones, consultar usuarios y jornadas, supervisar el estado de la plataforma | Publicar datos personales innecesarios ni sustituir las decisiones educativas de las instituciones |

El control se implementó como RBAC (control de acceso basado en roles) con comprobaciones
adicionales por recurso: una persona representante solo puede modificar jornadas de su
propia institución. La API **deniega por defecto** cualquier acceso no autorizado y responde
403 cuando el rol no corresponde.

---

## 5. Pantallas y diseño visual

### Diseño en Figma

El diseño de referencia vive en Figma, en el archivo **Nexo Comunidad**:

https://www.figma.com/design/6t9hISGw9bZaNC9CUdA1rC/Nexo-Comunidad?node-id=0-1

El archivo contiene cuatro marcos de 1440 px de ancho en la página principal:

| Marco | Pantalla | Qué contiene |
| --- | --- | --- |
| Frame 1 | **Inicio, parte superior** | Encabezado con logotipo y navegación (Inicio, Jornadas, Voluntariado, Instituciones, Seguimiento), botón Iniciar sesión, titular principal, párrafo de presentación, botones "Súmate como voluntario" y "Registrar institución", tres tarjetas de cifras (voluntarios registrados, jornadas activas, comunidades vinculadas) y el bloque "¿Cómo funciona?" |
| Frame 2 | **Inicio, parte inferior** | Las cinco tarjetas numeradas de los módulos (Concientizar, Informar, Conectar, Coordinar, Dar seguimiento) con su ícono y descripción, el bloque "Impacto social" con las etiquetas Alfabetización, Apoyo comunitario e Inclusión, el croquis de ubicación y el pie de página con enlaces, contacto y redes |
| Frame 3 | **Iniciar sesión** | Columna ilustrada a la izquierda y formulario a la derecha: selector de tipo de usuario, correo, contraseña con botón de mostrar, casilla Recordarme, enlace de contraseña olvidada, botón Entrar, enlace de registro y tres tarjetas que explican qué hace cada rol |
| Frame 4 | **Jornadas** | Encabezado de la sección, pestañas Todas / Próximas / Mis postulaciones, buscador, panel de filtros con región y lengua originaria en forma de etiquetas que se quitan con un clic, contador de oportunidades encontradas, selector de orden, tarjetas de jornada con fecha, comunidad y región, institución y botones Postularme y Ver detalles, y columna derecha con el acceso al mapa interactivo y una voluntaria destacada |

Dos notas sobre el diseño:

- Las cifras, los nombres de instituciones y las personas que aparecen en las maquetas son
  **datos de ejemplo**, no información real.
- El selector de tipo de usuario del Frame 3 usa las etiquetas Voluntariado, Institución y
  Coordinación. En el sistema implementado los roles equivalentes son voluntariado,
  representante institucional y administración.

### Identidad visual

| Elemento | Valor |
| --- | --- |
| Verde azulado principal | `#075d60` |
| Verde profundo | `#083a40` |
| Verde agua | `#e9f6f2` |
| Dorado suave | `#e7b965` |
| Texto secundario | `#52646b` |
| Bordes | `#dfe9e7` |
| Fondo | blanco |
| Tipografía | DM Sans |
| Iconografía | Lucide |

### Pantallas construidas

Inicio, Jornadas con filtros y detalle, Voluntariado, Instituciones, Seguimiento, registro,
inicio de sesión, recuperación de contraseña, Mi espacio, Mi perfil, Seguridad, Mis
postulaciones, Registrar institución, panel institucional (Jornadas, Postulaciones, Nueva
jornada, Seguimiento), panel de administración (Panel central, Instituciones verificadas,
Gestión de jornadas, Usuarios y voluntariado, Validaciones), mapa de sedes y vista de lista.

### Accesibilidad y adaptabilidad

- Interfaz adaptable a computadora, tableta y teléfono, con menú lateral contraíble en
  escritorio y navegación desplegable en móvil.
- Formularios con etiquetas, navegación por teclado y contraste legible, siguiendo como
  guía WCAG 2.2 nivel AA. No se declara cumplimiento total: falta una evaluación formal.
- Toda la información del mapa tiene una **vista de lista equivalente**, para quien tenga
  mala conexión o prefiera no usar el mapa.
- La rueda del ratón solo hace zoom después de tocar el mapa, para no atrapar el
  desplazamiento de la página.

---

## 6. Cómo está construido

### Tecnologías

| Capa | Tecnología | Por qué |
| --- | --- | --- |
| Interfaz | React 19 + Vite 7, HTML y CSS | Componentes reutilizables para los cinco módulos y entorno de desarrollo rápido |
| Servidor | Node.js + Express 5 | Mismo lenguaje que la interfaz, rutas y middleware sencillos, API REST con respuestas JSON |
| Base de datos | PostgreSQL | Gratuita y abierta, con transacciones e integridad referencial, necesarias para el control de cupo |
| Correo | Servicio de correo transaccional | Confirmación de cuenta, recuperación de contraseña y aviso de resolución de postulaciones |
| Identidad externa | Inicio de sesión con Google | Alternativa al formulario propio |
| Mapas | Biblioteca de mapas sobre teselas de OpenStreetMap | Mapa de sedes sin dependencia de una clave de pago |
| Animación | Motion for React | Transiciones cortas, respetando `prefers-reduced-motion` |
| Control de versiones | Git y GitHub | Historial, ramas y solicitudes de integración |
| Tablero | GitHub Projects con flujo Kanban | Seguimiento de tareas vinculadas a incidencias |

Se consideró Java con Spring Boot como alternativa para el servidor. Se eligió Node.js
porque reduce la cantidad de tecnologías que el equipo debe mantener en un prototipo con
tiempo limitado, no porque Java sea menos capaz.

### Arquitectura de tres niveles

```
   Navegador                    Servidor                     Datos
+---------------+        +-------------------+        +----------------+
|  React + Vite |  HTTPS |  Node.js +        |  SQL   |  PostgreSQL    |
|  Componentes  | -----> |  Express          | -----> |  18 tablas     |
|  Formularios  |  JSON  |  Rutas            | params |  PK, FK, CHECK |
|  Mapa, filtros| <----- |  Controladores    | <----- |  transacciones |
+---------------+        |  Servicios        |        +----------------+
                         |  Repositorios     |
                         |  Middleware       |
                         |  (auth, permisos) |
                         +---------+---------+
                                   |
                     +-------------+-------------+
                     |             |             |
                  Correo     Google OAuth   OpenStreetMap
               transaccional   (login)       (teselas, las
                                              pide el navegador)
```

Reglas de la arquitectura:

- La interfaz **nunca** se conecta directamente a la base de datos.
- La interfaz **nunca** contiene secretos de servidor.
- Toda regla de negocio y todo permiso se comprueban en Express, no solo en React.
- Las consultas a PostgreSQL usan parámetros, nunca concatenación de cadenas.

### Estructura del código

```
nexo-nuu/
├── frontend/
│   └── src/
│       ├── pages/          Inicio, Jornadas, Voluntariado, Instituciones,
│       │                   Seguimiento, Mi espacio, panel institucional,
│       │                   panel de administración
│       ├── components/     formularios, tarjetas, filtros, mapa
│       └── services/       llamadas a la API
├── backend/
│   └── src/
│       ├── routes/         definición de endpoints
│       ├── controllers/    capa HTTP
│       ├── services/       reglas de negocio (cupo, estados, permisos finos)
│       ├── repositories/   SQL parametrizado
│       └── middleware/     autenticación y autorización
├── database/
│   └── migrations/         esquema versionado y numerado
└── docs/
    └── diagramas/          representaciones editables (UML, E-R, relacional)
```

### Ejemplo de interacción: aceptar una postulación

1. La persona representante pulsa "Aceptar" en una solicitud pendiente.
2. React envía `PATCH /api/postulaciones/:id/estado` con la credencial de sesión.
3. Express valida la sesión y comprueba que esa persona esté activa en la institución
   organizadora de la jornada.
4. Un servicio verifica el cupo y el estado. Dentro de una **transacción**, serializa la
   actualización para impedir la sobreasignación y cambia la solicitud a "aceptada".
5. La API devuelve el nuevo estado, React actualiza la vista y el servicio de correo avisa
   a la persona postulante.
6. Si la cuenta pertenece a otra institución, la API responde 403 y la base de datos no
   cambia.

---

## 7. Modelo de datos

PostgreSQL con 18 tablas. Las relaciones 1:N se representan con claves foráneas en el lado
N y las N:M con tablas puente. El esquema cumple los principios estructurales de 1FN, 2FN y
3FN para los atributos identificados.

| Tabla | PK | FK principales | Propósito |
| --- | --- | --- | --- |
| `roles` | id | - | Catálogo de permisos |
| `usuarios` | id | - | Cuenta, correo y hash de contraseña |
| `usuario_rol` | usuario_id + rol_id | ambas | Relación N:M de permisos |
| `instituciones` | id | - | Organizaciones por validar o verificadas |
| `institucion_usuario` | institucion_id + usuario_id | ambas | Representantes autorizados |
| `comunidades` | id | - | Región y municipio |
| `perfiles_voluntario` | usuario_id | usuario_id, comunidad_id | Perfil de colaboración |
| `habilidades` | id | - | Catálogo de capacidades |
| `voluntario_habilidad` | usuario_id + habilidad_id | ambas | Relación N:M de habilidades |
| `lenguas` | id | - | Catálogo de lenguas |
| `variantes` | id | lengua_id | Variante de una lengua |
| `voluntario_lengua` | id | usuario_id, lengua_id, variante_id | Nivel declarado |
| `jornadas` | id | institucion_id, comunidad_id, creado_por | Actividades institucionales |
| `jornada_lengua` | id | jornada_id, lengua_id, variante_id | Lenguas solicitadas |
| `postulaciones` | id | jornada_id, voluntario_id | Solicitud con estado |
| `seguimientos` | id | jornada_id, registrado_por | Resultado agregado y notas |
| `contenidos` | id | creado_por | Recursos y publicaciones |
| `sedes` | id | comunidad_id | Sedes públicas del IEEA y del INEA |

**Reglas de identidad:** el correo de usuario es único; existe una sola participación por
par (jornada, voluntario); el nombre de habilidad es único; cada variante pertenece a su
propia lengua; y se validan fechas y cupos con restricciones CHECK.

### Estados

- **Jornada:** borrador -> publicada -> cerrada -> finalizada, más cancelación autorizada.
- **Postulación:** pendiente, aceptada, rechazada o retirada.

---

## 8. API REST

| Ruta | Método | Acceso y objetivo |
| --- | --- | --- |
| `/api/contenidos` | GET | Público: publicaciones verificadas |
| `/api/jornadas` | GET | Público: búsqueda y filtros |
| `/api/sedes` | GET | Público: sedes del mapa y de la vista de lista |
| `/api/auth/registro` | POST | Público: crear cuenta |
| `/api/auth/verificar/:token` | GET | Público: confirmar el correo de la cuenta |
| `/api/auth/recuperar` | POST | Público: solicitar enlace de nueva contraseña |
| `/api/voluntarios/me` | PUT | Voluntariado: actualizar el propio perfil |
| `/api/instituciones` | POST | Autenticado: solicitar registro institucional |
| `/api/jornadas` | POST | Representante autorizado: crear borrador |
| `/api/jornadas/:id/publicar` | PATCH | Institución verificada: publicar |
| `/api/postulaciones` | POST | Voluntariado: postularse a una jornada |
| `/api/postulaciones/mias` | GET | Voluntariado: consultar el estado propio |
| `/api/postulaciones/:id/estado` | PATCH | Representante de la institución: resolver |
| `/api/jornadas/:id/seguimientos` | POST | Representante: registrar seguimiento |
| `/api/admin/instituciones/:id/verificar` | PATCH | Administración: moderar y validar |
| `/api/admin/resumen` | GET | Administración: indicadores y estado de servicios |

---

## 9. Reglas de negocio y seguridad

### Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-01 | Solo las instituciones verificadas publican jornadas visibles al público |
| RN-02 | Solo las personas representantes activas de la institución organizadora editan o deciden sobre sus jornadas y postulaciones |
| RN-03 | Una persona se postula una sola vez por jornada; si retira la solicitud, no puede volver a postularse a esa jornada |
| RN-04 | Fecha de inicio menor o igual que la de fin, cupo positivo y estado permitido |
| RN-05 | La aceptación no supera el cupo; el backend lo comprueba dentro de una transacción |
| RN-06 | El perfil declara lenguas, variantes y nivel de forma voluntaria; no acredita competencias docentes ni lingüísticas |
| RN-07 | Solo se publica seguimiento agregado, nunca diagnósticos personales |
| RN-08 | Los datos de demostración se identifican visiblemente como ficticios |
| RN-09 | Las jornadas finalizadas salen de las oportunidades vigentes y se consultan en Seguimiento |
| RN-10 | La recuperación de contraseña responde con el mismo aviso exista o no la cuenta |

### Medidas de seguridad implementadas

- Contraseñas almacenadas con hash adaptativo (scrypt), nunca en texto claro. Mínimo
  programado: 12 caracteres.
- Confirmación de propiedad del correo mediante enlace temporal de un solo uso, con
  vencimiento a las 24 horas. Sin correo confirmado no hay acceso privado.
- Recuperación de contraseña con token aleatorio guardado como hash, vencimiento de 30
  minutos, un solo uso, mensajes neutrales y cierre de todas las sesiones anteriores.
- Permisos comprobados en el servidor, con denegación por defecto y privilegio mínimo por
  institución y por jornada.
- Consultas SQL con parámetros.
- Secretos fuera del repositorio, en variables de entorno.
- Registro de motivo en acciones administrativas sensibles.
- Minimización de datos personales: ubicación a nivel de comunidad y municipio, nunca
  dirección exacta.
- Cuentas de administración creadas por procedimiento controlado, nunca por
  autoasignación desde el formulario.

### Pendientes de endurecimiento

Esto está documentado como trabajo abierto y conviene conocerlo antes de llevar el sistema
a producción real:

- Reforzar la unicidad canónica del correo en PostgreSQL con un índice único sobre la forma
  normalizada, para resistir solicitudes concurrentes.
- Revisar el mínimo de contraseña contra NIST SP 800-63B-4, que recomienda 15 caracteres
  cuando la contraseña es el único factor.
- Sustituir los limitadores de peticiones en memoria por un control que sobreviva a
  reinicios y despliegues.
- Revisar la protección CSRF: la comprobación de origen rechaza un origen distinto, pero
  deja pasar solicitudes sin cabecera Origin.
- Confirmar que el modo de correo por consola queda prohibido en producción y que las
  simulaciones de demostración no pueden activarse manipulando la interfaz.

---

## 10. Instalación en tu computadora

### Requisitos

- Node.js 20 o superior y npm
- PostgreSQL 15 o superior
- Git

### Pasos

```bash
# 1. Clonar el repositorio
git clone https://github.com/pavelrami/NexoNuu.git
cd NexoNuu

# 2. Crear la base de datos y su usuario
createdb nexonuu
# o desde psql:
#   CREATE DATABASE nexonuu;
#   CREATE USER nexonuu_app WITH PASSWORD 'tu-password';
#   GRANT ALL PRIVILEGES ON DATABASE nexonuu TO nexonuu_app;

# 3. Backend: dependencias y variables de entorno
cd backend
npm install
cp .env.example .env      # edita el archivo con tus valores

# 4. Aplicar las migraciones en orden
npm run migrate           # ejecuta database/migrations en secuencia

# 5. Sembrar los catálogos controlados
npm run seed              # roles, habilidades, lenguas y variantes,
                          # comunidades y las 50 sedes públicas

# 6. Levantar la API
npm run dev               # por omisión en http://localhost:3000

# 7. Frontend, en otra terminal
cd ../frontend
npm install
cp .env.example .env      # apunta la URL de la API
npm run dev               # por omisión en http://localhost:5173
```

### Variables de entorno

Revisa el archivo `.env.example` del repositorio, que es la referencia exacta. Las
variables que el sistema necesita cubren estos grupos:

| Grupo | Para qué |
| --- | --- |
| Conexión a PostgreSQL | Host, puerto, base, usuario y contraseña, o una cadena de conexión |
| Secreto de sesión | Firma de las credenciales de sesión |
| Correo transaccional | Clave del proveedor, dominio y dirección emisora, y el modo de envío |
| Google OAuth | Identificador y secreto de cliente, y la URL de retorno |
| URL pública del sitio | Para armar los enlaces de confirmación y de recuperación |
| Entorno | `development` o `production` |

Reglas que no conviene romper:

- El archivo `.env` **nunca** se sube al repositorio. El `.gitignore` ya lo excluye, junto
  con las dependencias y los archivos de configuración local.
- El modo de correo por consola solo sirve en desarrollo; el propio servicio lo prohíbe
  cuando el entorno es producción.
- Nunca se registran tokens ni URLs completas en los logs de producción.

### Cambios de esquema

El esquema se modifica **solo** mediante migraciones numeradas y probadas. No se vuelve a
ejecutar `schema.sql` sobre una base con datos. Antes de crear un índice único sobre un
campo existente, hay que verificar que no haya conflictos en los datos actuales.

---

## 11. Despliegue en el servidor

La versión demo corre en un servidor privado virtual (VPS) con Ubuntu. La primera opción
evaluada fue una plataforma de nube comercial; su configuración resultó más compleja y
costosa de lo necesario para una demostración académica corta, así que el equipo migró a un
VPS de un proveedor de alojamiento convencional. Este cambio quedó registrado como la
materialización del riesgo R9 del plan.

Pasos del despliegue, en el orden en que se ejecutaron:

1. **Preparar el sistema operativo.** Actualizar paquetes, crear un usuario sin privilegios
   de administrador, configurar acceso por llave SSH y levantar el cortafuegos dejando
   abiertos solo los puertos necesarios.
2. **Instalar el entorno de ejecución.** Node.js, un gestor de procesos que mantiene la API
   en marcha y la reinicia ante un fallo, y PostgreSQL con una base de datos y un usuario
   dedicados. La base **no** se expone a internet.
3. **Cargar el esquema.** Ejecutar las migraciones versionadas y sembrar los catálogos
   controlados: roles, habilidades, lenguas y variantes, comunidades y las 50 sedes.
4. **Compilar el frontend.** Generar los archivos estáticos con Vite y publicarlos a través
   del servidor web, que además actúa como proxy inverso hacia la API.
5. **Certificado y secretos.** Emitir e instalar el certificado para servir el sitio por
   HTTPS, y cargar las variables de entorno con los secretos fuera del repositorio.
6. **Verificar.** Recorrer el flujo completo en el entorno publicado y revisar el panel de
   administración, que informa el estado de la API, la base de datos, el correo y el acceso
   con Google.

Una advertencia sobre el correo: enviar mensajes con un dominio autenticado requiere
administrar los registros DNS (SPF y DKIM) de un dominio propio. No conviene suponer que
una etiqueta DNS asignada por el proveedor de nube permite administrar esos registros.

---

## 12. Pruebas y resultados

Las pruebas se ejecutaron al cierre de cada incremento y en una regresión final sobre el
entorno publicado. Cada escenario quedó registrado con responsable, fecha, resultado y
evidencia.

| Escenario | Prueba mínima |
| --- | --- |
| Registro y confirmación de correo | Rechazar contraseña menor a 12 caracteres; invalidar el enlace tras un uso y a las 24 horas |
| Recuperación de contraseña | Responder con el mismo aviso exista o no la cuenta; caducar el enlace a los 30 minutos |
| Perfil con lengua y variante | Guardar una variante congruente con su lengua; rechazar combinaciones inválidas |
| Publicación de jornada | Rechazar la publicación si la institución está pendiente de verificación |
| Postulación | Rechazar duplicados, jornadas cerradas y cuentas que no sean de voluntariado |
| Resolución de postulación | Rechazar a un usuario de otra institución y el sobrecupo; enviar el correo de aviso |
| Seguimiento | Guardar un resumen agregado, sin datos de personas beneficiarias |
| Consulta del mapa | Mostrar las mismas sedes en el mapa y en la vista de lista |

### Métricas y resultados

| Métrica | Fórmula | Meta | Resultado |
| --- | --- | --- | --- |
| Adecuación funcional | (casos aprobados / casos ejecutados) x 100 | >= 95 % | Meta alcanzada, sin defectos críticos pendientes |
| Capacidad de interacción | (tareas sin ayuda / tareas intentadas) x 100 | >= 85 % | Meta alcanzada |
| Seguridad | (intentos indebidos bloqueados / intentos negativos) x 100 | 100 % | Meta alcanzada en la batería definida |

Estos valores corresponden al conjunto de escenarios que definió el equipo y a un grupo
reducido de personas usuarias de prueba. No son una evaluación independiente ni una
certificación, y un 100 % de pruebas negativas superadas no significa seguridad absoluta.

### Incidencias corregidas durante las pruebas

El comportamiento del desplazamiento de la página al interactuar con el mapa, la
visibilidad de jornadas finalizadas entre las oportunidades vigentes, y el mensaje que
recibe una cuenta institucional al intentar postularse.

---

## 13. Limitaciones conocidas

- **Sin clases ni certificación.** No enseña, no evalúa, no expide constancias.
- **Sin instituciones confirmadas.** Las sedes del mapa son información pública y no
  implican convenio con el IEEA ni con el INEA.
- **Cobertura piloto.** La evaluación se limitó a pocas personas de prueba con datos
  ficticios. No se promete operación estatal.
- **Sin ejecución presencial.** No administra transporte, contratación, alimentación,
  materiales ni la realización física de las jornadas.
- **Soporte lingüístico limitado.** No traduce el contenido a lenguas originarias; solo
  registra las lenguas y variantes que cada persona declara.
- **Verificación telefónica en modo de prueba.** No se envían SMS reales: el código se
  genera en el servidor solo para demostrar el flujo, y el paso es opcional.
- **Sin funciones avanzadas.** No hay aplicación móvil nativa, emparejamiento con
  inteligencia artificial, chat en tiempo real ni interoperabilidad automática con bases
  institucionales.
- **Disponibilidad no garantizada.** Es una demostración académica, sin respaldo ni soporte
  de nivel de producción.
- **Aviso de privacidad en preparación.** Se publicará como una página del sitio.
- **Ubicaciones aproximadas.** Las sedes del mapa se ubican al centro de cada localidad,
  salvo la sede central, que está a nivel de calle. Cada ficha lo advierte.

---

## 14. Privacidad y datos

- Se piden solo los datos necesarios: nombre, correo y contraseña, y de forma opcional
  comunidad, disponibilidad, habilidades y lenguas.
- La contraseña nunca se guarda en claro.
- No se publican listas de personas beneficiarias ni direcciones exactas de jornadas.
- Los datos de las sedes del mapa son información pública del IEEA y del INEA; no se
  incluyen nombres ni teléfonos de personas responsables.
- Al abrir el mapa, el navegador de la persona pide las imágenes directamente a
  OpenStreetMap, que puede ver su dirección IP. El manual lo advierte y la vista de lista
  es la alternativa.
- El tratamiento de datos se diseñó bajo criterios de minimización, consentimiento y
  legislación mexicana aplicable. El aviso formal está en preparación.
- Ninguna credencial, token, código de verificación o dato personal se comparte por chat,
  logs públicos ni GitHub.

---

## 15. Cómo se desarrolló el proyecto

### Dirección y modelo de desarrollo

La dirección del proyecto siguió principios del PMI, con los cinco grupos de procesos
(inicio, planificación, ejecución, monitoreo y control, y cierre) aplicados de forma
simplificada. El desarrollo fue **incremental e iterativo**: cada módulo se diseñó,
programó, probó y revisó antes de pasar al siguiente, en lugar de esperar una sola entrega
final. La gestión diaria se llevó en un tablero **Kanban** con límite de dos tareas
simultáneas en desarrollo y dos en pruebas.

Conviene no confundir las tres cosas: el PMI es una referencia de dirección, el desarrollo
incremental es la estrategia de construcción y Kanban es el método de coordinación del
flujo de trabajo.

### Los incrementos

| Incremento | Contenido |
| --- | --- |
| Exploración y especificación | Perfiles, funcionalidades, permisos, casos de uso y criterios de aceptación |
| Diseño de datos e interfaz | Entidades, relaciones y maquetas accesibles |
| Incremento A | Contenidos de concientización y directorio informativo con fuentes y fecha |
| Incremento B | Registro, perfiles de voluntariado, habilidades, lenguas y variantes |
| Incremento C | Publicación de jornadas, postulaciones y confirmaciones institucionales |
| Incremento D y estabilización | Seguimiento, estados, indicadores y pruebas funcionales, de interacción y de seguridad |
| Revisión final y publicación | Recorrido completo con datos ficticios, despliegue de la demo y entrega documental |

### Cronograma

El proyecto se organizó en dos etapas de ocho semanas, que se traslapan en sus extremos
porque el modelo incremental permite seguir documentando mientras se programa.

| Etapa | Periodo | Contenido |
| --- | --- | --- |
| Cronograma 1: planeación y documentación | 21 de septiembre al 13 de noviembre de 2026 | Planteamiento del problema, investigación documental, modelo de negocio, capítulos I y II, levantamiento de requisitos y modelado del sistema |
| Cronograma 2: desarrollo e implementación | 12 de octubre al 4 de diciembre de 2026 | Configuración del entorno, base de datos, autenticación y permisos, construcción incremental de los cinco módulos, pruebas, despliegue de la demo y cierre documental |

Esfuerzo estimado del desarrollo: 192 horas-persona, calculadas como cuatro personas por
seis horas semanales durante ocho semanas.

| Paquete de trabajo | Horas-persona | Semanas |
| --- | --- | --- |
| Análisis y validación de necesidades | 20 | S1 a S2 |
| Requisitos, UX y diseño | 20 | S2 a S3 |
| Datos, autenticación y roles | 24 | S3 a S4 |
| Concientizar e Informar | 20 | S4 a S5 |
| Conectar: perfiles y lenguas | 30 | S5 a S6 |
| Coordinar: jornadas y postulaciones | 26 | S6 a S7 |
| Dar seguimiento: estados e indicadores | 16 | S7 |
| Pruebas, defectos y accesibilidad | 26 | S7 a S8 |
| Documentación, despliegue y cierre | 10 | S8 |
| **Total** | **192** | **8 semanas** |

### Hitos

| Hito | Fecha | Evidencia |
| --- | --- | --- |
| Requisitos priorizados | 23 de octubre de 2026 | Backlog aprobado y escenarios de prueba |
| Arquitectura y accesos iniciales | 6 de noviembre de 2026 | Modelo de datos y acceso por roles demostrables |
| Directorio y perfiles integrados | 20 de noviembre de 2026 | Registro, filtros de habilidades y contenido verificado |
| Flujo jornada, postulación y seguimiento | 27 de noviembre de 2026 | Demostración completa con datos ficticios |
| Pruebas, despliegue y cierre | 4 de diciembre de 2026 | Métricas, demo publicada, manual y acta de entrega |

### Riesgos que se materializaron

De los nueve riesgos previstos, tres se materializaron total o parcialmente: no se obtuvo
validación institucional externa (el prototipo se validó con datos ficticios), hubo retraso
por disponibilidad estudiantil (absorbido con la reserva de las últimas semanas) y
aparecieron dificultades de despliegue, que obligaron a cambiar de proveedor de servidor.

### Flujo de trabajo del equipo

Una necesidad validada se convierte en tarjeta del tablero, se desarrolla en una rama, se
prueba, se revisa mediante una solicitud de integración y se documenta como completada.
Cada fase se consideró terminada solo con prueba positiva, prueba negativa, prueba de
autorización, compilación del frontend y registro del cambio.

### Estándares de referencia

| Estándar | Para qué se usó |
| --- | --- |
| MoProSoft (NMX-I-059/02-NYCE-2016) | Marco de mejora de procesos, adaptado al tamaño del equipo |
| ISO/IEC 25010:2023 | Modelo de calidad del producto: adecuación funcional, interacción, seguridad, fiabilidad y mantenibilidad |
| ISO/IEC 25023:2016 | Medición cuantitativa de la calidad |
| WCAG 2.2 nivel AA | Guía de accesibilidad |
| OWASP ASVS 5.0 y cheat sheets | Autenticación, autorización y protección de datos |
| NIST SP 800-63B-4 | Política de contraseñas y autenticación |
| UML 2.5.1 | Notación de los diagramas de diseño |

No se declara cumplimiento total de ninguno: se usaron selectivamente y haría falta una
evaluación formal para afirmarlo.

---

## 16. Documentación del proyecto

La documentación final reúne tres capítulos y siete anexos:

| Parte | Contenido |
| --- | --- |
| Capítulo I | Marco contextual: nombre, giro, antecedentes, misión, visión, organigrama, procesos, planteamiento del problema, objetivos, justificación, alcances y limitaciones |
| Capítulo II | Marco teórico y planeación: gestión de proyectos, metodología, modelo de desarrollo, tecnología, estimaciones de tiempo, costo y personal, riesgos, estándares, métricas, cronograma y acuerdo interno |
| Capítulo III | Análisis, diseño e implementación: roles y permisos, requisitos, diseño del sistema, arquitectura y API, despliegue de la demo, pruebas y conclusiones |
| Anexo A | Modelo Canvas y lienzo de propuesta de valor |
| Anexo B | Los once diagramas UML, entidad-relación y relacionales |
| Anexo C | Los catorce casos de uso detallados |
| Anexo D | Las veinticuatro historias de usuario |
| Anexo E | Manual de usuario completo |
| Anexo F | Cronograma 1: planeación y documentación |
| Anexo G | Cronograma 2: desarrollo e implementación |

### Los once diagramas del Anexo B

| Diagrama | Pregunta que responde |
| --- | --- |
| B.1 Contexto funcional | Quiénes usan el sistema y qué módulos lo componen |
| B.2 Casos de uso | Qué acciones ofrece el sistema a cada actor |
| B.3 Actividad: postulación | Qué pasos y decisiones intervienen al postularse |
| B.4 Secuencia: postulación | Qué mensajes se intercambian entre navegador, API y base de datos |
| B.5 Clases de dominio | Qué conceptos existen y cómo se relacionan |
| B.6 y B.7 E-R conceptual | Qué entidades, relaciones y cardinalidades hay |
| B.8 y B.9 Modelo relacional | Cómo quedan las tablas y sus claves |
| B.10 Estados de una jornada | Qué transiciones admite una jornada |
| B.11 Arquitectura de aplicación | Cómo se comunican React, Express y PostgreSQL |

---

## 17. Trabajo futuro

- Validar el recorrido con instituciones reales y, en su caso, formalizar la participación
  del IEEA o de universidades mediante convenio.
- Publicar el aviso de privacidad y someter el tratamiento de datos a revisión
  especializada.
- Habilitar el envío real de SMS para la verificación telefónica.
- Evaluar con personas hablantes la pertinencia cultural del nombre y de los campos de
  lenguas y variantes.
- Realizar una evaluación de accesibilidad conforme a WCAG 2.2, con herramientas y con
  personas usuarias, en lugar de declararla por diseño.
- Incorporar respaldos automáticos, monitoreo y un plan de mantenimiento si la
  demostración se convierte en un servicio permanente.
- Cerrar los pendientes de endurecimiento de seguridad listados en la sección 9.

La lección principal del proyecto es que el valor de una herramienta de vinculación depende
menos de su sofisticación técnica que de la confianza y la validación de quienes deberían
usarla. Nexo Ñuu funciona, pero sigue siendo un prototipo sin usuarios reales: el paso
siguiente no es añadir funciones, sino conversar con instituciones y personas voluntarias
para comprobar si el recorrido que se diseñó corresponde a su forma real de trabajar.

---

## 18. Créditos

**Proyecto Integrador, Nexo Ñuu**
Tecnológico Nacional de México, Instituto Tecnológico de Oaxaca
Ingeniería en Sistemas Computacionales
Materia: SCG-1009 Gestión de Proyectos de Software
Docente: Adelina Martínez Nieto
Semestre 7, grupo 8SC
Oaxaca de Juárez, Oaxaca, diciembre de 2026

Integrante: León Ramírez Carlos Pavel, número de control 2216118

Proyecto académico sin fines de lucro. El Instituto Tecnológico de Oaxaca figura como sede
académica, no como cliente ni patrocinador. No se autoriza el uso del nombre, la imagen o
los símbolos del IEEA o del INEA como instituciones patrocinadoras.

### Fuentes y servicios de terceros

Datos censales de INEGI (Censo de Población y Vivienda 2020), comunicados del Gobierno del
Estado de Oaxaca sobre el IEEA, teselas de mapa de OpenStreetMap, iconografía de Lucide y
documentación oficial de React, Vite, Node.js, Express y PostgreSQL. Cada dato oficial del
sitio muestra su fuente y su fecha de consulta.
