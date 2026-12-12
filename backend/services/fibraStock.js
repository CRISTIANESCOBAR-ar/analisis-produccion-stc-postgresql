import { parseHviNumber as parseCsvNumber } from './hviImportValidation.js'
const number=v=>typeof v==='number'?(Number.isFinite(v)?v:null):parseCsvNumber(v)
import { weightedProfile, stockIdentity as identity } from './fibraComparison.js'
import { buildFiberSequence } from './fibraSequence.js'
const text = v => String(v ?? '').trim()
const code = v => text(v).replace(/^0+(?=\d)/, '')
const lotOrder = new Intl.Collator('es-AR', { numeric: true, sensitivity: 'base' })
export function buildStockProjection(stock, recipe) {
  const rows = new Map()
  for (const s of stock.filter(r => text(r.DESTINO) === 'D')) {
    const key = identity(s)
    if (!rows.has(key)) rows.set(key, { key, producer: text(s.PRODUTOR), lot: text(s.LOTE), pile: text(s.PILHA), grade: [s.TP, s.CLASSIF].map(text).filter(Boolean).join(' '), color: text(s.COR), classification: text(s['TP MIC']), size: text(s.TAM), stock: 0, reserved: 0, available: 0, requirement: 0, ids: [] })
    const row = rows.get(key)
    row.stock += number(s['QTDE ESTOQUE']) ?? 0; row.reserved += number(s['QTDE RESERV']) ?? 0; row.available += number(s['SALDO DISPONIVEL']) ?? 0
    row.ids.push(code(s.ID))
  }
  const issues = []
  for (const component of recipe) {
    const exact = [...rows.values()].filter(r => r.ids?.includes(code(component.ID)))
    // Never silently join different lots or producers by a shared numeric ID.
    const candidates = exact.length ? exact : [...rows.values()].filter(r => r.ids)
    const matches = candidates.filter(r => r.lot === text(component.LOTE) && r.producer.toUpperCase() === text(component.NOME_PRODUTOR).toUpperCase()
      && (!text(component.TP) || r.grade === [component.TP,component.CLASSIFIC].map(text).filter(Boolean).join(' '))
      && (!text(component.COR) || r.color === text(component.COR))
      && (!text(component['TP MIC']) || r.classification === text(component['TP MIC'])))
    if (matches.length === 1) matches[0].requirement += number(component.QTDE) ?? 0
    else {
      const key = `missing-${component.FILIAL}-${component.MISTURA}-${component.ID}`
      rows.set(key, { key, producer: text(component.NOME_PRODUTOR), lot: text(component.LOTE), pile: '', grade: [component.TP, component.CLASSIFIC].map(text).filter(Boolean).join(' '), color: text(component.COR), classification: text(component['TP MIC']), size: '', stock: null, reserved: null, available: null, requirement: number(component.QTDE), unmatched: true })
      issues.push(`Sin stock identificado de forma única: ${text(component.NOME_PRODUTOR)} · lote ${text(component.LOTE)}`)
    }
  }
  const sumWeights = source => {
    const weights = source.map(r => number(r.PESO))
    return weights.length && weights.every(w => w !== null && Number.isFinite(w) && w >= 0) ? weights.reduce((sum,w) => sum+w,0) : null
  }
  const composition = recipe.map(r => ({ id: text(r.ID), producer: text(r.NOME_PRODUTOR), lot: text(r.LOTE),
    grade: [r.TP,r.CLASSIFIC].map(text).filter(Boolean).join(' '), bales: number(r.QTDE), kg: number(r.PESO),
    values: Object.fromEntries(['STR','UHML','ELG','SF','UI'].map(key => [key,number(r[key])])) }))
  const recipeKg = sumWeights(recipe)
  const hvi = Object.fromEntries(['STR','UHML','ELG','SF','UI'].map(key => {
    let coveredKg = 0, weighted = 0
    for (const c of composition) if (c.kg > 0 && c.values[key] !== null && Number.isFinite(c.values[key])) {
      coveredKg += c.kg; weighted += c.kg*c.values[key]
    }
    return [key,{ value:coveredKg ? weighted/coveredKg : null, coverage:recipeKg > 0 ? coveredKg/recipeKg : 0 }]
  }))
  for (const row of rows.values()) {
    const sources = stock.filter(r => text(r.DESTINO) === 'D' && identity(r) === row.key)
    row.stockKg = sources.length ? sumWeights(sources) : null
  }
  return { rows: [...rows.values()].sort((a,b) => lotOrder.compare(a.lot,b.lot) || a.producer.localeCompare(b.producer)), issues,
    stockKg: sumWeights(stock.filter(r => text(r.DESTINO) === 'D')), recipeKg, composition, hvi }
}

