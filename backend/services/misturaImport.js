import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { parse } from 'csv-parse/sync'
import { parseHviNumber } from './hviImportValidation.js'

export const MISTURA_TABLE = 'tb_mistura_detalhe'
export const MISTURA_COLUMNS = ['FILIAL', 'MISTURA', 'NOME_PRODUTOR', 'LOTE_FIACAO', 'QTDE', 'PESO', 'SCI', 'MST', 'MIC', 'MAT', 'UHML', 'UI', 'SF', 'STR', 'ELG', 'RD', '+b', 'TIPO', 'TRCNT', 'TRAR', 'TRID', 'SAC', 'PIM', 'SC', 'TEM SELO', 'SELO', 'NUM. SELO', 'DT INI MIST', 'DT FIM MIST', 'QTDE_MIST', 'TIPO_TESTE', 'LOTE', 'TP', 'CLASSIFIC', 'COR', 'TP MIC', 'LOTE ADIC', 'DESTINO', 'CORTEZA', 'ID', 'COD_PRODUTOR', 'SELETOR']
const required = ['FILIAL', 'MISTURA', 'NOME_PRODUTOR', 'LOTE_FIACAO', 'QTDE', 'PESO', 'LOTE', 'ID', 'SELETOR']
const clean = value => String(value ?? '').trim()
const normalizedHeader = header => {
  const name = clean(header).replace(/^\uFEFF/, '').replace(/\s+/g, ' ').toUpperCase()
  return name === '+B' ? '+b' : name
}
const normalizedCode = value => clean(value).replace(/^0+(?=\d)/, '')
const mixtureKey = row => JSON.stringify([normalizedCode(row.FILIAL), normalizedCode(row.MISTURA)])
const quote = name => `"${name.replaceAll('"', '""')}"`
export function misturaHeader(buffer) {
  let content
  try { content = new TextDecoder('utf-8',{fatal:true}).decode(buffer) } catch { content = new TextDecoder('windows-1252').decode(buffer) }
  const first=content.split(/\r?\n/,1)[0]
  for(const delimiter of [',',';']) {
    const fields=parse(first,{delimiter,bom:true})[0]?.map(normalizedHeader)
    if(fields?.filter(h=>MISTURA_COLUMNS.includes(h)).length>=2) {
      if(new Set(fields).size!==fields.length)throw new Error('MISTURA: columnas duplicadas en el encabezado.')
      if(fields.some(h=>!h||h.startsWith('_')))throw new Error('MISTURA: encabezados vacíos o reservados no permitidos.')
      return fields
    }
  }
  throw new Error('MISTURA: encabezado CSV inválido.')
}
export function misturaColumnDiff(headers,expected=MISTURA_COLUMNS) {
  const extraColumns=headers.filter(h=>!expected.includes(h)),missingColumns=expected.filter(h=>!headers.includes(h))
  return {extraColumns,missingColumns,requiredMissing:required.filter(h=>!headers.includes(h)),hasDifferences:!!(extraColumns.length||missingColumns.length)}
}
export async function misturaSchemaDiff(client,headers) {
  const exists=(await client.query("SELECT to_regclass('tb_mistura_schema_approvals') AS relation")).rows[0]?.relation
  const expected=exists?(await client.query('SELECT headers FROM tb_mistura_schema_approvals ORDER BY id DESC LIMIT 1')).rows[0]?.headers:null
  return misturaColumnDiff(headers,expected||MISTURA_COLUMNS)
}
export async function approveMisturaSchema(pool,csvPath) {
  const bytes=fs.readFileSync(csvPath),headers=misturaHeader(bytes),missing=required.filter(h=>!headers.includes(h))
  if(missing.length)throw new Error(`MISTURA: no se puede autorizar sin columnas indispensables: ${missing.join(', ')}`)
  // Validate all recipes before authorizing the format; no import is performed here.
  parseMisturaCsv(bytes)
  const client=await pool.connect()
  try {
    await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(721542)');await ensureMisturaSchema(client)
    const diff=await misturaSchemaDiff(client,headers)
    for(const h of headers.filter(h=>!MISTURA_COLUMNS.includes(h)))await client.query(`ALTER TABLE tb_mistura_detalhe ADD COLUMN IF NOT EXISTS ${quote(h)} TEXT`)
    await client.query('INSERT INTO tb_mistura_schema_approvals(headers,csv_file,differences) VALUES($1::jsonb,$2,$3::jsonb)',[JSON.stringify(headers),path.basename(csvPath),JSON.stringify(diff)])
    await client.query('COMMIT')
    return {approved:true,addedColumns:diff.extraColumns,columnsAdded:diff.extraColumns.length}
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
}

export function parseMisturaCsv(buffer) {
  let encoding = 'utf-8', content
  try { content = new TextDecoder('utf-8', { fatal: true }).decode(buffer) }
  catch { encoding = 'windows-1252'; content = new TextDecoder(encoding).decode(buffer) }
  const first = content.split(/\r?\n/, 1)[0]
  const delimiter = [',', ';'].find(d => {
    try { return parse(first, { delimiter: d, bom: true })[0]?.map(normalizedHeader).includes('MISTURA') } catch { return false }
  })
  if (!delimiter) throw new Error('MISTURA: encabezado CSV inválido; se espera coma o punto y coma.')
  // Read arrays first: this export can omit the unused tail of its final total.
  // Relaxing the tokenizer does NOT relax component validation below.
  const input = parse(content, { delimiter, bom: true, skip_empty_lines: true, trim: true, info: true, relax_column_count: true })
  const headers = input[0].record.map(normalizedHeader)
  if (new Set(headers).size !== headers.length) throw new Error('MISTURA: columnas duplicadas en el encabezado.')
  const missing = required.filter(k => !headers.includes(k))
  if (missing.length) throw new Error(`MISTURA: faltan columnas obligatorias: ${missing.join(', ')}`)
  if(headers.some(h=>!h||h.startsWith('_')))throw new Error('MISTURA: encabezados vacíos o reservados no permitidos.')
  let compactTotals = 0
  const parsed = input.slice(1).map(entry => {
    const fields = entry.record
    let values = fields
    if (fields.length !== headers.length) {
      const prefix = MISTURA_COLUMNS.indexOf('TIPO_TESTE')
      const isCompactTotal = headers.slice(0,prefix).every((h,i) => h === MISTURA_COLUMNS[i])
        && headers.length >= prefix
        && fields.length === prefix + 1
        && normalizedHeader(fields[0]) === 'TOT MIST:'
        && normalizedHeader(fields.at(-1)) === 'TOTAIS MISTURA'
      if (!isCompactTotal) throw new Error(`MISTURA: línea ${entry.info.lines} con ${fields.length} campos; se esperan ${headers.length}. Solo se admite el subtotal compacto TOTAIS MISTURA identificado.`)
      values = [...fields.slice(0,prefix), ...Array(headers.length-prefix).fill('')]
      values[headers.indexOf('SELETOR')] = fields.at(-1)
      compactTotals++
    }
    return { ...entry, record: Object.fromEntries(headers.map((h,i) => [h,values[i]])) }
  })
  const records = [], groups = new Map(), identities = new Set()
  const report = { type: 'mistura-detail-v1', encoding, delimiter, sourceRows: parsed.length, details: 0, repeatedHeaders: 0, producerTotals: 0, mixtureTotals: 0, compactTotals, warnings: [], extraHeaders: headers.filter(h => !MISTURA_COLUMNS.includes(h)) }
  for (const entry of parsed) {
    const row = Object.fromEntries(Object.entries(entry.record).map(([k, v]) => [k, clean(v)]))
    const line = entry.info.lines
    if (row.FILIAL === 'FILIAL' && normalizedHeader(row.MISTURA) === 'MISTURA' && row.SELETOR === 'SELETOR') { report.repeatedHeaders++; continue }
    const selector = normalizedHeader(row.SELETOR)
    if (!['TOTAIS ID', 'TOTAIS PRODUTOR', 'TOTAIS MISTURA'].includes(selector)) throw new Error(`MISTURA: tipo de fila no reconocido en línea ${line}: ${row.SELETOR || '(vacío)'}`)
    if (selector === 'TOTAIS PRODUTOR') { report.producerTotals++; continue }
    if (!/^\d+$/.test(row.MISTURA)) throw new Error(`MISTURA: identificación inválida en línea ${line}.`)
    if (selector === 'TOTAIS MISTURA') {
      report.mixtureTotals++
      // Printed totals do not carry a numeric FILIAL; associate them below by mixture.
      continue
    }
    for (const field of ['FILIAL', 'MISTURA', 'LOTE_FIACAO', 'ID']) {
      if (!/^\d+$/.test(row[field])) throw new Error(`MISTURA: ${field} inválido en línea ${line}.`)
    }
    for (const field of ['NOME_PRODUTOR', 'LOTE']) if (!row[field]) throw new Error(`MISTURA: ${field} vacío en línea ${line}.`)
    const quantity = parseHviNumber(row.QTDE), weight = parseHviNumber(row.PESO)
    if (!Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(weight) || weight <= 0) throw new Error(`MISTURA: QTDE/PESO inválidos en línea ${line}; se esperan fardos enteros y kg positivos con formato regional.`)
    const key = mixtureKey(row), identity = JSON.stringify([key, normalizedCode(row.ID)])
    if (identities.has(identity)) throw new Error(`MISTURA: componente ID ${row.ID} duplicado en mezcla ${row.MISTURA}, línea ${line}.`)
    identities.add(identity)
    if (!groups.has(key)) groups.set(key, { filial: row.FILIAL, mistura: row.MISTURA, loteFiacao: row.LOTE_FIACAO, count: 0, quantity: 0, weight: 0 })
    const group = groups.get(key)
    if (normalizedCode(group.loteFiacao) !== normalizedCode(row.LOTE_FIACAO)) throw new Error(`MISTURA: mezcla ${row.MISTURA} asociada a más de un LOTE_FIACAO.`)
    group.count++; group.quantity += quantity; group.weight += weight
    records.push({ ...row, _source_row: line })
  }
  if (!records.length) throw new Error('MISTURA: CSV sin componentes válidos; se conserva la información vigente.')
  const totals = parsed.filter(e => normalizedHeader(e.record.SELETOR) === 'TOTAIS MISTURA')
  const matchedTotals = new Set()
  for (const group of groups.values()) {
    const matches = totals.filter(e => normalizedCode(e.record.MISTURA) === normalizedCode(group.mistura) && normalizedCode(e.record.LOTE_FIACAO) === normalizedCode(group.loteFiacao))
    if (matches.length !== 1) throw new Error(`MISTURA: se requiere un total único para validar la mezcla ${group.mistura}.`)
    const total = matches[0], totalQuantity = parseHviNumber(total.record.QTDE), totalWeight = parseHviNumber(total.record.PESO)
    if (matchedTotals.has(total.info.lines)) throw new Error(`MISTURA: total ambiguo entre filiales para mezcla ${group.mistura}.`)
    if (totalQuantity !== group.quantity || !Number.isFinite(totalWeight) || Math.abs(totalWeight - group.weight) > Math.max(.05, group.count * .01)) throw new Error(`MISTURA: el detalle de ${group.mistura} no coincide con su total de fardos/kg. No se importa una receta incompleta.`)
    matchedTotals.add(total.info.lines)
  }
  if (matchedTotals.size !== totals.length) throw new Error('MISTURA: hay totales sin detalle o ambiguos; revisar el alcance del archivo.')
  const hvi = ['SCI', 'MIC', 'UHML', 'UI', 'SF', 'STR', 'ELG']
  for (const row of records) for (const field of hvi) {
    if (!row[field] || !Number.isFinite(parseHviNumber(row[field]))) report.warnings.push({ line: row._source_row, mixture: row.MISTURA, lot: row.LOTE, variable: field, reason: 'HVI ausente o inválido; no usar como cero en proyecciones' })
  }
  report.details = records.length; report.mixtures = groups.size
  report.skipped = report.sourceRows - records.length
  return { headers, records, groups: [...groups.values()], report, content, hash: createHash('sha256').update(buffer).digest('hex') }
}

export async function ensureMisturaSchema(client) {
  await client.query(`CREATE TABLE IF NOT EXISTS tb_mistura_detalhe (
    ${MISTURA_COLUMNS.map(c => `${quote(c)} TEXT`).join(',')},
    _source_row INTEGER NOT NULL, _source_hash TEXT NOT NULL, _imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), _raw_record JSONB NOT NULL
  )`)
  await client.query('CREATE INDEX IF NOT EXISTS idx_mistura_detalhe_recipe ON tb_mistura_detalhe ("FILIAL", "MISTURA")')
  await client.query(`CREATE TABLE IF NOT EXISTS tb_mistura_import_history (
    id BIGSERIAL PRIMARY KEY, imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    csv_file TEXT NOT NULL, source_hash TEXT NOT NULL, source_mtime TIMESTAMPTZ NOT NULL,
    source_csv TEXT NOT NULL, report JSONB NOT NULL
  )`)
  await client.query(`CREATE TABLE IF NOT EXISTS tb_mistura_schema_approvals (
    id BIGSERIAL PRIMARY KEY, approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), headers JSONB NOT NULL,
    csv_file TEXT NOT NULL, differences JSONB NOT NULL)`)
  // Operational rule: the greatest generated MISTURA is the current reference,
  // regardless of overlapping historic start/end dates or its LOTE_FIACAO number.
  await client.query(`CREATE OR REPLACE VIEW vw_mistura_actual AS
    SELECT DISTINCT ON ("FILIAL") "FILIAL", "MISTURA", "LOTE_FIACAO", _source_hash, _imported_at
    FROM tb_mistura_detalhe ORDER BY "FILIAL", "MISTURA"::numeric DESC, _imported_at DESC, "ID"::numeric DESC`)
}

export async function persistMisturaDetails(client, prepared, source) {
  for (const group of prepared.groups) {
    await client.query(`DELETE FROM tb_mistura_detalhe
      WHERE ltrim("FILIAL", '0') = ltrim($1, '0') AND ltrim("MISTURA", '0') = ltrim($2, '0')`, [group.filial, group.mistura])
  }
  const sourceColumns=[...new Set([...MISTURA_COLUMNS,...prepared.headers])]
  const columns = [...sourceColumns, '_source_row', '_source_hash', '_raw_record']
  const sql = `INSERT INTO tb_mistura_detalhe (${columns.map(quote).join(',')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(',')})`
  for (const row of prepared.records) await client.query(sql, [...sourceColumns.map(c => row[c] || null), row._source_row, prepared.hash, JSON.stringify(row)])
  const latest = (await client.query('SELECT * FROM vw_mistura_actual ORDER BY "FILIAL"')).rows
  const report = { ...prepared.report, latest: latest.map(r => ({ filial: r.FILIAL, mistura: r.MISTURA, loteFiacao: r.LOTE_FIACAO })), sourceHash: prepared.hash }
  await client.query('INSERT INTO tb_mistura_import_history (csv_file,source_hash,source_mtime,source_csv,report) VALUES ($1,$2,$3,$4,$5::jsonb)', [source.file, prepared.hash, source.mtime, prepared.content, JSON.stringify(report)])
  return report
}

export async function importMisturaCsv(pool, csvPath) {
  const started = Date.now()
  // Parse and check totals before touching the database; use exactly these bytes.
  const descriptor = fs.openSync(csvPath, 'r')
  let bytes, before, after
  try { before = fs.fstatSync(descriptor); bytes = fs.readFileSync(descriptor); after = fs.fstatSync(descriptor) } finally { fs.closeSync(descriptor) }
  if (before.size !== after.size || before.mtimeMs !== after.mtimeMs) throw new Error('MISTURA: el archivo cambió durante la lectura; volver a exportar/importar.')
  const prepared = parseMisturaCsv(bytes), client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(721542)')
    await ensureMisturaSchema(client)
    const diff=await misturaSchemaDiff(client,prepared.headers)
    if(diff.hasDifferences)throw new Error(`MISTURA: cambio de columnas pendiente de autorización. Nuevas: ${diff.extraColumns.join(', ')||'ninguna'}. Faltantes: ${diff.missingColumns.join(', ')||'ninguna'}. Revisa Sincronizar Columnas en Control de Importaciones.`)
    const report = await persistMisturaDetails(client, prepared, { file: path.basename(csvPath), mtime: before.mtime })
    const note = `${report.details} componentes; ${report.mixtures} mezclas; ${report.skipped} encabezados/subtotales omitidos. Vigente: ${report.latest.map(i => `MISTURA ${Number(i.mistura)} / lote ${Number(i.loteFiacao)}`).join('; ')}`
    const duration = Date.now() - started
    await client.query(`INSERT INTO tb_import_metadata
      (table_name,last_import_date,file_mtime,rows_imported,csv_file,last_mode,last_skipped,last_mode_reason,last_validation,last_duration_ms,updated_at)
      VALUES ($1,NOW(),$2,$3,$4,'mistura_snapshot',$5,$6,$7::jsonb,$8,NOW())
      ON CONFLICT (table_name) DO UPDATE SET last_import_date=NOW(),file_mtime=$2,rows_imported=$3,csv_file=$4,last_mode='mistura_snapshot',last_skipped=$5,last_mode_reason=$6,last_validation=$7::jsonb,last_duration_ms=$8,last_error=NULL,updated_at=NOW()`,
    [MISTURA_TABLE, before.mtime, prepared.records.length, path.basename(csvPath), report.skipped, note, JSON.stringify(report), duration])
    await client.query('COMMIT')
    return { success: true, table: MISTURA_TABLE, rows: prepared.records.length, skipped: report.skipped, mode: 'mistura_snapshot', modeReason: note, executionTimeMs: duration, file_mtime: before.mtime, misturaReport: report }
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
}
