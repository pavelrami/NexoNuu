-- Incremento K: materiales con documento, avance de lectura del voluntariado y ubicación real
-- de jornadas y círculos (solo se entrega a personas aceptadas y a la institución).
-- Repetible: deploy/instalar-vps.sh la ejecuta en cada despliegue.
BEGIN;

-- 1. Avance: la persona voluntaria marca un material como terminado.
CREATE TABLE IF NOT EXISTS contenido_progreso (
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  contenido_id BIGINT NOT NULL REFERENCES contenidos(id) ON DELETE CASCADE,
  terminado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, contenido_id)
);

-- 2. Ubicación real. Las dos coordenadas van juntas y dentro de un recuadro que cubre Oaxaca.
ALTER TABLE jornadas ADD COLUMN IF NOT EXISTS ubicacion_lat NUMERIC(8,6);
ALTER TABLE jornadas ADD COLUMN IF NOT EXISTS ubicacion_lng NUMERIC(9,6);
ALTER TABLE jornadas ADD COLUMN IF NOT EXISTS ubicacion_ref VARCHAR(200);
ALTER TABLE circulos ADD COLUMN IF NOT EXISTS ubicacion_lat NUMERIC(8,6);
ALTER TABLE circulos ADD COLUMN IF NOT EXISTS ubicacion_lng NUMERIC(9,6);
ALTER TABLE circulos ADD COLUMN IF NOT EXISTS ubicacion_ref VARCHAR(200);

ALTER TABLE jornadas DROP CONSTRAINT IF EXISTS jornada_ubicacion_valida;
ALTER TABLE jornadas ADD CONSTRAINT jornada_ubicacion_valida CHECK (
  (ubicacion_lat IS NULL AND ubicacion_lng IS NULL)
  OR (ubicacion_lat BETWEEN 15 AND 19 AND ubicacion_lng BETWEEN -99 AND -93));
ALTER TABLE circulos DROP CONSTRAINT IF EXISTS circulo_ubicacion_valida;
ALTER TABLE circulos ADD CONSTRAINT circulo_ubicacion_valida CHECK (
  (ubicacion_lat IS NULL AND ubicacion_lng IS NULL)
  OR (ubicacion_lat BETWEEN 15 AND 19 AND ubicacion_lng BETWEEN -99 AND -93));

COMMIT;
