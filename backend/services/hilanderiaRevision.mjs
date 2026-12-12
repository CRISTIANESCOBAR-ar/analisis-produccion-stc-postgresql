import { sqlParseDate as date, sqlParseNumberIntl as number } from './metricasAnalisisService.mjs'
import { plantDay, shiftDay } from './telaresRevision.mjs'
import { validDay } from './partidasTelar.mjs'
import { cardasLabQuery, productiveShift } from './cardasParte.mjs'
import { buildFibraOverview } from './fibraOverview.js'
import { machineLabel } from '../../shared/plantaLabels.js'

export const CRITERIA = Object.freeze({
  efficiency: { label: 'Eficiencia OE', unit: '%', min: 85, direction: -1 },
  production: { label: 'Producción por día informado', unit: 'kg/día', direction: -1 },
  cuts: { label: 'Cortes naturales / kg', unit: 'cortes/kg', max: 0.39, direction: 1, alertFrom: true },
  cvm: { label: 'CVm', unit: '%', max: 12, direction: 1 },
  neps: { label: 'Neps +200', unit: '/km', direction: 1 },
  tenacity: { label: 'Tenacidad', unit: 'cN/tex', min: 12, direction: -1 },
  elongation: { label: 'Elongación', unit: '%', min: 4, direction: -1 },
  sliverCvm: { label: 'CVm de cinta', unit: '%', direction: 1 },
  cvm1: { label: 'CVm 1 m', unit: '%', direction: 1 },
  cvm3: { label: 'CVm 3 m', unit: '%', direction: 1 },
  cvm10: { label: 'CVm 10 m', unit: '%', direction: 1 },
  titleDeviation: { label: 'Desvío absoluto de título', unit: '%', max: 5, direction: 1 },
})
const numeric = v => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v)
const trim = v => String(v ?? '').trim()
const sum = (rs, k) => rs.reduce((s, r) => s + (numeric(r[k]) ?? 0), 0)
export function hilanderiaOptions(input = {}) {
  const end = input.end ?? shiftDay(plantDay(), -1)
  if (!validDay(end) || end > plantDay()) throw new Error('Selecciona una fecha válida hasta hoy.')
  const o = { end, start: shiftDay(end, -6), baselineStart: shiftDay(end, -34), baselineEnd: shiftDay(end, -7) }
  for (const [key, fallback, min, max] of [['changePercent', 15, 1, 200], ['spikePercent', 30, 1, 500], ['minDays', 3, 2, 7]]) {
    o[key] = Number(input[key] ?? fallback)
    if (!Number.isFinite(o[key]) || o[key] < min || o[key] > max || key === 'minDays' && !Number.isInteger(o[key])) throw new Error('Revisa los criterios de cambio, pico y días mínimos.')
  }
  let overrides = input.limits ?? {}
  if (typeof overrides === 'string') { try { overrides = JSON.parse(overrides) } catch { throw new Error('Límites inválidos.') } }
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) throw new Error('Límites inválidos.')
  o.limits = {}
  for (const [key, bounds] of Object.entries(overrides)) {
    if (!Object.hasOwn(CRITERIA, key) || !bounds || typeof bounds !== 'object' || Array.isArray(bounds)) throw new Error('Indicador o límites inválidos.')
    o.limits[key] = {}
    for (const [bound, value] of Object.entries(bounds)) {
      if (!['min', 'max'].includes(bound) || value !== null && (numeric(value) === null || Number(value) < 0 || Number(value) > 1e7)) throw new Error('Límites fuera de rango.')
      o.limits[key][bound] = value === null ? null : Number(value)
    }
    const rule = { ...CRITERIA[key], ...o.limits[key] }
    if (rule.min != null && rule.max != null && rule.min > rule.max) throw new Error('El mínimo no puede superar el máximo.')
  }
  return o
}

