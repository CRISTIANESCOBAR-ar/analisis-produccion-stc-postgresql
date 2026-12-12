import { sqlParseDate, sqlParseNumberIntl } from './metricasAnalisisService.mjs'
import { validDay } from './partidasTelar.mjs'
import { machineInfo } from '../../shared/plantaLabels.js'
import { getSectorByCodDef } from '../utils/defectosSectores.mjs'

export const DEFAULTS = Object.freeze({ efficiencyTarget: 85, secondLimit: 3, minMeters: 500, minDays: 3 })
export function plantDay() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
export function shiftDay(day, offset) {
  const date = new Date(day + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}
export function revisionOptions(input = {}) {
  const end = input.end ?? shiftDay(plantDay(), -1)
  if (!validDay(end) || end > plantDay()) throw new Error('Selecciona una fecha de corte válida, hasta hoy.')
  const options = { end, start: shiftDay(end, -6), baselineStart: shiftDay(end, -34), baselineEnd: shiftDay(end, -7) }
  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    const raw = input[key] ?? fallback
    const value = typeof raw === 'number' || typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN
    const valid = Number.isFinite(value) && (key === 'minDays' ? Number.isInteger(value) && value >= 1 && value <= 7 : key === 'minMeters' ? value >= 1 && value <= 1000000 : value > 0 && value <= 100)
    if (!valid) throw new Error('Revisa los umbrales: porcentajes entre 0 y 100, metros positivos y entre 1 y 7 días mínimos.')
    options[key] = value
  }
  return options
}

// Separate aggregates deliberately avoid multiplying production by quality pieces.
export function revisionQueries(options) {
  const n = col => sqlParseNumberIntl(`btrim("${col}"::text)`)
  const production = `WITH source AS (
    SELECT btrim("MAQUINA") AS machine, ${sqlParseDate('btrim("DT_BASE_PRODUCAO")')} AS day,
      btrim("ARTIGO") AS article, btrim("TRAMA REDUZIDA 1") AS trama, btrim("BASE URDUME") AS warp,
      btrim("PARTIDA") AS partida, ${n('METRAGEM')} AS meters, ${n('PONTOS_LIDOS')} AS picks,
      ${n('PONTOS_100%')} AS theoretical, ${n('PARADA TEC TRAMA')} AS weft, ${n('PARADA TEC URDUME')} AS warp_stops
    FROM tb_produccion WHERE btrim("FILIAL")='05' AND btrim("SELETOR")='TECELAGEM'
  ) SELECT machine, day::text, article, trama, warp, array_agg(DISTINCT partida) AS partidas,
    SUM(meters) AS meters,
    SUM(picks) FILTER (WHERE picks>=0 AND theoretical>0) AS picks,
    SUM(theoretical) FILTER (WHERE picks>=0 AND theoretical>0) AS theoretical,
    SUM(meters) FILTER (WHERE picks>=0 AND theoretical>0) AS efficiency_meters,
    COUNT(*) FILTER (WHERE picks IS NULL OR picks<0 OR theoretical IS NULL OR theoretical<=0) AS missing_efficiency,
    SUM(weft) AS weft, SUM(warp_stops) AS warp_stops
    FROM source WHERE day BETWEEN $1::date AND $2::date AND meters>0
    GROUP BY machine,day,article,trama,warp ORDER BY day,machine`
  const quality = `WITH source AS (
    SELECT btrim("TEAR") AS machine, ${sqlParseDate('btrim("DT FIM TEC")')} AS day,
      ${sqlParseDate('btrim("DAT_PROD")')} AS reviewed_day, btrim("QUALIDADE") AS quality,
      btrim("COD_DE") AS code, btrim("DEFEITO") AS description, btrim("GRP_DEF") AS source_sector, ${n('METRAGEM')} AS meters
    FROM tb_calidad WHERE btrim("EMP")='STC'
  ) SELECT machine,day::text,quality,code,description,source_sector,SUM(meters) AS meters,COUNT(*) AS records
    FROM source WHERE meters>0 AND reviewed_day<=$2::date
      AND (quality ILIKE 'PRIMEIRA%' OR quality ILIKE 'SEGUNDA%')
      AND (day BETWEEN $1::date AND $2::date OR (day IS NULL AND reviewed_day BETWEEN $1::date AND $2::date))
    GROUP BY machine,day,quality,code,description,source_sector ORDER BY day,machine`
  return { production: { text: production, values: [options.baselineStart, options.end] }, quality: { text: quality, values: [options.baselineStart, options.end] } }
}

