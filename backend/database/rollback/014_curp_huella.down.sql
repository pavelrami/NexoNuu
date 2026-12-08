-- Reversa del Incremento I. Solo en bases locales y desechables.
BEGIN;
DROP INDEX IF EXISTS usuarios_curp_huella_uq;
ALTER TABLE usuarios DROP COLUMN IF EXISTS curp_huella;
COMMIT;
