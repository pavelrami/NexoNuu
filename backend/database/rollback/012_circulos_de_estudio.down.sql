-- Reversa de 012_circulos_de_estudio.sql. NO va en database/: el despliegue ejecutaría este archivo.
-- Uso manual: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/rollback/012_circulos_de_estudio.down.sql
-- Aviso: borra todos los círculos, sus etapas y las postulaciones de asesor.
BEGIN;
DROP TABLE IF EXISTS postulaciones_asesor;
DROP TABLE IF EXISTS circulo_etapas;
DROP TABLE IF EXISTS circulos;
COMMIT;
