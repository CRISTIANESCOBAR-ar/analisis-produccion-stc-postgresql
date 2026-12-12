import { cardasLabQuery, buildCardasOverview } from './cardasParte.mjs'
import { createHash } from 'node:crypto'
import { sqlParseDate as date, sqlParseNumberIntl as num } from './metricasAnalisisService.mjs'
import { buildFibraOverview } from './fibraOverview.js'
import { construirQueryEvolucionOE, analizarEvolucionOE } from './causaRaiz/evolucionOE.mjs'
import { buildProduccionIndigoResumenQuery } from './produccionIndigoResumen.mjs'
import { machineLabel, lotLabel, shortCode } from '../../shared/plantaLabels.js'

export const shiftDate = (day, delta) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + delta); return d.toISOString().slice(0, 10) }
export function validDate(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value }
export const finite = value => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
export const ratio = (a, b, scale = 1) => finite(a) !== null && finite(b) > 0 ? Number(a) / Number(b) * scale : null
const f = value => finite(value) === null ? 'sin dato' : Number(value).toLocaleString('es-AR', { maximumFractionDigits: 2 })
const metric = (label, value, unit = '') => ({ label, value: finite(value) === null ? null : Math.round(Number(value)*1e8)/1e8, unit })
const total = (rows, field) => { const values = rows.map(r => finite(r[field])).filter(x => x !== null); return values.length ? values.reduce((a, b) => a + b, 0) : null }
const weighted = (rows, field, weight) => { const valid = rows.filter(r => finite(r[field]) !== null && finite(r[weight]) > 0); return ratio(valid.reduce((s, r) => s + Number(r[field]) * Number(r[weight]), 0), valid.reduce((s, r) => s + Number(r[weight]), 0)) }
const prodDay = date('btrim("DT_BASE_PRODUCAO")')
const n = field => num(`btrim("${field}"::text)`)
const sourceDate = field => `CASE WHEN btrim(${field}::text) ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{2}($| )' THEN to_date(split_part(btrim(${field}::text), ' ', 1), 'DD/MM/YY') ELSE ${date(`btrim(${field}::text)`)} END`
const rowsQuery = (table, field, columns, extra = '') => `SELECT ${columns} FROM ${table} WHERE ${sourceDate(field)} = $1::date ${extra}`

// Small freshness token: no production consolidation or narrative generation.
export const sourceVersionQuery = `SELECT lower(table_name) AS source,last_import_date::text AS version FROM tb_import_metadata
  WHERE lower(table_name) IN ('tb_calidad_fibra','tb_produccion_carda','tb_produccion_oe','tb_produccion','tb_paradas','tb_testes','tb_calidad')
  UNION ALL SELECT 'uster_lab',MAX(updated_at)::text FROM tb_uster_par
  UNION ALL SELECT 'tensor_lab',MAX(updated_at)::text FROM tb_tensorapid_par
  UNION ALL SELECT 'cardas_lab',MAX(updated_at)::text FROM tb_uster_carda_par
  UNION ALL SELECT 'cardas_titulos',MAX(created_at)::text FROM tb_uster_carda_titulo_tbl
  UNION ALL SELECT 'standards',MAX(created_at)::text FROM tb_config_tolerancias`
export const sourceVersion = rows => createHash('sha256').update(JSON.stringify([...rows].sort((a,b)=>a.source.localeCompare(b.source)))).digest('hex')

