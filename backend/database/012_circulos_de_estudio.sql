-- Incremento G (DEC-06, DEC-07). Aditiva y repetible.
BEGIN;
CREATE TABLE IF NOT EXISTS circulos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institucion_id BIGINT NOT NULL REFERENCES instituciones(id),
  comunidad_id BIGINT NOT NULL REFERENCES comunidades(id),
  jornada_id BIGINT REFERENCES jornadas(id),
  motivo_sin_jornada TEXT CHECK (char_length(trim(motivo_sin_jornada)) BETWEEN 30 AND 1000),
  creado_por BIGINT NOT NULL REFERENCES usuarios(id),
  titulo VARCHAR(220) NOT NULL,
  descripcion TEXT NOT NULL,
  tipo VARCHAR(12) NOT NULL CHECK (tipo IN ('espanol','bilingue')),
  lengua_id BIGINT REFERENCES lenguas(id),
  variante_id BIGINT,
  inicio DATE NOT NULL,
  fin DATE NOT NULL,
  motivo_prorroga TEXT CHECK (char_length(trim(motivo_prorroga)) BETWEEN 30 AND 1000),
  horario VARCHAR(200) NOT NULL,
  horas_semana NUMERIC(4,1) NOT NULL CHECK (horas_semana BETWEEN 4 AND 40),
  apoyo_ofrecido BOOLEAN NOT NULL DEFAULT FALSE,
  apoyo_detalle VARCHAR(300),
  estado VARCHAR(12) NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','publicado','en_curso','concluido','cancelado')),
  motivo_cancelacion TEXT,
  es_demo BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, tipo),
  FOREIGN KEY (lengua_id, variante_id) REFERENCES variantes(lengua_id, id),
  CONSTRAINT circulo_origen CHECK (jornada_id IS NOT NULL OR motivo_sin_jornada IS NOT NULL),                    -- RN-17
  CONSTRAINT circulo_lengua CHECK (tipo='espanol' OR (lengua_id IS NOT NULL AND variante_id IS NOT NULL)),       -- RN-20
  CONSTRAINT circulo_duracion CHECK (fin > inicio AND (                                                         -- RN-12
    (tipo='espanol' AND fin <= inicio + INTERVAL '10 months') OR
    (tipo='bilingue' AND (fin <= inicio + INTERVAL '24 months' OR motivo_prorroga IS NOT NULL)))),
  CONSTRAINT circulo_cancelacion CHECK (estado<>'cancelado' OR char_length(trim(coalesce(motivo_cancelacion,''))) >= 12)
);
CREATE TABLE IF NOT EXISTS circulo_etapas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  circulo_id BIGINT NOT NULL,
  tipo VARCHAR(12) NOT NULL, -- copia protegida por la FK compuesta; permite el CHECK de RN-18
  orden SMALLINT NOT NULL CHECK (orden > 0),
  modulo VARCHAR(200) NOT NULL,
  inicio DATE NOT NULL,
  fin DATE NOT NULL,
  vacantes SMALLINT NOT NULL CHECK (vacantes BETWEEN 1 AND 50),
  personas_activas INTEGER CHECK (personas_activas >= 0),
  personas_concluyeron INTEGER CHECK (personas_concluyeron >= 0),
  cerrada_en TIMESTAMPTZ,
  UNIQUE (circulo_id, orden),
  FOREIGN KEY (circulo_id, tipo) REFERENCES circulos(id, tipo) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT etapa_duracion CHECK (fin > inicio AND fin <= inicio +
    CASE WHEN tipo='bilingue' THEN INTERVAL '6 months' ELSE INTERVAL '4 months' END)
);
CREATE TABLE IF NOT EXISTS postulaciones_asesor (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  etapa_id BIGINT NOT NULL REFERENCES circulo_etapas(id),
  voluntario_id BIGINT NOT NULL REFERENCES perfiles_voluntario(usuario_id),
  estado VARCHAR(12) NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente','aceptada','activa','concluida','rechazada','retirada','baja')),
  requisitos_confirmados_por BIGINT REFERENCES usuarios(id), -- edad, estudios y lengua
  requisitos_confirmados_en TIMESTAMPTZ,
  formacion_horas SMALLINT CHECK (formacion_horas BETWEEN 1 AND 500),
  formacion_confirmada_por BIGINT REFERENCES usuarios(id),
  formacion_confirmada_en TIMESTAMPTZ,
  creada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (etapa_id, voluntario_id),
  CONSTRAINT asesor_requisitos CHECK (estado NOT IN ('aceptada','activa','concluida') OR requisitos_confirmados_en IS NOT NULL),
  CONSTRAINT asesor_formacion CHECK (estado NOT IN ('activa','concluida') OR formacion_confirmada_en IS NOT NULL)   -- RN-21
);
CREATE INDEX IF NOT EXISTS idx_circulos_estado_inicio ON circulos(estado, inicio);
CREATE INDEX IF NOT EXISTS idx_postulaciones_asesor_etapa ON postulaciones_asesor(etapa_id, estado);
CREATE INDEX IF NOT EXISTS idx_postulaciones_asesor_persona ON postulaciones_asesor(voluntario_id, creada_en DESC);
COMMIT;
