import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import XLSX from 'xlsx'

export const ROMANEIO_TABLE = 'tb_entregas_tejido'
export const ROMANEIO_FILE = 'Romaneio_Tecido.csv'
export const hashBytes = bytes => createHash('sha256').update(bytes).digest('hex')
export const HEADERS = ['EMP','PEDIDO','ITEM','ROMANEIO','DATA','CLIENTE','ENDEREÇO','CIDADE','PESO LIQUIDO','PESO BRUTO','METROS_DOCUMENTO','VOLUMES','TRANSPORTADORA','ARTIGO','NOME MERCADO','TRAMA','Q','GR','ORD','PRATE','PAL_PI','PECA','SEQ','ANT','QUAL','METROS_PIEZA','P.LIQ','P.BRU','PS/M2','NU','LARG.','PTS.','EME','DT.REVIS.','PECAS','ETIQUETA']

export function readSnapshot(file) {
  const fd = fs.openSync(file, 'r')
  try {
    const before = fs.fstatSync(fd), bytes = fs.readFileSync(fd), after = fs.fstatSync(fd)
    if (before.size !== after.size || before.mtimeMs !== after.mtimeMs) throw new Error('El archivo cambió durante su lectura; reintente la carga.')
    return { bytes, hash: hashBytes(bytes), mtime: before.mtime, file: path.basename(file), path: file }
  } finally { fs.closeSync(fd) }
}

// The CSV remains usable without Excel in a container. A newer XLSX, when
// accessible, is converted by the same import action, never by a second UI.
export function resolveRomaneioSource(folder) {
  const csv = path.join(folder, ROMANEIO_FILE)
  const candidates = [process.env.ROMANEIO_XLSX_PATH, path.join(folder, 'Romaneio_Tecido.xlsx'), path.join(path.dirname(folder), 'Romaneio_Tecido.xlsx')].filter(Boolean)
  const xlsx = candidates.filter(f => fs.existsSync(f)).sort((a,b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]
  if (xlsx && (!fs.existsSync(csv) || fs.statSync(xlsx).mtimeMs >= fs.statSync(csv).mtimeMs - 1)) return xlsx
  return csv
}

export function xlsxRows(bytes) {
  // SheetJS traverses worksheet XML and expands !ref from actual cells. Do not
  // use the declared dimension or sheet_to_json's duplicate-header renaming.
  const book = XLSX.read(bytes, { type: 'buffer', dense: true, cellDates: false })
  const sheet = book.Sheets['lista de tecidos']
  if (!sheet) throw new Error('Romaneos: falta la hoja “lista de tecidos”.')
  if (sheet.some(row => row?.slice(36).some(cell => String(cell?.v ?? '').trim()))) throw new Error('Romaneos: se detectaron columnas adicionales; revisar el formato antes de cargar.')
  return Array.from({ length: sheet.length }, (_, i) => Array.from({ length: 36 }, (_, j) => {
    const cell = sheet[i]?.[j]
    if (!cell) return ''
    if (i && [4,33].includes(j) && cell.t === 'n') {
      const d = XLSX.SSF.parse_date_code(cell.v)
      if (!d) throw new Error(`Fecha Excel inválida en fila ${i+1}.`)
      return `${String(d.y).padStart(4,'0')}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`
    }
    // Numeric amounts use their value, identifiers use their formatted text.
    return String(cell.t === 'n' && [8,9,10,11,25,26,27,28,30,31].includes(j) ? cell.v : cell.w ?? cell.v ?? '').trim()
  }))
}

export function encodeRomaneioCsv(rows) {
  return '\uFEFF' + rows.map(row => row.map(v => '"' + String(v ?? '').replaceAll('"','""') + '"').join(',')).join('\r\n') + '\r\n'
}

export function writeSiblingCsv(file, rows, destination) {
  const output = destination || path.join(path.dirname(file), ROMANEIO_FILE)
  const tmp = output + '.' + randomUUID() + '.tmp'
  try {
    fs.writeFileSync(tmp, encodeRomaneioCsv([HEADERS,...rows])); fs.renameSync(tmp, output)
    const stat=fs.statSync(file)
    fs.utimesSync(output,stat.atime,stat.mtime)
  }
  finally { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) }
  return output
}
