# Datos del catálogo (Incremento F)

Estos archivos se cargan a mano con los scripts. **No se ejecutan en el despliegue.**

## `municipios_plantilla.csv` → `npm.cmd run db:import:municipios -- datos/municipios.csv`

Columnas: `clave_inegi,nombre,region,tasa`

| Columna | Qué va | Ejemplo |
|---|---|---|
| `clave_inegi` | Clave de 5 dígitos del municipio (entidad 20 + municipio). Vacía si aún no se tiene. | `[completar]` |
| `nombre` | Nombre oficial del municipio. Si ya está cargado (migración 011), se vincula por nombre. | Coicoyán de las Flores |
| `region` | Una de las 8 regiones: Cañada, Costa, Istmo de Tehuantepec, Mixteca, Papaloapan, Sierra Norte, Sierra Sur, Valles Centrales. | Mixteca |
| `tasa` | Porcentaje de población de 15 años y más que no sabe leer ni escribir. Punto decimal, hasta 2 decimales. **Vacía si no hay dato: no se rellena.** | 42.7 |

**De dónde sale el dato oficial:** INEGI, Censo de Población y Vivienda 2020, tabulados del cuestionario básico,
tema Educación: población de 15 años y más por municipio y condición de alfabetismo.
`[verificar: dirección exacta del tabulado de Oaxaca en inegi.org.mx antes de cargar]`.
La tasa es: analfabetas ÷ población de 15 años y más × 100. Data México (Secretaría de Economía) publica el mismo
dato del Censo 2020 por municipio y sirve para cotejar.

La tasa estatal y la fuente vigente están en la tabla `fuentes_indicador` (migración 011: INEGI, Censo 2020,
11.8 %). El límite de prioridad se lee de ahí; no está escrito en el código.

Los 570 municipios se cargan cuando Carlos tenga el archivo oficial. Mientras tanto, la migración 011 trae
20 municipios: los 8 de la demostración y los 12 de las comunidades de la versión 1.

## `variantes_inali.csv` → `npm.cmd run db:import:variantes -- datos/variantes_inali.csv`

Columnas: `lengua,variante`. La lengua debe existir ya en la tabla `lenguas`.

Solo se cargan variantes **verificadas** en el Catálogo de las Lenguas Indígenas Nacionales del INALI.
`[completar: el archivo está vacío. El 2026-12-08 el sitio del catálogo (inali.gob.mx/clin-inali) respondió 404 y no se pudo consultar.]`

**Aviso:** mientras `variantes` esté vacía no se podrá crear un círculo bilingüe (RN-20, Incremento G).
