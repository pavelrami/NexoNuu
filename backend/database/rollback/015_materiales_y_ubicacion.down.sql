-- Reversa del incremento K. Borra el avance de lectura y las ubicaciones guardadas.
BEGIN;
ALTER TABLE circulos DROP CONSTRAINT IF EXISTS circulo_ubicacion_valida;
ALTER TABLE jornadas DROP CONSTRAINT IF EXISTS jornada_ubicacion_valida;
ALTER TABLE circulos DROP COLUMN IF EXISTS ubicacion_ref, DROP COLUMN IF EXISTS ubicacion_lng, DROP COLUMN IF EXISTS ubicacion_lat;
ALTER TABLE jornadas DROP COLUMN IF EXISTS ubicacion_ref, DROP COLUMN IF EXISTS ubicacion_lng, DROP COLUMN IF EXISTS ubicacion_lat;
DROP TABLE IF EXISTS contenido_progreso;
COMMIT;
