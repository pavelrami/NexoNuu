-- Reversa de 011_municipios_prioritarios.sql. NO va en database/: el despliegue ejecutaría este archivo.
-- Uso manual: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/rollback/011_municipios_prioritarios.down.sql
-- Aviso: conserva las comunidades cabecera y las lenguas (Mazateco, Chatino) que agregó la 011,
-- porque pueden estar usadas por jornadas o perfiles. Se pierden las tasas y el total de personas interesadas.
BEGIN;
ALTER TABLE jornadas DROP CONSTRAINT IF EXISTS jornadas_duracion_v2;
ALTER TABLE jornadas DROP COLUMN IF EXISTS personas_interesadas, DROP COLUMN IF EXISTS reglas_v2;
ALTER TABLE comunidades DROP COLUMN IF EXISTS municipio_id;
DROP TABLE IF EXISTS municipio_tasa;
DROP TABLE IF EXISTS municipios;
DROP TABLE IF EXISTS fuentes_indicador;
COMMIT;
