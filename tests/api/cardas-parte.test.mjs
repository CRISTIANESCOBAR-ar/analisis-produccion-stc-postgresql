import test from 'node:test'
import assert from 'node:assert/strict'
import {productiveShift,buildCardasOverview,cardasLabQuery} from '../../backend/services/cardasParte.mjs'
import {cardaDelivery} from '../../shared/cardaDelivery.js'
const epoch=s=>Date.parse(s)/1000
const trial=(prefix,id,time,extra={})=>({source_prefix:prefix,testnr:id,epoch:epoch(time),maschnr:'002',machine_family:'TRUTZSCHLER',nomcount:0.1,laborant:'Ana',cvm:5,samples:3,title_count:0,...extra})
test('PAR delivery requires explicit kg/hour units and a card family, never production or manuar speed',()=>{
 for(const [obs,value] of [['60  kg/hs',60],['100 KG/hs',100],['70,5 kg / hora',70.5],['-60 kg/h',null],['700 m/min',null],['mezcla 80',null],['0 kg/h',null]])assert.equal(cardaDelivery('TRUTZSCHLER',obs),value)
 assert.equal(cardaDelivery('MANUAR','700 kg/h'),null)
 const r=buildCardasOverview('2026-10-28',[{maquina:'2',turno:'A',titulo:0.1,kg_h:999}],[trial('STC01','1','2026-10-28T08:00:00-03:00')])
 assert.equal(r.matrices[0].shifts[0].deliveries['2'].min,null)
})
test('productive shifts use 06/14/22 boundaries and retain the actual calendar date',()=>{
 for(const [time,day,shift]of [['2026-10-28T06:00:00-03:00','2026-10-28','A'],['2026-10-28T14:00:00-03:00','2026-10-28','B'],['2026-10-28T22:00:00-03:00','2026-10-28','C'],['2026-10-29T05:59:00-03:00','2026-10-28','C'],['2026-10-29T06:00:00-03:00','2026-10-29','A']]){const result=productiveShift(epoch(time));assert.equal(result.day,day);assert.equal(result.shift,shift)}
 assert.equal(productiveShift(epoch('2026-10-29T02:30:00-03:00')).observedDate,'2026-10-29')
})
test('full IDs preserve repeated test numbers and adjustment trials without mixing draw frames',()=>{
 const prod=[{maquina:'050202',turno:'A',titulo:'0.1',kg_h:70.09},{maquina:'050202',turno:'A',titulo:'0.1',kg_h:89.92}]
 const labs=[trial('STC01','21016','2026-10-28T07:00:00-03:00',{obs:'70.09 kg/h'}),trial('STC02','21016','2026-10-28T09:00:00-03:00',{cvm:3,obs:'89,92 kg/hs'}),trial('STC03','1','2026-10-28T10:00:00-03:00',{machine_family:'MANUAR'})]
 const result=buildCardasOverview('2026-10-28',prod,labs)
 const cardas=result.matrices.find(m=>m.family==='TRUTZSCHLER'),draw=result.matrices.find(m=>m.family==='MANUAR')
 assert.equal(cardas.shifts[0].rounds[0].cells['2'].id,'STC01_21016')
 assert.equal(cardas.shifts[0].rounds[0].cells['2'].laboratorista,'Ana')
 assert.equal(cardas.shifts[0].rounds[1].cells['2'].id,'STC02_21016')
 assert.equal(cardas.shifts[0].rounds[1].label,'Reensayo por ajuste')
 assert.equal(cardas.shifts[0].deliveries['2'].min,70.09)
 assert.equal(cardas.shifts[0].deliveries['2'].max,89.92)
 assert.equal(draw.isDrawFrame,true)
 assert.equal(draw.shifts[0].deliveries['2'].min,null)
 assert.equal(result.missingTitles,3)
 assert.equal(cardas.shifts[0].rounds[0].cells['2'].titleAvg,null)
})
test('manual title remains absent until exactly 3 measurements; future days excluded',()=>{
 const rows=[trial('STC01','1','2026-10-28T07:00:00-03:00',{title_count:2,title_avg:.11}),trial('STC01','2','2026-10-28T09:00:00-03:00',{title_count:3,title_avg:.11,title_cv:1}),trial('STC01','3','2026-10-29T07:00:00-03:00')]
 const result=buildCardasOverview('2026-10-28',[],rows),rounds=result.matrices[0].shifts[0].rounds
 assert.equal(rounds[0].cells['2'].titleAvg,null)
 assert.ok(Math.abs(rounds[1].cells['2'].titleDeviation-10)<1e-8)
 assert.equal(result.unassignedTrials,1)
})
test('laboratory query links every measurement table using equipment prefix and test number',()=>{
 const q=cardasLabQuery('2026-10-28')
 assert.match(q.sql,/t.source_prefix.*p.source_prefix/)
 assert.match(q.sql,/v.source_prefix.*p.source_prefix/)
 assert.match(q.sql,/INTERVAL '6 hours'/)
 assert.deepEqual(q.values,['2026-10-28'])
})


test('night round keeps chronological order when measurements cross midnight',()=>{
 const rows=[trial('STC02','1','2026-10-29T23:23:00-03:00'),trial('STC02','2','2026-10-29T23:57:00-03:00',{maschnr:'003'}),trial('STC02','3','2026-10-30T00:00:00-03:00',{maschnr:'004'})]
 const result=buildCardasOverview('2026-10-29',[],rows)
 const shift=result.matrices[0].shifts[0]
 assert.equal(shift.shift,'C')
 assert.equal(shift.rounds[0].time,'23:23–00:00')
 assert.equal(shift.rounds[0].cells['4'].observedDate,'2026-10-30')
})


test('draw frame speed comes only from an explicit m/min observation',()=>{
 const rows=[
  trial('STC03','1','2026-10-31T07:00:00-03:00',{machine_family:'MANUAR',obs:'700m/min'}),
  trial('STC03','2','2026-10-31T10:00:00-03:00',{machine_family:'MANUAR',obs:'650,5 m / min'}),
  trial('STC03','3','2026-10-31T11:00:00-03:00',{machine_family:'MANUAR',obs:'700 kg/h'}),
  trial('STC02','1','2026-10-31T07:00:00-03:00',{obs:'700m/min'}),
 ]
 const result=buildCardasOverview('2026-10-31',[],rows)
 {
  const rounds=result.matrices.find(m=>m.isDrawFrame).shifts[0].rounds
  assert.deepEqual(rounds.map(r=>r.cells['2'].speedMmin),[700,650.5,null])
 }
 assert.equal(result.matrices.find(m=>!m.isDrawFrame).shifts[0].rounds[0].cells['2'].speedMmin,null)
})