export function hilanderiaQueries(o) {
  const values = [o.baselineStart, o.end]
  const n = col => number(`btrim("${col}"::text)`)
  const sourceDate = expr => `CASE WHEN btrim(${expr}) ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{2}($| )' THEN to_date(split_part(btrim(${expr}),' ',1),'DD/MM/YY') ELSE ${date(`btrim(${expr})`)} END`
  const cardas = cardasLabQuery(o.end)
  return {
    hvi: { text: `SELECT * FROM vw_calidad_fibra_efectiva WHERE btrim("TIPO_MOV")='MIST' AND ${date('btrim("DT_ENTRADA_PROD")')} BETWEEN $1::date AND $2::date`, values },
    hviRules: { text: 'SELECT * FROM tb_parametros_hvi WHERE activo=true ORDER BY codigo', values: [] },
    uster: { text: `SELECT e.testnr,e.maquina,e.lote,e.titulo_nominal AS titulo,e.fecha_ensayo::date::text AS day,p.obs,
      AVG(t.cvm_percent) AS cvm,AVG(t.neps_200_km) AS neps,COUNT(t.id)::int AS samples
      FROM vw_uster_ensayos e JOIN tb_uster_par p USING(testnr) LEFT JOIN tb_uster_tbl t USING(testnr)
      WHERE e.fecha_ensayo::date BETWEEN $1::date AND $2::date
      GROUP BY e.testnr,e.maquina,e.lote,e.titulo_nominal,e.fecha_ensayo::date,p.obs`, values },
    tensor: { text: `SELECT e.testnr,e.maquina,e.lote,e.titulo_nominal AS titulo,e.fecha_ensayo::date::text AS day,u.obs,
      AVG(t.tenacidad) AS tenacity,AVG(t.elongacion) AS elongation,COUNT(t.id)::int AS samples
      FROM vw_tensorapid_ensayos e JOIN tb_tensorapid_par p USING(testnr) LEFT JOIN tb_uster_par u ON u.testnr=p.uster_testnr
      LEFT JOIN tb_tensorapid_tbl t ON t.testnr=e.testnr WHERE e.fecha_ensayo::date BETWEEN $1::date AND $2::date
      GROUP BY e.testnr,e.maquina,e.lote,e.titulo_nominal,e.fecha_ensayo::date,u.obs`, values },
    cardas: { text: cardas.sql.replace('=$1::date', ' BETWEEN $1::date AND $2::date'), values },
    oe: { text: `WITH source AS (SELECT ${sourceDate('data_producao')} AS day,btrim(maquina) AS maquina,btrim(lado) AS lado,
        btrim("LOTE PRODUC") AS lote,btrim("TÍTULO") AS titulo,"DESC ITEM" AS obs,btrim(item) AS item,
        ${n('PROD INFORMADA')} AS kg,${n('CORT NAT')} AS cuts,${n('EFIC CALCULADA')} AS efficiency,${n('tempo')} AS hours
      FROM tb_produccion_oe WHERE btrim(filial)='05') SELECT *,day::text AS day FROM source WHERE day BETWEEN $1::date AND $2::date`, values },
  }
}

