import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { parse } from 'csv-parse/sync'

export const ESTOQUE_PECAS_TABLE = 'tb_estoque_pecas'
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024
const quote = name => '"' + name.replaceAll('"', '""') + '"'

export function parseEstoquePecas(bytes) {
  let content
  try { content = new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  catch { content = new TextDecoder('windows-1252').decode(bytes) }
  let rows = parse(content, { bom: true, skip_empty_lines: true, trim: true })
  const headers = rows.shift()
  if (!headers?.length || new Set(headers).size !== headers.length || headers.some(h => !h || Buffer.byteLength(h) > 63)) {
    throw new Error('Stock: encabezado vacío, duplicado o demasiado largo.')
  }
  const required = ['EMP', 'ARTIGO', 'PARTIDA', 'SEQ', 'METROS', 'STATUS']
  if (required.some(h => !headers.includes(h))) throw new Error('Stock: faltan columnas indispensables.')
  rows = rows.filter(row => !row.every((value, i) => value === headers[i]))
  if (!rows.length) throw new Error('Stock: CSV sin piezas; se conserva el stock vigente.')
  for (const row of rows) {
    if (['EMP', 'ARTIGO', 'PARTIDA', 'SEQ', 'METROS'].some(h => !row[headers.indexOf(h)])) throw new Error('Stock: pieza incompleta; se conserva el stock vigente.')
  }
  return { headers, rows }
}

// One compressed snapshot of the previous database contents, replaced atomically.
export async function importEstoquePecas(pool, csvPath) {
  const start = Date.now()
  const fd = fs.openSync(csvPath, 'r')
  let bytes, fileMtime
  try { fileMtime = fs.fstatSync(fd).mtime; bytes = fs.readFileSync(fd) }
  finally { fs.closeSync(fd) }
  const { headers, rows } = parseEstoquePecas(bytes)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(721543)')
    await client.query('CREATE TABLE IF NOT EXISTS tb_estoque_pecas (' + headers.map(h => quote(h) + ' TEXT').join(', ') + ')')
    await client.query('LOCK TABLE tb_estoque_pecas IN ACCESS EXCLUSIVE MODE')
    await client.query(`CREATE TABLE IF NOT EXISTS tb_estoque_pecas_backup (
      id INTEGER PRIMARY KEY CHECK (id = 1), captured_at TIMESTAMPTZ NOT NULL,
      source_import_at TIMESTAMP, rows_count INTEGER NOT NULL,
      format TEXT NOT NULL DEFAULT 'json+gzip', payload BYTEA NOT NULL
      CHECK (octet_length(payload) <= 20971520))`)
    const previous = (await client.query('SELECT * FROM tb_estoque_pecas')).rows
    let backupBytes = 0
    if (previous.length) {
      const payload = gzipSync(Buffer.from(JSON.stringify(previous)))
      if (payload.length > MAX_BACKUP_BYTES) throw new Error('Stock: respaldo supera 20 MB; se conserva el stock vigente.')
      backupBytes = payload.length
      await client.query(`INSERT INTO tb_estoque_pecas_backup (id,captured_at,source_import_at,rows_count,payload)
        VALUES (1,NOW(),(SELECT last_import_date FROM tb_import_metadata WHERE table_name=$1),$2,$3)
        ON CONFLICT(id) DO UPDATE SET captured_at=EXCLUDED.captured_at,
        source_import_at=EXCLUDED.source_import_at,rows_count=EXCLUDED.rows_count,payload=EXCLUDED.payload`,
      [ESTOQUE_PECAS_TABLE, previous.length, payload])
    }
    const existing = (await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1", [ESTOQUE_PECAS_TABLE])).rows.map(r => r.column_name)
    if (existing.some(h => !headers.includes(h))) throw new Error('Stock: faltan columnas del formato anterior; revise el CSV.')
    for (const h of headers.filter(h => !existing.includes(h))) await client.query('ALTER TABLE tb_estoque_pecas ADD COLUMN ' + quote(h) + ' TEXT')
    await client.query('TRUNCATE TABLE tb_estoque_pecas')
    for (let offset = 0; offset < rows.length; offset += 500) {
      const batch = rows.slice(offset, offset + 500)
      const placeholders = batch.map((r, i) => '(' + r.map((_, j) => '$' + (i * headers.length + j + 1)).join(',') + ')').join(',')
      await client.query('INSERT INTO tb_estoque_pecas (' + headers.map(quote).join(',') + ') VALUES ' + placeholders, batch.flat())
    }
    const note = 'Reemplazo completo. Respaldo: ' + previous.length + ' piezas, ' + backupBytes + ' bytes comprimidos. Una versión anterior (máximo 20 MB).'
    await client.query(`INSERT INTO tb_import_metadata(table_name,last_import_date,file_mtime,rows_imported,csv_file,last_mode,last_mode_reason,updated_at)
      VALUES($1,NOW(),$2,$3,$4,'snapshot_replace',$5,NOW()) ON CONFLICT(table_name) DO UPDATE
      SET last_import_date=NOW(),file_mtime=$2,rows_imported=$3,csv_file=$4,last_mode='snapshot_replace',last_mode_reason=$5,last_error=NULL,updated_at=NOW()`,
    [ESTOQUE_PECAS_TABLE, fileMtime, rows.length, path.basename(csvPath), note])
    await client.query('COMMIT')
    return { success: true, table: ESTOQUE_PECAS_TABLE, rows: rows.length, mode: 'snapshot_replace', modeReason: note, backupBytes, backupRows: previous.length, executionTimeMs: Date.now() - start, file_mtime: fileMtime }
  } catch (error) { await client.query('ROLLBACK'); throw error }
  finally { client.release() }
}
