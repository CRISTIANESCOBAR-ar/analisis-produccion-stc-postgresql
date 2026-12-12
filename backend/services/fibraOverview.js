import { createHash } from 'node:crypto'
import { parseHviNumber } from './hviImportValidation.js'

export const metrics = ['SCI', 'MIC', 'MAT', 'UHML', 'UI', 'SF', 'STR', 'ELG', 'MST', 'RD', '+b', 'TrCNT', 'TrAR']
const text = value => String(value ?? '').trim()
const num = value => typeof value === 'number' ? (Number.isFinite(value) ? value : null) : parseHviNumber(value)
const code = value => text(value).replace(/^0+(?=\d)/, '')

export function productionTime(date, hour = '') {
  const d = text(date).match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  const iso = text(date).match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const parts = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : d ? [Number(d[3]), Number(d[2]), Number(d[1])] : null
  if (!parts) return null
  const [y, m, day] = parts, check = new Date(Date.UTC(y, m - 1, day))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== day) return null
  const h = text(hour).match(/^(\d{1,2}):(\d{2})$/)
  if (hour && (!h || Number(h[1]) > 23 || Number(h[2]) > 59)) return null
  return Date.parse(`${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}T${h ? h[1].padStart(2, '0') : '00'}:${h ? h[2] : '00'}:00-03:00`)
}

