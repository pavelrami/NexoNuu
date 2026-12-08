-- Incremento E (DEC-01, DEC-02). Aditiva y repetible.
BEGIN;
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS tipo_registro VARCHAR(16) NOT NULL DEFAULT 'voluntariado'
    CHECK (tipo_registro IN ('voluntariado','institucion')),
  ADD COLUMN IF NOT EXISTS mayor_edad_declarada_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS aviso_version VARCHAR(20),
  ADD COLUMN IF NOT EXISTS aviso_aceptado_en TIMESTAMPTZ;
ALTER TABLE instituciones ADD COLUMN IF NOT EXISTS cluni VARCHAR(20);
ALTER TABLE postulaciones
  ADD COLUMN IF NOT EXISTS edad_comprobada_por BIGINT REFERENCES usuarios(id),
  ADD COLUMN IF NOT EXISTS edad_comprobada_en TIMESTAMPTZ;

-- Cuentas antiguas con ambos roles: conserva representante solo si tiene un vínculo activo.
UPDATE postulaciones p SET estado='retirada', actualizada_en=now()
 WHERE p.estado='pendiente'
   AND EXISTS (SELECT 1 FROM institucion_usuario iu WHERE iu.usuario_id=p.voluntario_id AND iu.estado='activo')
   AND EXISTS (SELECT 1 FROM usuario_rol ur JOIN roles r ON r.id=ur.rol_id
               WHERE ur.usuario_id=p.voluntario_id AND r.codigo='representante');
DELETE FROM usuario_rol d USING roles r
 WHERE r.id=d.rol_id AND r.codigo IN ('voluntario','representante')
   AND (SELECT count(*) FROM usuario_rol x JOIN roles y ON y.id=x.rol_id
         WHERE x.usuario_id=d.usuario_id AND y.codigo IN ('voluntario','representante'))=2
   AND r.codigo = CASE WHEN EXISTS (SELECT 1 FROM institucion_usuario iu
         WHERE iu.usuario_id=d.usuario_id AND iu.estado='activo') THEN 'voluntario' ELSE 'representante' END;

-- RN-15: voluntariado y representante no se combinan.
CREATE OR REPLACE FUNCTION impedir_roles_en_conflicto() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE nuevo text;
BEGIN
  SELECT codigo INTO nuevo FROM roles WHERE id=NEW.rol_id;
  IF nuevo IN ('voluntario','representante') THEN
    PERFORM 1 FROM usuarios WHERE id=NEW.usuario_id FOR UPDATE; -- serializa asignaciones simultáneas
    IF EXISTS (SELECT 1 FROM usuario_rol ur JOIN roles r ON r.id=ur.rol_id
               WHERE ur.usuario_id=NEW.usuario_id AND r.codigo IN ('voluntario','representante') AND r.codigo<>nuevo) THEN
      RAISE EXCEPTION 'RN-15: roles en conflicto' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_roles_en_conflicto ON usuario_rol;
CREATE TRIGGER trg_roles_en_conflicto BEFORE INSERT OR UPDATE ON usuario_rol
  FOR EACH ROW EXECUTE FUNCTION impedir_roles_en_conflicto();
COMMIT;