const num = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
const sum = (rows, key) => rows.reduce((total, row) => total + (num(row[key]) ?? 0), 0)
const validMeters = rows => rows.reduce((total, row) => total + (num(row.efficiency_meters) ?? num(row.meters) ?? 0), 0)
const rate = (a, b) => b > 0 ? a * 100 / b : null
const delta = (current, baseline) => current == null || baseline == null ? null : current - baseline
const loom = raw => { const info = machineInfo(raw, 'telar'); return info.recognized && info.number ? String(info.number) : null }
const context = row => row.article && row.trama && row.warp ? JSON.stringify([row.article, row.trama, row.warp]) : null
function sector(row) {
  const source = String(row.source_sector || '').trim().toUpperCase()
  if (!source) return getSectorByCodDef(row.code)
  return ({ TECELAGEM: 'TEJEDURIA', TEJEDURIA: 'TEJEDURIA', FIACAO: 'HILANDERIA', HILANDERIA: 'HILANDERIA' })[source] || source
}
function summarize(production, quality) {
  const valid = production.filter(r => num(r.picks) >= 0 && num(r.picks) !== null && num(r.theoretical) > 0)
  const reviewed = sum(quality, 'meters')
  const second = quality.filter(r => String(r.quality).toUpperCase().startsWith('SEGUNDA'))
  const weaving = second.filter(r => sector(r) === 'TEJEDURIA')
  return {
    meters: sum(production, 'meters'), days: new Set(production.map(r => r.day)).size,
    efficiencyDays: new Set(valid.map(r => r.day)).size, efficiencyMeters: validMeters(valid),
    efficiency: rate(sum(valid, 'picks'), sum(valid, 'theoretical')),
    missingEfficiency: sum(production, 'missing_efficiency'), reviewed, qualityDays: new Set(quality.map(r => r.day)).size,
    secondMeters: sum(second, 'meters'), secondPercent: rate(sum(second, 'meters'), reviewed),
    weavingSecondMeters: sum(weaving, 'meters'), weavingSecondPercent: rate(sum(weaving, 'meters'), reviewed),
    unknownSecondMeters: sum(second.filter(r => sector(r) === 'DESCONOCIDO'), 'meters'),
    weftStops: sum(production, 'weft'), warpStops: sum(production, 'warp_stops'),
  }
}
function comparable(production, others, minimum) {
  let actual = 0, theoretical = 0, expected = 0
  const machines = new Set()
  for (const row of production) {
    const key = context(row)
    if (!key || num(row.picks) === null || num(row.picks) < 0 || !(num(row.theoretical) > 0)) continue
    const peers = others.filter(r => r.loom !== row.loom && context(r) === key && num(r.picks) !== null && num(r.picks) >= 0 && num(r.theoretical) > 0)
    if (validMeters(peers) < minimum || !peers.length) continue
    const efficiency = rate(sum(peers, 'picks'), sum(peers, 'theoretical'))
    actual += Number(row.picks); theoretical += Number(row.theoretical)
    expected += efficiency * Number(row.theoretical)
    peers.forEach(r => machines.add(r.loom))
  }
  return { efficiency: rate(actual, theoretical), reference: theoretical > 0 ? expected / theoretical : null, peers: machines.size,
    coverage: rate(theoretical, sum(production, 'theoretical')) }
}