export function buildFibraOverview(source, now = Date.now(), { includeRegistered = false } = {}) {
  const groups = new Map()
  for (const raw of source) {
    const row = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]))
    row['+b'] ??= row.PLUS_B
    const kind = text(row.TIPO_MOV)
    if (!['NFE', 'MIST'].includes(kind)) continue
    const identity = kind === 'MIST' ? [kind, code(row.MISTURA), code(row.SEQ)] : [kind, text(row.PRODUTOR), text(row.NF), text(row.DATA_MOVIMENTO)]
    const key = JSON.stringify(identity)
    if (!groups.has(key)) groups.set(key, { key, kind, rows: [] })
    groups.get(key).rows.push(row)
  }
  const items = [...groups.values()].map(group => {
    const { rows, kind, key } = group, first = rows[0]
    const kg = rows.reduce((s, r) => s + (num(r.PESO) > 0 ? num(r.PESO) : 0), 0)
    const missingWeights = rows.filter(r => !(num(r.PESO) > 0)).length
    const values = Object.fromEntries(metrics.map(metric => {
      let weighted = 0, covered = 0
      for (const row of rows) {
        const x = num(row[metric]), weight = num(row.PESO)
        if (x !== null && Number.isFinite(x) && weight > 0) { weighted += x * weight; covered += weight }
      }
      return [metric, { value: covered ? weighted / covered : null, coverage: kg ? covered / kg : 0 }]
    }))
    const stamps = [...new Set(rows.map(r => JSON.stringify([text(r.DT_ENTRADA_PROD), text(r.HR_ENTRADA_PROD), text(r.TURNO_ENT_PROD), text(r.LADO)])))]
    let status = 'Compra registrada', timestamp = productionTime(first.DATA_MOVIMENTO)
    if (kind === 'MIST') {
      timestamp = productionTime(first.DT_ENTRADA_PROD, first.HR_ENTRADA_PROD)
      const anyEntry = rows.some(r => [r.DT_ENTRADA_PROD, r.HR_ENTRADA_PROD, r.TURNO_ENT_PROD, r.LADO].some(v => text(v) && text(v) !== ':'))
      status = stamps.length > 1 ? 'Datos de entrada contradictorios' : !anyEntry ? 'Sin entrada registrada'
        : !timestamp || !/^\d{1,2}:\d{2}$/.test(text(first.HR_ENTRADA_PROD)) || !text(first.LADO) || !text(first.TURNO_ENT_PROD) ? 'Entrada incompleta'
          : timestamp > now ? 'Entrada programada' : 'Ingreso registrado'
      if (stamps.length > 1) timestamp = null
    }
    const issues = []
    if (missingWeights) issues.push(`${missingWeights} componente(s) sin peso válido; ponderación incompleta`)
    const incomplete = metrics.filter(m => values[m].coverage < 0.999999)
    if (incomplete.length) issues.push(`Cobertura incompleta: ${incomplete.join(', ')}`)
    if (kind === 'MIST' && (!text(first.MISTURA) || !text(first.SEQ))) issues.push('Identificación de carga incompleta')
    if (kind === 'NFE' && (!text(first.NF) || !text(first.PRODUTOR))) issues.push('Identificación de compra incompleta')
    if (['Datos de entrada contradictorios', 'Entrada incompleta'].includes(status)) issues.push(status)
    const correctionCount = rows.filter(r => r._hvi_corrections && JSON.stringify(r._hvi_corrections) !== '[]' && JSON.stringify(r._hvi_corrections) !== '{}').length
    // Only semantic fields: reordering the export or changes to DB metadata do not create news.
    const fields = ['ID', 'ITEM', 'TIPO_MOV', 'PRODUTOR', 'NF', 'LOTE', 'DATA_MOVIMENTO', 'DT_EMISSAO', 'MISTURA', 'SEQ', 'LOTE_FIAC', 'QTDE', 'PESO', 'TP', 'CLASSIFIC', 'CORTEZA', 'DT_ENTRADA_PROD', 'HR_ENTRADA_PROD', 'TURNO_ENT_PROD', 'LADO', ...metrics, '_hvi_corrections']
    const canonical = rows.map(r => JSON.stringify(fields.map(f => ['QTDE', 'PESO', ...metrics].includes(f) ? num(r[f]) : r[f] ?? null))).sort()
    const version = createHash('sha256').update(JSON.stringify(canonical)).digest('hex')
    const components = rows.map(r => ({ producer: text(r.PRODUTOR), lot: text(r.LOTE), grade: [text(r.TP), text(r.CLASSIFIC)].filter(Boolean).join(' '), bark: text(r.CORTEZA), bales: num(r.QTDE), kg: num(r.PESO), share: kg && num(r.PESO) > 0 ? num(r.PESO) / kg : null, values: Object.fromEntries(metrics.map(m => [m, num(r[m])])), ...(includeRegistered ? { registered: Object.fromEntries(fields.map(field => [field, r[field] ?? null])) } : {}) }))
    return { key, kind, version, label: kind === 'MIST' ? `${code(first.MISTURA) || '?'} / ${code(first.SEQ) || '?'}` : `${text(first.PRODUTOR) || 'Sin productor'} · NF ${text(first.NF) || '?'}`,
      kg, bales: rows.reduce((s, r) => s + (num(r.QTDE) > 0 ? num(r.QTDE) : 0), 0), status, timestamp,
      movementDate: text(first.DATA_MOVIMENTO), entryDate: stamps.length === 1 ? text(first.DT_ENTRADA_PROD) : '', entryHour: stamps.length === 1 ? text(first.HR_ENTRADA_PROD) : '',
      side: stamps.length === 1 ? text(first.LADO) : '', shift: stamps.length === 1 ? text(first.TURNO_ENT_PROD) : '',
      values, issues, correctionCount, components,
      lots: [...new Set(rows.map(r => text(r.LOTE)))], yarnLots: [...new Set(rows.map(r => text(r.LOTE_FIAC)).filter(Boolean))] }
  })
  items.sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0) || a.key.localeCompare(b.key))
  for (const item of items.filter(i => i.kind === 'MIST' && i.status === 'Ingreso registrado')) {
    const previous = items.filter(i => i.kind === 'MIST' && i.status === 'Ingreso registrado' && i.side === item.side && i.timestamp < item.timestamp).sort((a, b) => b.timestamp - a.timestamp)[0]
    if (previous) item.previous = { label: previous.label, values: previous.values, timestamp: previous.timestamp }
  }
  return { generatedAt: new Date(now).toISOString(), sourceRows: source.length, items }
}