export async function loadStockProjection(pool) {
  const stock = (await pool.query('SELECT * FROM tb_est_mp')).rows
  const metadata = (await pool.query("SELECT table_name,last_import_date,file_mtime FROM tb_import_metadata WHERE table_name IN ('tb_est_mp','tb_mistura_detalhe')")).rows
  const exists = (await pool.query("SELECT to_regclass('vw_mistura_actual') AS relation")).rows[0]?.relation
  if (!exists) return { rows: [], issues: [], pendingImport: true, metadata }
  const latest = (await pool.query('SELECT * FROM vw_mistura_actual ORDER BY "FILIAL"')).rows
  // Do not merge plant recipes into a fictitious single simultaneous consumption.
  const plants = []
  for (const current of latest) {
    const recipe = (await pool.query('SELECT * FROM tb_mistura_detalhe WHERE "FILIAL"=$1 AND "MISTURA"=$2', [current.FILIAL,current.MISTURA])).rows
    const related = (await pool.query(`SELECT DISTINCT "MISTURA" FROM tb_mistura_detalhe
      WHERE "FILIAL"=$1 AND "LOTE_FIACAO"::numeric=$2::numeric
      AND "MISTURA"::numeric<>$3::numeric`, [current.FILIAL,current.LOTE_FIACAO,current.MISTURA])).rows
    const otherMixtures = [...new Set(related.map(r => code(r.MISTURA)))].sort(lotOrder.compare)
    plants.push({ filial: current.FILIAL, mixture: code(current.MISTURA), yarnLot: code(current.LOTE_FIACAO), otherMixtures, ...buildStockProjection(stock,recipe) })
  }
  let standards = null
  try {
    const version = (await pool.query('SELECT version_nombre FROM tb_config_hilos ORDER BY created_at DESC LIMIT 1')).rows[0]?.version_nombre || 'Estándar 2026'
    const rules = (await pool.query('SELECT * FROM tb_config_tolerancias WHERE version_nombre=$1 ORDER BY id ASC',[version])).rows
    standards = {version,rules:rules.filter((r,i) => rules.findIndex(other => other.parametro === r.parametro) === i)}
  } catch { /* Stock remains readable if optimizer configuration is unavailable. */ }
  for(const plant of plants) {
    const source=(await pool.query(`SELECT * FROM tb_mistura_detalhe WHERE "FILIAL"=$1
      AND "MISTURA"::numeric IN (SELECT DISTINCT "MISTURA"::numeric FROM tb_mistura_detalhe
      WHERE "FILIAL"=$1 AND "MISTURA"::numeric<$2::numeric ORDER BY 1 DESC LIMIT 6)`,[plant.filial,plant.mixture])).rows
    const groups=new Map()
    for(const row of source){const label=code(row.MISTURA);if(!groups.has(label))groups.set(label,[]);groups.get(label).push({kg:number(row.PESO),values:Object.fromEntries(['STR','UHML','ELG','SF','UI'].map(k=>[k,number(row[k])]))})}
    const historical=[...groups].sort((a,b)=>lotOrder.compare(a[0],b[0])).map(([label,components])=>({label,kind:'history',hvi:weightedProfile(components)}))
    plant.sequence=buildFiberSequence(stock,plant,standards)
    plant.comparison={historical,current:{label:plant.mixture,kind:'current',hvi:plant.hvi},
      remaining:plant.sequence.blocked?null:{label:'Remanente',kind:'remaining',hvi:plant.sequence.remnantHvi,kg:plant.sequence.remainingKg},
      projection:plant.sequence.projection||{points:[],notice:plant.sequence.reason}}
  }
  return { plants, metadata, standards, generatedAt: new Date().toISOString(), pendingImport: !latest.length }
}
