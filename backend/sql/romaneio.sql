CREATE TABLE IF NOT EXISTS tb_entregas_importaciones (
  id BIGSERIAL PRIMARY KEY,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source_file TEXT NOT NULL, source_path TEXT NOT NULL,
  source_sha256 TEXT NOT NULL, source_mtime TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('applied','rejected')),
  report JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS tb_entregas_tejido (
  id BIGSERIAL PRIMARY KEY,
  empresa TEXT NOT NULL, unidad TEXT NOT NULL,
  pedido TEXT NOT NULL, item TEXT NOT NULL, romaneo TEXT NOT NULL,
  fecha_entrega DATE NOT NULL, cliente_original TEXT NOT NULL,
  articulo TEXT NOT NULL, nombre_mercado TEXT, trama TEXT, calidad TEXT NOT NULL,
  peca TEXT NOT NULL, partida TEXT NOT NULL, secuencia TEXT NOT NULL,
  codigo_pieza TEXT NOT NULL, etiqueta TEXT NOT NULL,
  metros NUMERIC(16,4) NOT NULL CHECK (metros >= 0),
  metros_documento NUMERIC(16,4) NOT NULL CHECK (metros_documento >= 0),
  ancho NUMERIC(16,4), puntos NUMERIC(16,4), fecha_revision DATE, tipo_pieza TEXT NOT NULL,
  source_row INTEGER NOT NULL, payload JSONB NOT NULL, row_hash TEXT NOT NULL,
  first_import_id BIGINT NOT NULL REFERENCES tb_entregas_importaciones(id),
  last_change_import_id BIGINT NOT NULL REFERENCES tb_entregas_importaciones(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (empresa, romaneo, peca, secuencia),
  UNIQUE (empresa, romaneo, etiqueta)
);
CREATE INDEX IF NOT EXISTS entregas_pedido_idx ON tb_entregas_tejido (empresa,pedido,item);
CREATE INDEX IF NOT EXISTS entregas_pieza_idx ON tb_entregas_tejido (unidad,partida,secuencia,etiqueta,articulo);

CREATE TABLE IF NOT EXISTS tb_entregas_cambios (
  id BIGSERIAL PRIMARY KEY,
  entrega_id BIGINT NOT NULL REFERENCES tb_entregas_tejido(id),
  import_id BIGINT NOT NULL REFERENCES tb_entregas_importaciones(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  operation TEXT NOT NULL CHECK (operation IN ('insert','update')),
  before_row JSONB, after_row JSONB NOT NULL
);

-- Context supplied by the business owner; these are relationships, not merged
-- legal accounts. Consumers must choose a relationship/context explicitly.
CREATE TABLE IF NOT EXISTS tb_entregas_contexto_cliente (
  nombre_original TEXT NOT NULL, relacionado TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('alias_contextual','cliente_final','responsable_comercial')),
  contexto TEXT NOT NULL, fuente TEXT NOT NULL,
  PRIMARY KEY(nombre_original,relacionado,tipo,contexto)
);
INSERT INTO tb_entregas_contexto_cliente VALUES
  ('TEXTIL KATALINA S S.A.','KATALINA','alias_contextual','Análisis comercial; confirmar contexto del documento','Indicación explícita del usuario'),
  ('TEXTIL KATALINA S S.A.','KATALINAS','alias_contextual','Análisis comercial; confirmar contexto del documento','Indicación explícita del usuario'),
  ('TEXTIL KATALINA S S.A.','BUNADER','alias_contextual','Análisis comercial; confirmar contexto del documento','Indicación explícita del usuario'),
  ('TEXTIL KATALINA S S.A.','LV Jeans','cliente_final','Cliente final de Katalina; no cuenta STC equivalente','Indicación explícita del usuario'),
  ('TEXTIL KATALINA S S.A.','Rumaju','cliente_final','Cliente final de Katalina; no cuenta STC equivalente','Indicación explícita del usuario'),
  ('LISCIO MAXIMILIANO ARMANDO','Atención comercial','responsable_comercial','No inferir comprador externo','Indicación explícita del usuario')
ON CONFLICT DO NOTHING;

-- One row per delivery, even when source quality/defect tables contain several
-- inspections or repeated defects. Raw points are exposed inside arrays; they
-- are never added to the delivery points or multiplied by another join.
CREATE OR REPLACE VIEW v_entregas_trazabilidad AS
WITH calidad AS (
  SELECT btrim("EMP") empresa, btrim("PARTIDA") partida,
    right(btrim("PEÇA"),3) secuencia, btrim("ETIQUETA") etiqueta, btrim("ARTIGO") articulo,
    count(*) revision_filas, jsonb_agg(DISTINCT to_jsonb(c)) revisiones
  FROM tb_calidad c
  GROUP BY 1,2,3,4,5
), defectos AS (
  SELECT ltrim(btrim("FILIAL"),'0') unidad, btrim("PARTIDA") partida,
    lpad(btrim("PECA"),3,'0') secuencia, btrim("ETIQUETA") etiqueta, btrim("ARTIGO") articulo,
    count(*) defectos_filas, jsonb_agg(to_jsonb(d)) defectos
  FROM tb_defectos d
  GROUP BY 1,2,3,4,5
)
SELECT e.*, coalesce(c.revision_filas,0) revision_filas, coalesce(c.revisiones,'[]'::jsonb) revisiones,
  coalesce(d.defectos_filas,0) defectos_filas, coalesce(d.defectos,'[]'::jsonb) defectos
FROM tb_entregas_tejido e
LEFT JOIN calidad c ON c.empresa=e.empresa AND c.partida=e.partida AND c.secuencia=e.secuencia AND c.etiqueta=e.etiqueta AND c.articulo=e.articulo
LEFT JOIN defectos d ON d.unidad=e.unidad AND d.partida=e.partida AND d.secuencia=e.secuencia AND d.etiqueta=e.etiqueta AND d.articulo=e.articulo;

-- Safe input for existing partida/production/yarn traceability services.
-- Retain full internal partida, including the reproceso/subpartida digit.
CREATE OR REPLACE VIEW v_entregas_por_partida AS
SELECT empresa,unidad,partida,articulo,cliente_original,
  count(*) lineas,count(DISTINCT codigo_pieza) piezas,
  sum(metros) metros_entregados,min(fecha_entrega) primera_entrega,max(fecha_entrega) ultima_entrega
FROM tb_entregas_tejido GROUP BY empresa,unidad,partida,articulo,cliente_original;
