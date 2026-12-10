-- Incremento K (ajuste del 2026-12-09): círculo más sencillo y revisado por la administración.
--  - Ya no se pide comunidad ni jornada de origen: el lugar se marca en el mapa (cambia RN-13 y RN-17 SOLO en círculos;
--    las jornadas siguen igual). Los círculos anteriores conservan su comunidad.
--  - `lugar`: localidad y municipio que se muestran a todas las personas; el punto exacto sigue privado.
--  - Nuevo estado `en_revision`: la institución lo envía y la administración lo publica o lo devuelve con observaciones.
-- Repetible: deploy/instalar-vps.sh la ejecuta en cada despliegue.
BEGIN;

ALTER TABLE circulos ALTER COLUMN comunidad_id DROP NOT NULL;
ALTER TABLE circulos DROP CONSTRAINT IF EXISTS circulo_origen;

ALTER TABLE circulos ADD COLUMN IF NOT EXISTS lugar VARCHAR(200);
ALTER TABLE circulos ADD COLUMN IF NOT EXISTS enviado_revision_en TIMESTAMPTZ;
ALTER TABLE circulos ADD COLUMN IF NOT EXISTS revisado_por BIGINT REFERENCES usuarios(id);
ALTER TABLE circulos ADD COLUMN IF NOT EXISTS revisado_en TIMESTAMPTZ;
ALTER TABLE circulos ADD COLUMN IF NOT EXISTS observacion_revision TEXT;

-- El CHECK del estado lo creó la 012 dentro de CREATE TABLE (nombre automático circulos_estado_check).
ALTER TABLE circulos DROP CONSTRAINT IF EXISTS circulos_estado_check;
ALTER TABLE circulos ADD CONSTRAINT circulos_estado_check
  CHECK (estado IN ('borrador','en_revision','publicado','en_curso','concluido','cancelado'));

-- Para enviarlo a revisión hacen falta el lugar público y el punto en el mapa.
ALTER TABLE circulos DROP CONSTRAINT IF EXISTS circulo_lugar_para_revision;
ALTER TABLE circulos ADD CONSTRAINT circulo_lugar_para_revision CHECK (
  estado <> 'en_revision' OR (ubicacion_lat IS NOT NULL AND char_length(trim(coalesce(lugar,''))) >= 3)) NOT VALID;

COMMIT;
