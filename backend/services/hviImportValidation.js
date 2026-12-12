import { createHash } from 'node:crypto'

// CSV local: coma decimal y punto de miles. Un punto aislado no se interpreta
// como decimal: su significado es ambiguo en esta fuente.
export function parseHviNumber(value) {
  const text = String(value ?? '').trim()
  if (!text) return null
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(text)) return NaN
  return Number(text.replaceAll('.', '').replace(',', '.'))
}

export function validateHviRecords(records, rules, previous = null) {
  const groups = new Map()
  const nfeRows = []
  let checkedNfeRows = 0
  let affectedRows = 0
  let mistRows = 0
  records.forEach((row, index) => {
    const mist = String(row.TIPO_MOV ?? '').trim().toUpperCase() === 'MIST'
    const nfe = String(row.TIPO_MOV ?? '').trim().toUpperCase() === 'NFE'
    if (nfe) checkedNfeRows++
    const observations = {}
    if (mist) mistRows++
    let affected = false
    const add = (variable, reason, value = row[variable]) => {
      affected = true
      if (nfe && Object.hasOwn(rules.ranges, variable)) {
        const number = parseHviNumber(value)
        const [min, max] = rules.ranges[variable]
        const distance = Number.isFinite(number) ? Math.max(min - number, number - max, 0) / (max - min) : Infinity
        const { medium = 0.10, high = 0.25 } = rules.severityFractionOfRange || {}
        observations[variable] = {
          reason, severity: distance > high ? 'high' : distance > medium ? 'medium' : 'low',
          range: [min, max]
        }
      }
      const identity = [row.ID, row.ITEM, row.LOTE, row.PRODUTOR, row.LOTE_FIAC, row.MISTURA, variable, String(value ?? ''), reason]
      const key = createHash('sha256').update(JSON.stringify(identity)).digest('hex')
      if (!groups.has(key)) groups.set(key, {
        key, variable, value: String(value ?? ''), reason,
        id: row.ID || '', materialLot: row.LOTE || '', producer: row.PRODUTOR || '',
        lot: row.LOTE_FIAC || '', mixture: row.MISTURA || '',
        sequences: [], csvRows: [], movements: 0
      })
      const issue = groups.get(key)
      issue.movements++
      if (row.SEQ && !issue.sequences.includes(row.SEQ)) issue.sequences.push(row.SEQ)
      issue.csvRows.push(row.__csvRow || index + 2)
    }
    for (const [field, [min, max]] of Object.entries(rules.ranges)) {
      const value = parseHviNumber(row[field])
      if (value === null) {
        if (mist || nfe) add(field, `Sin dato HVI en movimiento ${nfe ? 'NFE' : 'MIST'}`)
      } else if (!Number.isFinite(value)) add(field, 'Formato numérico inválido o ambiguo; se espera coma decimal')
      else if (value < min || value > max) add(field, `Fuera del rango de revisión ${min} a ${max}`)
    }
    if (mist) {
      for (const field of ['LOTE_FIAC', 'MISTURA', 'SEQ']) {
        if (!String(row[field] ?? '').trim()) add(field, 'Identificación faltante en movimiento MIST')
      }
      for (const field of ['QTDE', 'PESO', 'PESO_MEDIO']) {
        const value = parseHviNumber(row[field])
        if (value === null || !Number.isFinite(value) || value <= 0) add(field, 'Se espera un número positivo con formato regional')
        else if (field === 'QTDE' && !Number.isInteger(value)) add(field, 'Cantidad de fardos no entera')
      }
      const qty = parseHviNumber(row.QTDE), weight = parseHviNumber(row.PESO), average = parseHviNumber(row.PESO_MEDIO)
      if ([qty, weight, average].every(v => Number.isFinite(v) && v > 0)) {
        const expected = qty * average
        if (Math.abs(weight - expected) > Math.max(rules.weightAbsoluteToleranceKg, expected * rules.weightRelativeTolerance)) {
          add('PESO', 'PESO no coincide con QTDE × PESO_MEDIO dentro de la tolerancia configurada')
        }
      }
    }
    if (affected) affectedRows++
    if (nfe && Object.keys(observations).length) {
      const fields = ['ID', 'DATA_MOVIMENTO', 'TIPO_MOV', 'PRODUTOR', 'LOTE', ...Object.keys(rules.ranges), 'TIPO']
      nfeRows.push({ values: Object.fromEntries(fields.map(k => [k, String(row[k] ?? '').trim()])), observations })
    }
  })
  const previousKeys = new Set((previous?.issues || []).map(i => i.key))
  const issues = [...groups.values()].map(i => ({ ...i, status: !previous ? 'primera revisión' : previousKeys.has(i.key) ? 'persistente' : 'nueva' }))
  const currentKeys = new Set(issues.map(i => i.key))
  return {
    ruleVersion: rules.version, checkedAt: new Date().toISOString(), checkedRows: records.length,
    nfeRows, checkedNfeRows, ranges: rules.ranges,
    severityFractionOfRange: rules.severityFractionOfRange || { medium: 0.10, high: 0.25 },
    mistRows, affectedRows, issueCount: issues.length, issues,
    newCount: previous ? issues.filter(i => i.status === 'nueva').length : null,
    persistentCount: previous ? issues.filter(i => i.status === 'persistente').length : null,
    resolvedCount: previous ? [...previousKeys].filter(k => !currentKeys.has(k)).length : null,
    resolutionNote: 'Ausente en el CSV actual no demuestra corrección: el registro puede haber sido retirado.'
  }
}