export function normalizeSources(sources, o) {
  const records = [], warnings = []
  const rows = key => sources[key]?.rows || []
  const add = (base, metric, value, weight = 1, extra = {}) => {
    value = numeric(value); weight = numeric(weight)
    if (value === null || value < 0 || !(weight > 0)) return
    records.push({ ...base, metric, value, weight, ...extra })
  }
  const context = r => ({ machine: trim(r.maquina), lot: trim(r.lote), title: trim(r.titulo), kind: /FLAM[EÉ]/i.test(r.obs || '') ? 'Flame' : /Nec|LISO|NORMAL/i.test(r.obs || '') ? 'Liso' : 'Sin clasificar' })
  for (const source of ['uster', 'tensor', 'oe']) for (const r of rows(source)) {
    const c = context(r), side = source === 'oe' ? trim(r.lado) : ''
    const base = { source, sector: source === 'oe' ? 'OPEN END' : source === 'uster' ? 'USTER' : 'TENSORAPID', day: r.day,
      context: JSON.stringify([c.machine, side, c.lot, c.title, c.kind, source === 'oe' ? trim(r.item) : '']),
      label: machineLabel(c.machine, 'oe', { lado: side }), ...c, side,
      comparable: !!(c.machine && c.lot && c.title && (source !== 'oe' || side)), evidence: source === 'oe' ? 'Registro productivo' : `Ensayo ${r.testnr}` }
    if (source === 'oe') {
      // Paired numerator/denominator only. Missing cuts never become zero cuts.
      if (numeric(r.kg) > 0 && numeric(r.cuts) !== null && Number(r.cuts) >= 0) add(base, 'cuts', Number(r.cuts) / Number(r.kg), r.kg)
      // Recorded efficiency is weighted by the recorded operating time; no inferred theoretical output.
      if (numeric(r.efficiency) !== null && Number(r.efficiency) <= 100) add(base, 'efficiency', r.efficiency, r.hours)
      add(base, 'production', r.kg, 1, { aggregation: 'dailySum' })
    } else for (const metric of source === 'uster' ? ['cvm', 'neps'] : ['tenacity', 'elongation']) add(base, metric, r[metric], r.samples)
  }
  for (const r of rows('cardas')) {
    const timing = productiveShift(r.epoch)
    if (!timing) continue
    const family = trim(r.machine_family), isManuar = /MANUAR|PASADOR|DRAW FRAME/i.test(family)
    const sector = isManuar ? 'MANUARES' : /CARDA|CARDING/i.test(family) ? 'CARDAS' : 'FAMILIA SIN IDENTIFICAR'
    const base = { source: 'cardas', sector, day: timing.day, machine: trim(r.maschnr), lot: trim(r.lote), title: trim(r.nomcount), kind: family,
      label: `${isManuar ? 'Manuar' : sector === 'CARDAS' ? 'Carda' : 'Equipo'} ${trim(r.maschnr)} · ${family}`,
      context: JSON.stringify([r.maschnr, family, trim(r.lote), trim(r.nomcount)]), comparable: !!(r.maschnr && family && trim(r.lote) && numeric(r.nomcount) > 0), evidence: `Ensayo ${r.source_prefix}_${r.testnr}` }
    for (const [metric, field] of [['sliverCvm', 'cvm'], ['cvm1', 'cvm1'], ['cvm3', 'cvm3'], ['cvm10', 'cvm10']]) add(base, metric, r[field], r.samples)
    if (Number(r.title_count) === 3 && numeric(r.nomcount) > 0 && numeric(r.title_avg) > 0) add(base, 'titleDeviation', Math.abs(Number(r.title_avg) / Number(r.nomcount) - 1) * 100)
  }
  const hviRules = new Map(rows('hviRules').map(r => [r.codigo === 'PLUS_B' ? '+b' : r.codigo, r]))
  const overview = buildFibraOverview(rows('hvi'), Date.parse(`${o.end}T23:59:59-03:00`))
  for (const load of overview.items.filter(i => i.status === 'Ingreso registrado')) {
    const lot = [...load.yarnLots].sort().join(', ')
    const base = { source: 'hvi', sector: 'HVI', day: new Date(load.timestamp - 3 * 3600000).toISOString().slice(0, 10), machine: '', lot, title: '', kind: 'Mezcla', label: `Mezcla ${load.label} · lado ${load.side}`,
      context: JSON.stringify([load.side, lot]), comparable: !!(load.side && lot), evidence: `Carga ${load.label}` }
    for (const [metric, m] of Object.entries(load.values)) {
      const r = hviRules.get(metric)
      const intervals = r ? [[numeric(r.optimo_min), numeric(r.optimo_max)], [numeric(r.aceptable_min), numeric(r.aceptable_max)]].filter(pair => pair.some(v => v !== null)) : []
      const lower = intervals.map(pair => pair[0]), upper = intervals.map(pair => pair[1])
      // Evaluate the entire optimal + acceptable envelope, never treat a categorical cotton grade as a continuous variable.
      const rule = { label: metric, unit: r?.unidad || '', min: lower.length && lower.every(v => v !== null) ? Math.min(...lower) : null, max: upper.length && upper.every(v => v !== null) ? Math.max(...upper) : null,
        direction: ['SF', '+b', 'TrCNT', 'TrAR'].includes(metric) ? 1 : ['SCI', 'STR', 'UHML', 'UI', 'MAT', 'ELG'].includes(metric) ? -1 : 0, origin: r ? 'Parámetros HVI configurados' : 'Sin límite configurado' }
      add(base, metric, m.value, load.kg * m.coverage, { rule, coverage: m.coverage, evidence: base.evidence, label: base.label })
    }
    warnings.push(...load.issues.map(issue => `${load.label}: ${issue}`))
  }
  return { records, warnings }
}