export function buildQueries(day) {
  const window = { inicio: shiftDate(day, -6), fin: day }
  return {
    version: {sql:sourceVersionQuery,values:[]},
    fibra: { sql: `SELECT * FROM vw_calidad_fibra_efectiva WHERE btrim("TIPO_MOV") = 'MIST' AND ${date('btrim("DT_ENTRADA_PROD")')} <= $1::date`, values: [day] },
    cardas: { sql: rowsQuery('tb_produccion_carda', 'data', `maquina, t AS turno, titulo, ${n('rpm')} AS rpm, ${n('PROD INFORM')} AS kg, ${n('PROD KG/H')} AS kg_h`), values: [day] },
    cardasLab: cardasLabQuery(day),
    oe: construirQueryEvolucionOE(window),
    uster: { sql: `SELECT e.testnr, e.maquina, e.lote, e.titulo_nominal AS titulo, COUNT(t.id)::int AS observaciones, AVG(t.cvm_percent) AS cvm, AVG(t.neps_200_km) AS neps FROM vw_uster_ensayos e LEFT JOIN tb_uster_tbl t USING(testnr) WHERE e.fecha_ensayo::date = $1::date GROUP BY e.testnr, e.maquina, e.lote, e.titulo_nominal`, values: [day] },
    tensor: { sql: `SELECT e.testnr, e.maquina, e.lote, e.titulo_nominal AS titulo, COUNT(t.id)::int AS observaciones, AVG(t.tenacidad) AS tenacidad, AVG(t.elongacion) AS elongacion FROM vw_tensorapid_ensayos e LEFT JOIN tb_tensorapid_tbl t USING(testnr) WHERE e.fecha_ensayo::date = $1::date GROUP BY e.testnr, e.maquina, e.lote, e.titulo_nominal`, values: [day] },
    produccion: { sql: `SELECT btrim("SELETOR") AS sector, btrim("MAQUINA") AS maquina, btrim("TURNO") AS turno, btrim("PARTIDA") AS partida, btrim("S") AS status,
      ${n('METRAGEM')} AS metros, ${n('RUPTURAS')} AS roturas, ${n('NUM_FIOS')} AS hilos, ${n('CAVALOS')} AS cavalhos,
      ${n('PONTOS_LIDOS')} AS pasadas_miles, ${n('PONTOS_100%')} AS pasadas_meta_miles, ${n('PARADA TEC TRAMA')} AS rot_trama, ${n('PARADA TEC URDUME')} AS rot_urd
      FROM tb_produccion WHERE btrim("FILIAL") = '05' AND ${prodDay} = $1::date`, values: [day] },
    estadosIndigo: { sql: buildProduccionIndigoResumenQuery(), values: [day, day] },
    paradas: { sql: rowsQuery('tb_paradas', 'data_base', `maquina, turno, motivo, desc_motivo, desc_causa, duracao`, `AND btrim(filial) = '05' AND btrim(processo) = 'TEARES'`), values: [day] },
    testes: { sql: rowsQuery('tb_testes', 'dt_prod', `maquina, artigo, partida, ${n('metragem')} AS metros, ${n('%_ENC_URD')} AS enc_urd`, `AND btrim(aprov) = 'A' AND btrim(maquina) IN ('125001','165001','125010')`), values: [day] },
    calidad: { sql: `WITH piezas AS (SELECT "REVISOR FINAL" AS revisor, "PEÇA", "ETIQUETA", "PARTIDA", "ARTIGO", "QUALIDADE", SUM(${n('METRAGEM')}) AS metros, AVG(${n('LARGURA')}) AS ancho, AVG(${n('PONTUACAO')}) AS puntos FROM tb_calidad WHERE btrim("EMP") = 'STC' AND ${date('btrim("DAT_PROD")')} = $1::date AND "QUALIDADE" NOT ILIKE '%RETALHO%' GROUP BY "REVISOR FINAL", "PEÇA", "ETIQUETA", "PARTIDA", "ARTIGO", "QUALIDADE") SELECT revisor, COUNT(*)::int AS piezas, SUM(metros) AS metros, SUM(puntos) FILTER(WHERE metros > 0 AND ancho > 0 AND puntos IS NOT NULL AND btrim("QUALIDADE") ILIKE 'PRIMEIRA%') AS puntos, SUM(metros * ancho / 100) FILTER(WHERE metros > 0 AND ancho > 0 AND puntos IS NOT NULL AND btrim("QUALIDADE") ILIKE 'PRIMEIRA%') AS area, COUNT(*) FILTER(WHERE puntos IS NULL OR ancho IS NULL OR ancho <= 0)::int AS incompletas FROM piezas GROUP BY revisor`, values: [day] },
    hviRules: { sql: `SELECT * FROM tb_config_tolerancias WHERE version_nombre = COALESCE((SELECT version_nombre FROM tb_config_hilos ORDER BY created_at DESC LIMIT 1), 'Estándar 2026') ORDER BY id`, values: [] },
    importaciones: { sql: 'SELECT lower(table_name) AS fuente, last_import_date FROM tb_import_metadata', values: [] }
  }
}

