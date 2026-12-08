-- Incremento I: el voluntariado se registra con su CURP, pero la CURP NO se guarda.
-- Solo se guarda una huella (HMAC-SHA256 con la clave CURP_CLAVE del servidor) para impedir
-- dos cuentas con la misma CURP. Repetible: se puede ejecutar en cada despliegue.
BEGIN;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS curp_huella CHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_curp_huella_uq ON usuarios (curp_huella) WHERE curp_huella IS NOT NULL;
COMMIT;
