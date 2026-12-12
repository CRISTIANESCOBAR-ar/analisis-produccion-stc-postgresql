import fs from 'node:fs'
import { parse } from 'csv-parse/sync'

export function previousProductionDay(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const part = name => parts.find(p => p.type === name).value
  const day = new Date(`${part('year')}-${part('month')}-${part('day')}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() - 1)
  return day.toISOString().slice(0, 10)
}

function dateKey(value) {
  const raw = String(value ?? '').trim()
  const br = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s.*)?$/)
  const iso = br ? `${br[3]}-${br[2]}-${br[1]}` : raw.match(/^\d{4}-\d{2}-\d{2}(?=$|[ T])/)?.[0]
  return iso && !Number.isNaN(Date.parse(iso)) && new Date(iso).toISOString().slice(0, 10) === iso ? iso : null
}

function minutes(value) {
  let s = String(value ?? '').trim()
  if (!s) return null
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '')
  s = s.replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

export function readTecelagemRules() {
  return JSON.parse(fs.readFileSync(new URL('../config/tecelagem-import.json', import.meta.url), 'utf8'))
}

// Only the bytes supplied here are validated; the importer must load this same snapshot.
export function validateTecelagemCsv(content, rules = readTecelagemRules(), now = new Date()) {
  const targetDate = previousProductionDay(now, rules.timeZone)
  const report = { targetDate, checkedAt: now.toISOString(), source: 'rptProducaoMaquina.csv', ready: false, expectedMachines: 0, presentMachines: 0, completeMachines: 0, issues: [], errors: [] }
  try {
    const expected = new Map()
    for (const range of rules.roster || []) {
      for (let n = range.first; n <= range.last; n++) {
        const machine = range.prefix + String(n).padStart(range.digits, '0')
        expected.set(`${range.filial}|${machine}`, { filial: range.filial, machine })
      }
    }
    if (!expected.size) throw new Error('El padrón de telares está vacío.')
    report.expectedMachines = expected.size
    const turns = Object.entries(rules.turnMinutes)
    const daily = turns.reduce((sum, [, n]) => sum + n, 0)
    if (daily !== 1440 || turns.some(([, n]) => !Number.isFinite(n) || n <= 0) || !Number.isFinite(rules.toleranceMinutes) || rules.toleranceMinutes < 0) throw new Error('Configuración de turnos inválida.')
    const required = ['FILIAL', 'DT_BASE_PRODUCAO', 'SELETOR', 'MAQUINA', 'TURNO', 'TEMPO LEIT MIN']
    let headers
    const rows = parse(content, { bom: true, trim: true, skip_empty_lines: true, relax_column_count: false,
      columns: raw => { headers = raw.map(h => h.replace(/\s+/g, ' ').trim()); return headers }
    })
    const missing = required.filter(h => headers?.filter(value => value === h).length !== 1)
    if (missing.length) throw new Error(`Faltan columnas: ${missing.join(', ')}.`)
    const actual = new Map()
    rows.forEach((row, index) => {
      if (row.SELETOR.toUpperCase() !== 'TECELAGEM') return
      const date = dateKey(row.DT_BASE_PRODUCAO)
      if (!date) { report.errors.push(`Registro ${index + 2}: fecha de producción inválida.`); return }
      if (date !== targetDate) return
      const key = `${row.FILIAL}|${row.MAQUINA}`
      if (!expected.has(key)) {
        report.errors.push(`Registro ${index + 2}: telar ${row.FILIAL}/${row.MAQUINA || '(vacío)'} fuera del padrón.`)
        return
      }
      const entry = actual.get(key) || { total: 0, turns: {} }
      actual.set(key, entry)
      const turn = row.TURNO.toUpperCase()
      const value = minutes(row['TEMPO LEIT MIN'])
      if (!Object.hasOwn(rules.turnMinutes, turn) || value === null) {
        report.errors.push(`Registro ${index + 2}: telar ${row.MAQUINA}, turno ${turn || '(vacío)'}: turno o TEMPO LEIT MIN inválido.`)
        return
      }
      entry.total += value
      entry.turns[turn] = (entry.turns[turn] || 0) + value
    })
    report.presentMachines = actual.size
    for (const [key, machine] of expected) {
      const entry = actual.get(key)
      const badTurns = turns.filter(([turn, expectedMinutes]) => !entry || !Object.hasOwn(entry.turns, turn) || Math.abs(entry.turns[turn] - expectedMinutes) > rules.toleranceMinutes)
      if (!badTurns.length && Math.abs(entry.total - daily) <= rules.toleranceMinutes) report.completeMachines++
      for (const [turn, expectedMinutes] of badTurns) {
        const receivedMinutes = entry?.turns[turn] ?? 0
        report.issues.push({ ...machine, turn, expectedMinutes, receivedMinutes, missingMinutes: Math.max(0, expectedMinutes - receivedMinutes), dailyMinutes: entry?.total ?? 0,
          status: !entry ? 'MACHINE_ABSENT' : !Object.hasOwn(entry.turns, turn) ? 'TURN_ABSENT' : receivedMinutes < expectedMinutes ? 'INCOMPLETE' : 'EXCESS' })
      }
    }
    report.ready = !report.errors.length && !report.issues.length
  } catch (error) {
    report.errors.push(error.message)
  }
  return report
}

export function inspectTecelagemFile(csvPath) {
  try { return validateTecelagemCsv(fs.readFileSync(csvPath, 'utf8')) }
  catch (error) {
    return { ready: false, targetDate: previousProductionDay(new Date(), 'America/Argentina/Buenos_Aires'), issues: [], errors: [error.message] }
  }
}

export function assertTecelagemReady(report) {
  report ||= { ready: false, issues: [], errors: ['No se pudo comprobar el archivo de producción.'] }
  if (report.ready) return
  const error = new Error(`Importación bloqueada: información de tejeduría incompleta o inválida para ${report.targetDate}. Revise los telares y turnos y vuelva a generar el archivo.`)
  error.status = 422
  error.productionValidation = report
  throw error
}