function group(rows, key) { const map = new Map(); for (const row of rows) { const k = key(row); if (!map.has(k)) map.set(k, []); map.get(k).push(row) } return [...map.entries()] }
export function durationMinutes(value) {
  const v = String(value ?? '').trim(), h = v.match(/^(\d+):([0-5]\d)(?::([0-5]\d))?$/)
  // Numeric durations are minutes, as in construirQueryCortesEnergia.
  if (h) return Number(h[1]) * 60 + Number(h[2]) + Number(h[3] || 0) / 60
  return /^\d+(?:[.,]\d+)?$/.test(v) ? Number(v.replace(',', '.')) : null
}
export function summarizeProduction(rows, sector) {
  return group(rows.filter(r => sector === 'urdidora' ? ['URDIDEIRA','URDIDORA'].includes(r.sector) : r.sector === sector), r => r.maquina).map(([id, rs]) => {
    const metrics = [metric('Producción', total(rs, 'metros'), 'm')]
    if (sector === 'urdidora') { const valid = rs.filter(r => finite(r.metros) > 0 && finite(r.hilos) > 0 && finite(r.roturas) !== null); metrics.push(metric('Roturas / millón de metros de hilo', ratio(total(valid, 'roturas'), valid.reduce((s,r) => s + r.metros * r.hilos, 0), 1e6))); }
    if (sector === 'INDIGO') { const valid = rs.filter(r => finite(r.metros) > 0 && finite(r.roturas) !== null); metrics.push(metric('Roturas / 1.000 m', ratio(total(valid,'roturas'), total(valid,'metros'), 1000)), metric('Cavalhos', total(rs,'cavalhos'))); }
    if (sector === 'TECELAGEM') {
      const eff = rs.filter(r => finite(r.pasadas_miles) !== null && finite(r.pasadas_meta_miles) > 0)
      metrics.push(metric('Eficiencia', ratio(total(eff,'pasadas_miles'),total(eff,'pasadas_meta_miles'),100), '%'))
      for (const [field,label] of [['rot_urd','Roturas urdimbre / 100.000 pasadas'],['rot_trama','Roturas trama / 100.000 pasadas']]) { const valid = rs.filter(r => finite(r[field]) !== null && finite(r.pasadas_miles) > 0); metrics.push(metric(label, ratio(total(valid,field),total(valid,'pasadas_miles'),100))) }
    }
    return { label: machineLabel(id, sector), metrics, shifts: [...new Set(rs.map(r=>r.turno).filter(Boolean))], records: rs.length }
  })
}

