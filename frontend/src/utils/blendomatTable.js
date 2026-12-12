const n = value => value === null || value === undefined || String(value).trim() === '' || !Number.isFinite(Number(value)) ? null : Number(value)
export const blendomatMetrics = ['SCI','MIC','UHML','UI','SF','STR']
export function blendomatCellState(row,metric,standards) {
  const value=n(row.metrics?.find(m=>m.label===metric)?.value)
  if (value===null || n(row.coverage?.[metric])===null || Number(row.coverage[metric])<0.999999) return 'unrated'
  const aliases={UHML:'LEN',UI:'UNF',SF:'SFI'}
  const rule=standards?.rules?.find(r=>r.parametro===(aliases[metric]||metric))
  if(!rule)return 'unrated'
  const min=n(rule.limite_min_absoluto),max=n(rule.limite_max_absoluto),targetMin=n(rule.valor_ideal_min),targetMax=n(rule.promedio_objetivo_max)
  if ((min!==null && value<min)||(max!==null && value>max)) return 'outside'
  const low=n(rule.rango_tol_min),high=n(rule.rango_tol_max)
  if(low!==null && high!==null && value>=low && value<=high)return 'warning'
  if((targetMin!==null && value<targetMin)||(targetMax!==null && value>targetMax))return 'outside'
  return 'unrated'
}
export function blendomatNumber(row,metric) {
  const value=n(row.metrics?.find(m=>m.label===metric)?.value)
  if(value===null)return '—'
  return value.toLocaleString('es-AR',{minimumFractionDigits:metric==='SF'?1:2,maximumFractionDigits:metric==='SF'?1:2})
}
export function blendomatEntry(row) {
  const raw=row.blendomat?.entryDate || ''
  const match=raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  const date=match?`${match[1]}/${match[2]}/${match[3].slice(-2)}`:raw||'—'
  return `${date} ${row.blendomat?.entryHour || ''}`.trim()
}
