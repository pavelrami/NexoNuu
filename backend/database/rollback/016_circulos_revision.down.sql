-- Reversa de 016_circulos_revision.sql. Solo en bases locales y desechables.
-- Los círculos en revisión vuelven a borrador. Si algún círculo no tiene comunidad, la reversa falla al
-- restaurar NOT NULL: hay que asignarle comunidad o borrarlo antes.
BEGIN;
UPDATE circulos SET estado='borrador' WHERE estado='en_revision';
ALTER TABLE circulos DROP CONSTRAINT IF EXISTS circulo_lugar_para_revision;
ALTER TABLE circulos DROP CONSTRAINT IF EXISTS circulos_estado_check;
ALTER TABLE circulos ADD CONSTRAINT circulos_estado_check CHECK (estado IN ('borrador','publicado','en_curso','concluido','cancelado'));
ALTER TABLE circulos DROP COLUMN IF EXISTS observacion_revision, DROP COLUMN IF EXISTS revisado_en,
  DROP COLUMN IF EXISTS revisado_por, DROP COLUMN IF EXISTS enviado_revision_en, DROP COLUMN IF EXISTS lugar;
UPDATE circulos SET motivo_sin_jornada='Círculo creado sin jornada de origen (antes de la reversa 016).' WHERE jornada_id IS NULL AND motivo_sin_jornada IS NULL;
ALTER TABLE circulos ADD CONSTRAINT circulo_origen CHECK (jornada_id IS NOT NULL OR motivo_sin_jornada IS NOT NULL);
ALTER TABLE circulos ALTER COLUMN comunidad_id SET NOT NULL;
COMMIT;