export function assembleReport(day, sources, now = new Date()) {
  const get = id => sources[id]?.rows || []
  const window = { inicio: shiftDate(day,-6), fin: day }
  const sectors = []
  function add(id, title, sourceIds, rows, note, tables) {
    rows.sort((a,b)=> Number(!!b.isSummary)-Number(!!a.isSummary) || (id === 'tejeduria' ? (b.metrics[2].value??-1)-(a.metrics[2].value??-1) || a.label.localeCompare(b.label) : id === 'oe' ? Number(b.relevant)-Number(a.relevant) || (b.metrics[0].value??-1)-(a.metrics[0].value??-1) || a.label.localeCompare(b.label) : a.label.localeCompare(b.label)))
    for (const row of rows) if (row.shifts) row.shifts.sort()
    const errors = sourceIds.filter(key => sources[key]?.error)
    const imports = get('importaciones').filter(r => tables.includes(r.fuente)).sort((a,b)=>a.fuente.localeCompare(b.fuente))
    sectors.push({ id, title, state: errors.length ? 'error' : rows.length ? 'por_revisar' : 'sin_datos', records: rows.length, rows, note, imports, errors: errors.map(key => `No se pudo consultar ${key}.`) })
  }
  const overview = buildFibraOverview(get('fibra'), new Date(`${day}T23:59:59-03:00`).getTime())
  const loads = overview.items.filter(i => i.status === 'Ingreso registrado')
  const latest = group(loads, r=>r.side).map(([,items])=>items.sort((a,b)=>b.timestamp-a.timestamp)[0])
  add('fibra','Fibra ingresada al Blendomat',['fibra'],latest.map(i=>({ blendomat: {entryDate:i.entryDate,entryHour:i.entryHour,lot:i.yarnLots.map(shortCode).join(', '),mixture:JSON.parse(i.key)[1],sequence:JSON.parse(i.key)[2],side:i.side}, label: `${i.yarnLots.map(lotLabel).join(', ') || 'Lote sin informar'} · lado ${i.side} · carga ${i.label}`, metrics: ['SCI','MIC','UHML','UI','SF','STR'].map(k=>metric(k,i.values[k]?.value)), detail: `Entrada registrada: ${i.entryDate} ${i.entryHour}. ${i.issues.join('. ')}`, coverage: Object.fromEntries(Object.entries(i.values).map(([k,v])=>[k,v.coverage])) })), 'Última carga con ingreso registrado por lado hasta el cierre del día. No confirma consumo actual ni vincula automáticamente con el tejido del día. HVI ponderado por kilos; revisar cobertura por indicador.','tb_calidad_fibra'.split(','))
  add('cardas','Cardas',['cardas','cardasLab'],group(get('cardas'),r=>`${r.maquina}|${r.titulo}`).map(([,rs])=>({label:`${machineLabel(rs[0].maquina,'cardas')} · título ${rs[0].titulo || 'sin informar'}`,metrics:[metric('Producción',total(rs,'kg'),'kg'),metric('Entrega mínima',Math.min(...rs.map(r=>finite(r.kg_h)).filter(v=>v!==null&&v>0)),'kg/h'),metric('Entrega máxima',Math.max(...rs.map(r=>finite(r.kg_h)).filter(v=>v!==null&&v>0)),'kg/h')],shifts:[...new Set(rs.map(r=>r.turno))]})), 'Resumen productivo: PROD KG/H. En la matriz, entrega de observaciones .PAR sin decimales; conserva los ensayos por equipo y número completo, fecha productiva y turno; comparar misma familia y título.',['tb_produccion_carda','tb_uster_carda_par'])
  const oe = analizarEvolucionOE(get('oe'),window)
  add('oe','Open End',['oe'],oe.map(r=>({label:`${machineLabel(r.maquina,'oe')} · lado ${r.lado || 'sin informar'} · ${r.lote ? r.lote.split(',').map(lotLabel).join(', ') : 'Lote sin informar'}`,metrics:[metric('Cortes naturales / kg',r.cortesKg),metric('Producción del último día informado',r.produccionKg,'kg')],detail:`Último dato: ${r.fecha}. ${r.lectura}`,latestDate:r.fecha,relevant:r.relevante})), `Evolución del ${window.inicio} al ${day}. Se reutiliza el análisis de cortes naturales/kg existente; los días sin producción no son cero.`,['tb_produccion_oe'])
  for (const [id,title,fields] of [['uster','Uster',[['cvm','CVm','%'],['neps','Neps +200','/km']]],['tensor','Tensorápido',[['tenacidad','Tenacidad','cN/tex'],['elongacion','Elongación','%']]]]) {
    add(id,title,[id],get(id).map(r=>({label:`${machineLabel(r.maquina,'oe')} · ${lotLabel(r.lote)} · título ${r.titulo || 'sin informar'} · ensayo ${r.testnr}`,metrics:fields.map(([key,label,unit])=>metric(label,r[key],unit)),detail:`${r.observaciones} observaciones. Fecha de ensayo, no fecha de fabricación.`})), 'Promedios por ensayo; no se comparan títulos ni lotes distintos como si fueran equivalentes.',['tb_'+(id==='uster'?'uster':'tensorapid')+'_par'])
  }
  const production = get('produccion')
  const productionRows = sector => {
    const rows = summarizeProduction(production,sector)
    const summary = summarizeProduction(production.map(r=>({...r,maquina:'sector'})),sector)[0]
    return summary ? [{...summary,label:'Resumen del sector',isSummary:true},...rows] : rows
  }
  add('urdidora','Urdidora',['produccion'],productionRows('urdidora'),'Tasa = roturas × 1.000.000 / suma(metros × hilos), usando registros con exposición válida.',['tb_produccion'])
  const indigoRows = productionRows('INDIGO')
  const states = get('estadosIndigo').map(r=>metric(`Partidas ${r.S || 'sin estado'}`,r.count))
  if (states.length) indigoRows.push({label:'Partidas iniciadas en el día por estado',metrics:states})
  add('indigo','Índigo',['produccion','estadosIndigo'],indigoRows,'Cavalhos: roturas que se enrollan en cilindros o foulard. Estados N: normal; P: parada; Q: desvío químico de laboratorio. Conteo por inicio único de partida, excluyendo estados o inicios ambiguos.',['tb_produccion'])
  add('tejeduria','Tejeduría',['produccion'],productionRows('TECELAGEM'), 'Eficiencia = pasadas leídas / teóricas. Roturas por 100.000 pasadas; PONTOS_LIDOS está expresado en miles, como en la vista individual.',['tb_produccion'])
  const stops = group(get('paradas'),r=>`${r.maquina}|${r.desc_motivo}|${r.desc_causa}`).map(([,rs])=>({label:`${machineLabel(rs[0].maquina)} · ${rs[0].desc_motivo || 'Sin motivo'} · ${rs[0].desc_causa || 'Sin causa'}`,metrics:[metric('Paradas registradas',rs.length),metric('Duración acumulada del telar',total(rs.map(r=>({minutes:durationMinutes(r.duracao)})),'minutes'),'min')],detail:rs.some(r=>durationMinutes(r.duracao)===null)?'Hay duraciones no interpretables; el total de minutos es parcial.':''}))
  for (const [label, filter] of [['Energía',r=>String(r.motivo).trim()==='401'],['Falta de urdimbre',r=>/FALTA.*URD/i.test(r.desc_motivo || '')]]) {
    const rs=get('paradas').filter(filter)
    if(rs.length) stops.unshift({label:`${label} · conjunto de telares`,isSummary:true,metrics:[metric('Registros de parada por telar',rs.length),metric('Duración acumulada',total(rs.map(r=>({minutes:durationMinutes(r.duracao)})),'minutes'),'minutos-telar')],detail:'Las paradas simultáneas de distintos telares acumulan minutos-telar; no son duración de un único corte de planta.'})
  }
  add('paradas','Paradas de tejeduría',['paradas'],stops,'Motivos y causas registrados en tb_PARADAS: energía (código 401) y falta de urdimbre por descripción registrada. No se atribuyen causas a partir de caídas de eficiencia.',['tb_paradas'])
  const finishing = summarizeProduction(production.filter(r=>['125001','165001','125010'].includes(r.maquina)),'ACABAMENTO')
  for (const [id,rs] of group(get('testes'),r=>`${r.maquina}|${r.artigo}`)) finishing.push({label:`${machineLabel(rs[0].maquina)} · artículo ${rs[0].artigo || 'sin informar'} · ensayos aprobados`,metrics:[metric('ENC URD',weighted(rs,'enc_urd','metros'),'%')],detail:`${rs.length} ensayos; ponderación por metros con valor válido.`})
  add('acabamento','Acabamento',['produccion','testes'],finishing,'Mercerizadora: código vigente 125010. El código 125001 corresponde a otro proceso de la misma máquina y está en desuso: verificar su aparición, sin fusionar sus registros con 125010. Integrada: 165001. ENC URD cercano a cero requiere revisar pérdida de rendimiento por encogimiento aplicado. Sin meta por artículo ni base de cálculo validada no se estima pérdida en metros o dinero.',['tb_produccion','tb_testes'])
  add('calidad','Revisión y calidad',['calidad'],get('calidad').map(r=>({label:`Revisor ${r.revisor || 'sin identificar'}`,metrics:[metric('Metros revisados',r.metros,'m'),metric('Puntos / 100 m² de primera',ratio(r.puntos,r.area,100))],detail:`${r.piezas} piezas. ${r.incompletas} con ancho o puntos incompletos; no se imputan ceros.`})), 'Puntos normalizados por área de primera calidad, siguiendo el alcance de la vista de revisores. Un mayor valor no demuestra peor desempeño del revisor: depende del material asignado.',['tb_calidad'])
  const hviStandards = {version:get('hviRules')[0]?.version_nombre || null,rules:get('hviRules').filter((r,index,all)=>all.findIndex(other=>other.parametro===r.parametro)===index)}
  const cardas = buildCardasOverview(day,get('cardas'),get('cardasLab'),{productionError:!!sources.cardas?.error,labError:!!sources.cardasLab?.error})
  const cardasSector=sectors.find(s=>s.id==='cardas')
  if(cardasSector.state==='sin_datos'&&cardas.trialCount){cardasSector.rows=[{label:'Laboratorio de preparación',metrics:[metric('Ensayos registrados',cardas.trialCount)]}];cardasSector.records=1;cardasSector.state='por_revisar'}
  const fingerprint = { day, sectors, hviStandards, cardas }
  const hash = createHash('sha256').update(JSON.stringify(fingerprint)).digest('hex')
  return { date: day, generatedAt: now.toISOString(), hash, sectors, hviStandards, cardas, version:sources.version?.error?null:sourceVersion(get('version')), source: 'local', reviewed: false,
    limitations: ['La presencia de registros no certifica que todos los turnos estén cargados. Revisión humana pendiente.', 'Lectura operativa por fecha. No hay trazabilidad demostrada entre el HVI, los ensayos y la tela producida ese mismo día.', 'No se suman metros de distintas etapas como producción total de planta.'],
    narrative: localNarrative(day,sectors) }
}

