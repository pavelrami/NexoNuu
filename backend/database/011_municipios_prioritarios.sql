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
