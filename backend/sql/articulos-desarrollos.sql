CREATE TABLE IF NOT EXISTS tb_articulos_importaciones (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('ficha','receta')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source_file TEXT NOT NULL, source_sha256 TEXT NOT NULL,
  source_bytes BYTEA NOT NULL, source_mtime TIMESTAMPTZ,
  actor TEXT NOT NULL DEFAULT 'Importación STC',
  coverage TEXT NOT NULL CHECK (coverage IN ('partial','complete','baseline')),
  report JSONB NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS tb_articulos_versiones (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('ficha','receta')),
  scope TEXT NOT NULL, articulo TEXT NOT NULL,
  import_id BIGINT NOT NULL REFERENCES tb_articulos_importaciones(id),
  previous_id BIGINT REFERENCES tb_articulos_versiones(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  technical_hash TEXT NOT NULL, metadata_hash TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('initial','technical','administrative')),
  payload JSONB NOT NULL,
  UNIQUE(kind,scope,articulo,import_id)
);
CREATE INDEX IF NOT EXISTS idx_articulos_versiones_lookup ON tb_articulos_versiones(kind,scope,articulo,id DESC);
CREATE TABLE IF NOT EXISTS tb_articulos_actuales (
  kind TEXT NOT NULL, scope TEXT NOT NULL, articulo TEXT NOT NULL,
  version_id BIGINT NOT NULL REFERENCES tb_articulos_versiones(id),
  last_seen_import_id BIGINT NOT NULL REFERENCES tb_articulos_importaciones(id),
  present BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY(kind,scope,articulo)
);
CREATE TABLE IF NOT EXISTS tb_articulos_comparaciones (
  id BIGSERIAL PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  title TEXT NOT NULL, actor TEXT NOT NULL,
  base_ficha_id BIGINT NOT NULL REFERENCES tb_articulos_versiones(id),
  dev_ficha_id BIGINT NOT NULL REFERENCES tb_articulos_versiones(id),
  base_receta_id BIGINT NOT NULL REFERENCES tb_articulos_versiones(id),
  dev_receta_id BIGINT NOT NULL REFERENCES tb_articulos_versiones(id),
  settings JSONB NOT NULL, observations TEXT NOT NULL DEFAULT '', result JSONB NOT NULL
);