export function localNarrative(day,sectors) {
  const pending = sectors.filter(s=>s.state==='sin_datos'||s.state==='error')
  const lines = [`PARTE DE PLANTA · ${day}`, 'Borrador para revisión. Lectura local basada en datos registrados.', pending.length ? `Información pendiente: ${pending.map(s=>s.title).join(', ')}. No se interpreta la ausencia como producción cero.` : 'Hay registros en todos los bloques; falta confirmar la carga completa de turnos.']
  for (const sector of sectors) {
    if (!sector.rows.length || ['fibra','cardas'].includes(sector.id)) continue
    const selected = sector.id==='oe' ? sector.rows.filter(r=>r.relevant).slice(0,5) : sector.rows.slice(0,sector.id==='tejeduria'?5:3)
    const rows = selected.length ? selected : sector.rows.slice(0,3)
    lines.push(`${sector.title}: ${rows.map(r=>`${r.label}: ${r.metrics.map(m=>`${m.label} ${f(m.value)}${m.unit?' '+m.unit:''}`).join('; ')}${r.detail?' ('+r.detail+')':''}`).join('. ')}.${sector.rows.length>rows.length?` Se muestran ${rows.length} de ${sector.rows.length} registros agrupados; detalle completo en la evidencia.`:''}`)
  }
  lines.push('Seguimiento: confirmar cargas pendientes, revisar cortes naturales/kg de las OE y contrastar los desvíos con lotes y fechas antes de atribuir causas. En Acabamento, revisar ENC URD por artículo. Los resultados de revisión deben interpretarse según el material asignado.')
  return lines.join('\n\n')
}

export async function loadPartePlanta(pool, day) {
  if (!validDate(day)) throw new Error('Fecha inválida')
  const entries = Object.entries(buildQueries(day))
  const results = await Promise.allSettled(entries.map(([,q])=>pool.query(q.sql,q.values)))
  const sources = Object.fromEntries(entries.map(([id],i)=>[id,results[i].status==='fulfilled'?{rows:results[i].value.rows}:{rows:[],error:true}]))
  // Failures remain visible per source; do not replace them with zero-valued facts.
  return assembleReport(day,sources)
}