const average = rs => rs.length ? rs.reduce((s, r) => s + r.value * r.weight, 0) / rs.reduce((s, r) => s + r.weight, 0) : null
function daily(rows) {
  const days = new Map()
  for (const r of rows) { if (!days.has(r.day)) days.set(r.day, []); days.get(r.day).push(r) }
  return [...days].map(([day, rs]) => ({ day, value: rs[0].aggregation === 'dailySum' ? sum(rs, 'value') : average(rs), weight: rs[0].aggregation === 'dailySum' ? 1 : sum(rs, 'weight'), samples: rs.length })).sort((a, b) => a.day.localeCompare(b.day))
}

export function buildHilanderiaReport(sources, o) {
  const { records, warnings } = normalizeSources(sources, o), groups = new Map()
  for (const r of records) {
    if (!validDay(r.day) || r.day < o.baselineStart || r.day > o.end) continue
    const key = JSON.stringify([r.source, r.context, r.metric])
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(r)
  }
  const items = []
  for (const [id, rs] of groups) {
    const recent = rs.filter(r => r.day >= o.start), baseline = rs.filter(r => r.day < o.start)
    if (!recent.length) continue
    const first = [...recent].sort((a, b) => a.day.localeCompare(b.day)).at(-1), series = daily(recent), history = daily(baseline), latest = series.at(-1)
    const rule = first.rule || { ...CRITERIA[first.metric], ...o.limits[first.metric], origin: Object.hasOwn(o.limits, first.metric) ? 'Criterio ajustado para esta consulta' : first.metric === 'cuts' ? 'Referencia existente de cortes OE' : 'Criterio propuesto ajustable' }
    // CVm of Flame/unknown yarn cannot be judged against the plain-yarn limit.
    if (first.metric === 'cvm' && first.kind !== 'Liso') { rule.min = null; rule.max = null; rule.origin = 'CVm absoluto solo para Liso identificado' }
    const current = average(series), reference = average(history), signals = []
    const outside = v => rule.min != null && v < rule.min || rule.max != null && (rule.alertFrom ? Math.round(v * 100) / 100 >= rule.max : v > rule.max)
    const outDays = series.filter(r => outside(r.value)), outSamples = recent.filter(r => outside(r.value))
    if (outSamples.length) {
      const distance = r => Math.max(rule.min != null ? rule.min - r.value : 0, rule.max != null ? r.value - rule.max : 0)
      const worst = [...outSamples].sort((a, b) => distance(b) - distance(a))[0]
      signals.push({ type: 'Fuera de parámetro', points: 30, text: `${outSamples.length} registro(s) fuera de rango en ${new Set(outSamples.map(r => r.day)).size} día(s). Revisar ${worst.evidence} del ${worst.day}: ${worst.value.toLocaleString('es-AR', { maximumFractionDigits: 3 })} ${rule.unit}.${outside(latest.value) ? ' El último día sigue fuera de rango.' : ' El último día está dentro del rango.'}` })
    }
    const enough = first.comparable && series.length >= o.minDays && history.length >= o.minDays
    const adverse = (a, b) => reference > 0 ? (rule.direction === 0 ? Math.abs(a - b) : (a - b) * rule.direction) / reference * 100 : null
    const change = enough ? adverse(current, reference) : null
    if (change >= o.changePercent) signals.push({ type: 'Desvío frente al histórico', points: 20, text: `Cambio ${rule.direction === 0 ? 'de' : 'desfavorable de'} ${change.toFixed(1)}% frente a los 28 días anteriores.` })
    const peak = first.comparable && history.length >= o.minDays && adverse(latest.value, reference) >= o.spikePercent
    if (peak) signals.push({ type: 'Desvío puntual', points: 15, text: `Último día (${latest.day}) con desvío ≥ ${o.spikePercent}% frente a su referencia histórica.` })
    const tail = series.slice(-3)
    const trend = first.comparable && enough && rule.direction !== 0 && tail.length === 3 && tail.every((r, i) => !i || (r.value - tail[i - 1].value) * rule.direction > 0) && adverse(tail[2].value, tail[0].value) >= o.changePercent
    if (trend) signals.push({ type: 'Tendencia desfavorable', points: 20, text: `Tres días medidos sucesivos empeoran (${tail[0].day} a ${tail[2].day}); cambio ≥ ${o.changePercent}% de la referencia. Los días pueden no ser consecutivos.` })
    const issues = []
    if (!enough) issues.push('Evidencia insuficiente para comparación 7/28: se requieren contexto completo y días mínimos en ambos períodos.')
    else if (!(reference > 0)) issues.push('Referencia histórica igual a cero: no se calculan desvíos porcentuales, picos ni tendencia relativa.')
    if (latest.day !== o.end) issues.push(`Sin dato al corte; último registro ${latest.day}.`)
    if (recent.some(r => r.coverage != null && r.coverage < 0.999999)) issues.push('HVI con cobertura parcial por kilos; revisar componentes faltantes.')
    if (rule.min == null && rule.max == null) issues.push('Sin límite absoluto aplicable; seguimiento por evolución cuando hay historia suficiente.')
    const score = signals.reduce((s, r) => s + r.points, 0)
    items.push({ id, sector: first.sector, label: first.label, machine: first.machine, lot: first.lot, title: first.title, kind: first.kind, metric: first.metric, rule, current, reference,
      latest: latest.value, latestDay: latest.day, recentDays: series.length, baselineDays: history.length, samples: recent.length, outDays: outDays.length, series, history, signals, issues,
      evidence: [...new Set(recent.map(r => r.evidence))], score, priority: score >= 55 ? 'Alta' : score >= 25 ? 'Media' : score > 0 ? 'Seguimiento' : issues.length ? 'Datos insuficientes' : 'Sin alertas detectadas' })
  }
  items.sort((a, b) => b.score - a.score || a.sector.localeCompare(b.sector) || a.label.localeCompare(b.label) || a.metric.localeCompare(b.metric))
  const sectors = ['HVI', 'USTER', 'TENSORAPID', 'OPEN END', 'CARDAS', 'MANUARES'].map(sector => ({ sector, indicators: items.filter(i => i.sector === sector).length, alerts: items.filter(i => i.sector === sector && i.score > 0).length }))
  for (const [source, result] of Object.entries(sources)) if (result.error) warnings.push(`No se pudo consultar ${source}; sus indicadores no se consideran normales.`)
  if (!rowsPresent(sources.oe)) warnings.push('OPEN END sin registros disponibles para este período.')
  else {
    if (!records.some(r => r.source === 'oe' && r.metric === 'efficiency' && r.day >= o.start)) warnings.push('Eficiencia OE sin pares válidos de EFIC CALCULADA y TEMPO en el período reciente; no se interpreta como eficiencia normal.')
    if (!records.some(r => r.source === 'oe' && r.metric === 'cuts' && r.day >= o.start)) warnings.push('Cortes OE sin pares válidos de cortes naturales y kilos positivos en el período reciente.')
  }
  return { options: o, items, sectors, warnings: [...new Set(warnings)], generatedAt: new Date().toISOString() }
}
const rowsPresent = source => source?.rows?.length > 0
