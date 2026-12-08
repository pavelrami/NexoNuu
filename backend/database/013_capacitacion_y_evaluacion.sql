-- Incremento H (DEC-08, DEC-09). Repetible.
BEGIN;
INSERT INTO roles (codigo, descripcion) VALUES ('revisor_contenido','Revisa y aprueba materiales de capacitacion')
ON CONFLICT (codigo) DO NOTHING;
ALTER TABLE decisiones_usuarios DROP CONSTRAINT IF EXISTS decisiones_usuarios_accion_check;
ALTER TABLE decisiones_usuarios ADD CONSTRAINT decisiones_usuarios_accion_check
  CHECK (accion IN ('bloquear','desbloquear','otorgar_admin','retirar_admin','otorgar_revisor','retirar_revisor'));

-- contenidos existe desde la versión 1, sin endpoint: se cambian sus estados.
ALTER TABLE contenidos DROP CONSTRAINT IF EXISTS contenidos_estado_check;
UPDATE contenidos SET estado = CASE estado WHEN 'borrador' THEN 'en_revision' WHEN 'publicado' THEN 'aprobado' ELSE 'retirado' END
  WHERE estado IN ('borrador','publicado','archivado');
ALTER TABLE contenidos ALTER COLUMN estado SET DEFAULT 'en_revision';
ALTER TABLE contenidos ADD CONSTRAINT contenidos_estado_check CHECK (estado IN ('en_revision','aprobado','devuelto','retirado'));
ALTER TABLE contenidos
  ADD COLUMN IF NOT EXISTS youtube_id CHAR(11) CHECK (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  ADD COLUMN IF NOT EXISTS autor VARCHAR(200),
  ADD COLUMN IF NOT EXISTS visibilidad VARCHAR(14) NOT NULL DEFAULT 'publica' CHECK (visibilidad IN ('publica','institucional')),
  ADD COLUMN IF NOT EXISTS institucion_id BIGINT REFERENCES instituciones(id),
  ADD COLUMN IF NOT EXISTS revisado_por BIGINT REFERENCES usuarios(id),
  ADD COLUMN IF NOT EXISTS revisado_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS comentario_revision VARCHAR(1000);
ALTER TABLE contenidos DROP CONSTRAINT IF EXISTS contenido_revisor_distinto;
ALTER TABLE contenidos ADD CONSTRAINT contenido_revisor_distinto CHECK (revisado_por IS NULL OR revisado_por <> creado_por);

CREATE TABLE IF NOT EXISTS capacitaciones (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institucion_id BIGINT NOT NULL REFERENCES instituciones(id),
  titulo VARCHAR(220) NOT NULL,
  descripcion TEXT,
  activa BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS capacitacion_pasos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  capacitacion_id BIGINT NOT NULL REFERENCES capacitaciones(id),
  contenido_id BIGINT NOT NULL REFERENCES contenidos(id),
  orden SMALLINT NOT NULL CHECK (orden > 0),
  UNIQUE (capacitacion_id, contenido_id),
  UNIQUE (capacitacion_id, orden) DEFERRABLE INITIALLY DEFERRED -- permite reordenar en una transacción
);
CREATE TABLE IF NOT EXISTS capacitacion_progreso (
  paso_id BIGINT NOT NULL REFERENCES capacitacion_pasos(id) ON DELETE CASCADE,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  visto_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (paso_id, usuario_id)
);
CREATE TABLE IF NOT EXISTS evaluaciones_asesor (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  postulacion_asesor_id BIGINT NOT NULL UNIQUE REFERENCES postulaciones_asesor(id),
  asistencia SMALLINT NOT NULL CHECK (asistencia BETWEEN 1 AND 3),
  trato SMALLINT NOT NULL CHECK (trato BETWEEN 1 AND 3),
  cumplimiento SMALLINT NOT NULL CHECK (cumplimiento BETWEEN 1 AND 3),
  evaluado_por BIGINT NOT NULL REFERENCES usuarios(id),
  fecha TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE perfiles_voluntario ADD COLUMN IF NOT EXISTS comparte_evaluaciones_en TIMESTAMPTZ; -- NULL = no comparte
CREATE INDEX IF NOT EXISTS idx_contenidos_revision ON contenidos(estado, creado_en);
COMMIT;
