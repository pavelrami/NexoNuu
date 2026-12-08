-- Reversa de 010_acceso_y_privacidad.sql. NO va en database/: el despliegue ejecutaría este archivo.
-- Uso manual: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/rollback/010_acceso_y_privacidad.down.sql
-- Aviso: no recupera los roles dobles que la 010 corrigió ni las postulaciones que retiró.
BEGIN;
DROP TRIGGER IF EXISTS trg_roles_en_conflicto ON usuario_rol;
DROP FUNCTION IF EXISTS impedir_roles_en_conflicto();
ALTER TABLE postulaciones DROP COLUMN IF EXISTS edad_comprobada_en, DROP COLUMN IF EXISTS edad_comprobada_por;
ALTER TABLE instituciones DROP COLUMN IF EXISTS cluni;
ALTER TABLE usuarios
  DROP COLUMN IF EXISTS aviso_aceptado_en,
  DROP COLUMN IF EXISTS aviso_version,
  DROP COLUMN IF EXISTS mayor_edad_declarada_en,
  DROP COLUMN IF EXISTS tipo_registro;
COMMIT;
