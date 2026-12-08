-- Reversa de 013_capacitacion_y_evaluacion.sql. NO va en database/: el despliegue ejecutaría este archivo.
-- Uso manual: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/rollback/013_capacitacion_y_evaluacion.down.sql
-- Aviso: borra capacitaciones, progreso, evaluaciones, el rol de revisor y su registro de decisiones.
-- Los contenidos se conservan y regresan a los estados de la versión 1.
BEGIN;
DROP TABLE IF EXISTS evaluaciones_asesor;
DROP TABLE IF EXISTS capacitacion_progreso;
DROP TABLE IF EXISTS capacitacion_pasos;
DROP TABLE IF EXISTS capacitaciones;
ALTER TABLE perfiles_voluntario DROP COLUMN IF EXISTS comparte_evaluaciones_en;

DROP INDEX IF EXISTS idx_contenidos_revision;
ALTER TABLE contenidos DROP CONSTRAINT IF EXISTS contenido_revisor_distinto;
ALTER TABLE contenidos DROP CONSTRAINT IF EXISTS contenidos_estado_check;
UPDATE contenidos SET estado = CASE estado WHEN 'aprobado' THEN 'publicado' WHEN 'retirado' THEN 'archivado' ELSE 'borrador' END;
ALTER TABLE contenidos ALTER COLUMN estado SET DEFAULT 'borrador';
ALTER TABLE contenidos ADD CONSTRAINT contenidos_estado_check CHECK (estado IN ('borrador','publicado','archivado'));
ALTER TABLE contenidos DROP COLUMN IF EXISTS youtube_id, DROP COLUMN IF EXISTS autor, DROP COLUMN IF EXISTS visibilidad,
  DROP COLUMN IF EXISTS institucion_id, DROP COLUMN IF EXISTS revisado_por, DROP COLUMN IF EXISTS revisado_en,
  DROP COLUMN IF EXISTS comentario_revision;

DELETE FROM decisiones_usuarios WHERE accion IN ('otorgar_revisor','retirar_revisor');
ALTER TABLE decisiones_usuarios DROP CONSTRAINT IF EXISTS decisiones_usuarios_accion_check;
ALTER TABLE decisiones_usuarios ADD CONSTRAINT decisiones_usuarios_accion_check
  CHECK (accion IN ('bloquear','desbloquear','otorgar_admin','retirar_admin'));
DELETE FROM usuario_rol WHERE rol_id IN (SELECT id FROM roles WHERE codigo='revisor_contenido');
DELETE FROM roles WHERE codigo='revisor_contenido';
COMMIT;
