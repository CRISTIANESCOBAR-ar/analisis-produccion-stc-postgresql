import fs from 'node:fs'
import { parseHviNumber } from './hviImportValidation.js'

export const HVI_FIELDS = Object.keys(JSON.parse(fs.readFileSync(new URL('../config/hvi-validation.json', import.meta.url), 'utf8')).ranges)
const schemas = new WeakMap()
const trim = value => String(value ?? '').trim()

export function validateCorrectionInput(body) {
  if (!HVI_FIELDS.includes(body.variable)) throw new Error('Variable HVI no permitida')
  if (!['estimated', 'documented'].includes(body.basis)) throw new Error('Indica si es estimación de laboratorio o dato documentado')
  for (const key of ['responsible', 'reason', 'sampleId', 'sourceDate']) {
    if (!trim(body[key]) || trim(body[key]).length > 1000) throw new Error(`Completa ${key}`)
  }
  const value = parseHviNumber(body.correctedValue)
  if (!Number.isFinite(value)) throw new Error('Valor corregido inválido: usa coma decimal, por ejemplo 0,80')
  const ranges = JSON.parse(fs.readFileSync(new URL('../config/hvi-validation.json', import.meta.url), 'utf8')).ranges
  const [min, max] = ranges[body.variable]
  if (value < min || value > max) throw new Error(`El valor propuesto sigue fuera del rango de revisión ${min} a ${max}`)
  return { ...body, sampleId: trim(body.sampleId), sourceDate: trim(body.sourceDate), correctedValue: trim(body.correctedValue), responsible: trim(body.responsible), reason: trim(body.reason) }
}

export function correctionState(correction, sourceRows) {
  if (!correction.active) return 'withdrawn'
  const matching = sourceRows.filter(row => trim(row.ID) === correction.sample_id && trim(row.ITEM) === correction.item && trim(row.LOTE) === correction.material_lot && trim(row.PRODUTOR) === correction.producer && trim(row.TIPO_MOV) === 'NFE')
  if (!matching.length) return 'missing_source'
  if (matching.length !== 1 || trim(matching[0].DATA_MOVIMENTO) !== correction.source_date) return 'conflict'
  const raw = trim(matching[0][correction.variable])
  if (raw === correction.corrected_value) return 'source_corrected'
  return raw === correction.original_value ? 'applied' : 'conflict'
}

export function buildHviEffectiveView(columns, existingColumns = []) {
  const quote = value => '"' + value.replaceAll('"', '""') + '"'
  const identity = (alias, c = 'c') => ['ID', 'ITEM', 'LOTE', 'PRODUTOR'].map((field, i) => `btrim(coalesce(${alias}.${quote(field)}, '')) = ${c}.${['sample_id', 'item', 'material_lot', 'producer'][i]}`).join(' AND ')
  const fields = [...columns, '_hvi_corrections']
  // CREATE OR REPLACE VIEW exige conservar el orden existente. Si la
  // sincronización agrega columnas al CSV, se anexan después de los metadatos.
  const ordered = [...existingColumns.filter(field => fields.includes(field)), ...fields.filter(field => !existingColumns.includes(field))]
  const projection = ordered.map(field => field === '_hvi_corrections'
    ? `coalesce(overlay.details, '[]'::jsonb) AS _hvi_corrections`
    : HVI_FIELDS.includes(field)
    ? `coalesce(overlay.patch ->> '${field}', f.${quote(field)}) AS ${quote(field)}`
    : `f.${quote(field)}`).join(',\n')
  return `CREATE OR REPLACE VIEW vw_calidad_fibra_efectiva AS
    SELECT ${projection}
    FROM tb_calidad_fibra f
    LEFT JOIN LATERAL (
      SELECT jsonb_object_agg(c.variable, c.corrected_value) AS patch,
        jsonb_agg(jsonb_build_object('id', c.id, 'variable', c.variable, 'original', c.original_value,
          'value', c.corrected_value, 'basis', c.basis, 'responsible', c.responsible, 'reason', c.reason)) AS details
      FROM tb_hvi_local_corrections c
      CROSS JOIN LATERAL (
        SELECT count(*) AS n, min(btrim(coalesce(to_jsonb(nfe) ->> c.variable, ''))) AS value,
          min(btrim(coalesce(nfe."DATA_MOVIMENTO", ''))) AS source_date
        FROM tb_calidad_fibra nfe WHERE btrim(nfe."TIPO_MOV") = 'NFE' AND ${identity('nfe')}
      ) origin
      WHERE c.active AND ${identity('f')}
        AND btrim(f."TIPO_MOV") IN ('NFE', 'MIST')
        AND origin.n = 1 AND origin.source_date = c.source_date
        AND origin.value IN (c.original_value, c.corrected_value)
        AND btrim(coalesce(to_jsonb(f) ->> c.variable, '')) = c.original_value
    ) overlay ON true`
}

export async function ensureHviCorrectionsSchema(pool) {
  if (!schemas.has(pool)) {
    const ready = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS tb_hvi_local_corrections (
        id BIGSERIAL PRIMARY KEY, sample_id TEXT NOT NULL, item TEXT NOT NULL,
        material_lot TEXT NOT NULL, producer TEXT NOT NULL, source_date TEXT NOT NULL,
        variable TEXT NOT NULL, original_value TEXT NOT NULL, corrected_value TEXT NOT NULL,
        basis TEXT NOT NULL CHECK (basis IN ('estimated', 'documented')),
        responsible TEXT NOT NULL, reason TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), withdrawn_at TIMESTAMPTZ,
        withdrawn_by TEXT, withdrawal_reason TEXT
      )`)
      await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS hvi_correction_one_active
        ON tb_hvi_local_corrections (sample_id, item, material_lot, producer, variable) WHERE active`)
      await pool.query(`CREATE INDEX IF NOT EXISTS hvi_raw_sample_identity ON tb_calidad_fibra
        (btrim("ID"), btrim("ITEM"), btrim("LOTE"), btrim("PRODUTOR"))`)
      const { rows } = await pool.query(`SELECT column_name FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'tb_calidad_fibra' ORDER BY ordinal_position`)
      if (!rows.length) throw new Error('No existe tb_calidad_fibra para crear la vista HVI efectiva')
      const existing = await pool.query(`SELECT column_name FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'vw_calidad_fibra_efectiva' ORDER BY ordinal_position`)
      await pool.query(buildHviEffectiveView(rows.map(row => row.column_name), existing.rows.map(row => row.column_name)))
      // Golden Batch mantiene su vista original para auditoría; los endpoints
      // operativos usan una versión equivalente con la fibra efectiva.
      const golden = await pool.query(`SELECT pg_get_viewdef(to_regclass('view_golden_batch_data'), true) AS definition`)
      if (golden.rows[0]?.definition) {
        const definition = golden.rows[0].definition.replace(/\btb_calidad_fibra\b/gi, 'vw_calidad_fibra_efectiva')
        await pool.query(`CREATE OR REPLACE VIEW view_golden_batch_data_hvi_efectiva AS ${definition}`)
      }
    })().catch(error => { schemas.delete(pool); throw error })
    schemas.set(pool, ready)
  }
  return schemas.get(pool)
}
