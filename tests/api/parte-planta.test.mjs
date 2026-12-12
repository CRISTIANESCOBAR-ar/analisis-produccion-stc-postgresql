import test from 'node:test'
import assert from 'node:assert/strict'
import { machineLabel,lotLabel } from '../../shared/plantaLabels.js'
import { assembleReport, summarizeProduction, ratio, validDate, durationMinutes, loadPartePlanta, sourceVersion } from '../../backend/services/partePlanta.mjs'
import { prepareAiEvidence } from '../../backend/services/partePlantaAI.mjs'

const day='2026-10-28'
test('everyday names preserve identity without padding or guessing unknown machinery',()=>{
  assert.equal(machineLabel('050409'),'OE 9')
  assert.equal(machineLabel('053001'),'Telar 1')
  assert.equal(machineLabel('035001'),'Telar 1')
  assert.equal(machineLabel('003 LP','oe'),'OE 3 (LP)')
  assert.equal(machineLabel('OR07','oe'),'OE 7')
  assert.equal(machineLabel('050201','cardas'),'Carda 1')
  assert.equal(lotLabel('0000000142'),'Lote 142')
  assert.equal(lotLabel('HD-142-26'),'Lote HD-142-26')
  assert.equal(machineLabel('125010'),'Mercerizadora')
})
test('dates and absent exposures cannot produce fabricated rates',()=>{
  assert.equal(validDate('2026-02-30'),false)
  assert.equal(validDate(day),true)
  assert.equal(ratio(null,10),null)
  assert.equal(ratio(5,0),null)
  assert.equal(durationMinutes('120,00'),120)
  assert.equal(durationMinutes('02:30'),150)
})
test('weaving rates use ratios of paired sums and thousands of picks',()=>{
  const rows=[{sector:'TECELAGEM',maquina:'035001',metros:100,pasadas_miles:100,pasadas_meta_miles:200,rot_urd:2,rot_trama:3},
    {sector:'TECELAGEM',maquina:'035001',metros:900,pasadas_miles:900,pasadas_meta_miles:1000,rot_urd:8,rot_trama:7}]
  const metrics=summarizeProduction(rows,'TECELAGEM')[0].metrics
  assert.equal(metrics[1].value,83.33333333)
  assert.equal(metrics[2].value,1)
  assert.equal(metrics[3].value,1)
})
test('warper rate uses thread length and excludes unpaired exposure',()=>{
  const rows=[{sector:'URDIDORA',maquina:'015001',metros:100,hilos:1000,roturas:1},{sector:'URDIDORA',maquina:'015001',metros:900,hilos:1000,roturas:9},{sector:'URDIDORA',maquina:'015001',metros:1000,hilos:null,roturas:999}]
  assert.equal(summarizeProduction(rows,'urdidora')[0].metrics[1].value,10)
})
test('missing records remain pending and errors stay visible; provider is never called',async()=>{
  const report=await loadPartePlanta({query:async(sql)=>{if(sql.includes('tb_paradas'))throw new Error('source unavailable');return {rows:[]}}},day)
  assert.equal(report.sectors.find(s=>s.id==='paradas').state,'error')
  assert.equal(report.sectors.find(s=>s.id==='cardas').state,'sin_datos')
  assert.match(report.narrative,/No se interpreta la ausencia como producción cero/)
  assert.equal(prepareAiEvidence(report).enabled,false)
})
test('OE last observed day and production survive, and canonical order keeps hash stable',()=>{
  const sources={oe:{rows:[{fecha:'2026-10-27',maquina:'050409',lado:'A',lote:'142',cortes_nat:50,prod_kg:100}]},produccion:{rows:[{sector:'TECELAGEM',maquina:'035001',turno:'B',metros:1},{sector:'TECELAGEM',maquina:'035001',turno:'A',metros:2}]}}
  const report=assembleReport(day,sources)
  const oe=report.sectors.find(s=>s.id==='oe').rows[0]
  assert.match(oe.label,/OE 9/)
  assert.equal(oe.latestDate,'2026-10-27')
  assert.equal(oe.metrics[1].value,100)
  assert.match(oe.detail,/Falta producción informada/)
  sources.produccion.rows.reverse()
  assert.equal(assembleReport(day,sources).hash,report.hash)
})

test('AI preview anonymizes inspectors and keeps it disabled',()=>{
 const report=assembleReport(day,{calidad:{rows:[{revisor:'Nombre privado',metros:100,puntos:4,area:150,piezas:1,incompletas:0}]}})
 const preview=prepareAiEvidence(report)
 assert.equal(preview.enabled,false)
 assert.doesNotMatch(JSON.stringify(preview),/Nombre privado/)
 assert.match(JSON.stringify(preview),/anonimizado/)
})

test('Blendomat values stay in structured evidence rather than repeated in prose',()=>{
 const source={fibra:{rows:[{TIPO_MOV:'MIST',MISTURA:'000256',SEQ:'007',LOTE_FIAC:'0000000142',DT_ENTRADA_PROD:'27/10/2026',HR_ENTRADA_PROD:'14:48',TURNO_ENT_PROD:'B',LADO:'A',PESO:'100',QTDE:'1',SCI:'103,38'}]}}
 const report=assembleReport(day,source)
 const row=report.sectors.find(s=>s.id==='fibra').rows[0]
 assert.equal(row.blendomat.lot,'142')
 assert.equal(row.blendomat.mixture,'256')
 assert.equal(row.blendomat.sequence,'7')
 assert.doesNotMatch(report.narrative,/SCI 103/)
})

test('freshness token is stable across metadata order and changes when an import changes',()=>{
 const rows=[{source:'tb_produccion',version:'2026-10-29T10:00:00'},{source:'cardas_lab',version:'2026-10-29T11:00:00'}]
 assert.equal(sourceVersion(rows),sourceVersion([...rows].reverse()))
 assert.notEqual(sourceVersion(rows),sourceVersion([{...rows[0],version:'2026-10-29T12:00:00'},rows[1]]))
})