export function buildRevision(productionRows, qualityRows, options) {
  const warnings = { unmappedProduction: 0, unmappedQuality: 0, undatedQualityMeters: 0 }
  const production = [], quality = []
  for (const raw of productionRows) {
    if (!validDay(raw.day) || raw.day < options.baselineStart || raw.day > options.end || !(num(raw.meters) > 0)) continue
    const id = loom(raw.machine)
    if (!id) { warnings.unmappedProduction++; continue }
    production.push({ ...raw, loom: id })
  }
  for (const raw of qualityRows) {
    if (!(num(raw.meters) > 0) || !/^(PRIMEIRA|SEGUNDA)/i.test(raw.quality)) continue
    if (!validDay(raw.day)) { warnings.undatedQualityMeters += Number(raw.meters); continue }
    if (raw.day < options.baselineStart || raw.day > options.end) continue
    const id = loom(raw.machine)
    if (!id) { warnings.unmappedQuality += Number(raw.meters); continue }
    quality.push({ ...raw, loom: id })
  }
  const recentProduction = production.filter(r => r.day >= options.start)
  const recentQuality = quality.filter(r => r.day >= options.start)
  const ids = new Set([...recentProduction, ...recentQuality].map(r => r.loom))
  const rows = [...ids].map(id => {
    const p = production.filter(r => r.loom === id), q = quality.filter(r => r.loom === id)
    const currentP = p.filter(r => r.day >= options.start), currentQ = q.filter(r => r.day >= options.start)
    const current = summarize(currentP, currentQ), baseline = summarize(p.filter(r => r.day < options.start), q.filter(r => r.day < options.start))
    const sufficientEfficiency = current.efficiencyDays >= options.minDays && current.efficiencyMeters >= options.minMeters
    // Piece end dates can concentrate a whole partida on one day; volume is
    // the quality sample gate, not a count of distinct batch end dates.
    const sufficientQuality = current.reviewed >= options.minMeters
    const previousEfficiency = baseline.efficiencyDays >= options.minDays && baseline.efficiencyMeters >= options.minMeters
    const previousQuality = baseline.reviewed >= options.minMeters
    const efficiencyDelta = previousEfficiency ? delta(current.efficiency, baseline.efficiency) : null
    const qualityDelta = previousQuality ? delta(current.weavingSecondPercent, baseline.weavingSecondPercent) : null
    const peer = comparable(currentP, recentProduction, options.minMeters)
    const daily = Array.from({ length: 35 }, (_, i) => {
      const day = shiftDay(options.baselineStart, i)
      return { day, ...summarize(p.filter(r => r.day === day), q.filter(r => r.day === day)) }
    })
    const lowDays = daily.filter(d => d.day >= options.start && d.efficiency !== null && d.efficiency < options.efficiencyTarget).length
    const reasons = []
    let score = 0
    const add = (points, text) => { score += points; reasons.push(text) }
    if (sufficientEfficiency && current.efficiency < options.efficiencyTarget) add(25, `Eficiencia bajo el umbral (${lowDays} de ${current.efficiencyDays} días medidos).`)
    if (sufficientEfficiency && efficiencyDelta <= -5) add(15, 'La eficiencia cayó al menos 5 puntos frente a los 28 días anteriores.')
    if (sufficientEfficiency && peer.coverage >= 50 && delta(peer.efficiency, peer.reference) <= -5) add(15, 'Al menos 5 puntos por debajo de otros telares con igual artículo, trama y base de urdimbre.')
    if (sufficientQuality && current.weavingSecondPercent > options.secondLimit) add(30, 'Segunda atribuida a tejeduría por encima del umbral.')
    if (sufficientQuality && qualityDelta >= 2) add(15, 'La segunda de tejeduría aumentó al menos 2 puntos frente al período anterior.')
    if (score && sufficientEfficiency && lowDays >= options.minDays) add(10, `Eficiencia baja repetida en ${lowDays} días del período reciente.`)
    const priority = score >= 55 ? 'Alta' : score >= 25 ? 'Media' : score > 0 ? 'Seguimiento' : sufficientEfficiency && sufficientQuality ? 'Sin alerta' : 'Datos insuficientes'
    const defects = new Map()
    for (const row of currentQ.filter(r => /^SEGUNDA/i.test(r.quality))) {
      const key = JSON.stringify([row.code, sector(row)])
      if (!defects.has(key)) defects.set(key, { code: String(row.code || ''), description: row.description || 'Sin descripción', sector: sector(row), meters: 0 })
      defects.get(key).meters += Number(row.meters)
    }
    return { id, label: `Telar ${id}`, machines: [...new Set(currentP.map(r => r.machine))], priority, score,
      current, baseline, efficiencyDelta, qualityDelta, peer, sufficientEfficiency, sufficientQuality, reasons, lowDays,
      impactMeters: current.weavingSecondMeters,
      partidas: [...new Set(currentP.flatMap(r => r.partidas || []).filter(Boolean))],
      defects: [...defects.values()].sort((a, b) => b.meters - a.meters).slice(0, 5), daily,
    }
  }).sort((a, b) => b.score - a.score || b.impactMeters - a.impactMeters || Number(a.id) - Number(b.id))
  return { options, warnings, rows, generatedAt: new Date().toISOString(), counts: {
    total: rows.length, high: rows.filter(r => r.priority === 'Alta').length,
    review: rows.filter(r => r.score > 0).length, insufficient: rows.filter(r => !r.sufficientEfficiency || !r.sufficientQuality).length,
  } }
}
