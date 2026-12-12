import test from 'node:test'
import assert from 'node:assert/strict'
import express from '../../backend/node_modules/express/index.js'
import request from '../../backend/node_modules/supertest/index.js'
import router from '../../backend/routes/hilanderia-revision.mjs'
import { panoramaOptions,panoramaQueries,buildPanorama,oeIdentity,lotIdentity } from '../../backend/services/hilanderiaPanorama.mjs'
import { plantDay } from '../../backend/services/telaresRevision.mjs'

const options=()=>({...panoramaOptions({end:'2026-12-10'}),today:'2026-12-11'})
const production=(extra={})=>({day:'2026-12-10',machine:'050403',side:'A',lot:'0000000143',title:'12.5',description:'HILO 12,5 LISO OE',kg:100,cuts:40,efficiency:90,hours:8,rpm:90000,shift:'A',item:'x',...extra})
const assay=(extra={})=>({testnr:'07049',machine:'003 LP',lot:'HD-143-26',title:'12.5',obs:'12.5/1Nec',day:'2026-12-10',pasador:'Si',cvm:11,cvm_count:10,neps:30,neps_count:10,...extra})
const tensor=(extra={})=>({testnr:'T1',uster_testnr:'07049',day:'2026-12-11',tenacity:13,tenacity_count:10,elongation:5,elongation_count:10,...extra})
const build=(oe=[production()],uster=[assay()],t=[tensor()])=>buildPanorama({oe:{rows:oe},uster:{rows:uster},tensor:{rows:t}},options())

test('closed dates and validated identities preserve lot and side semantics',()=>{
  assert.throws(()=>panoramaOptions({end:plantDay()}));assert.throws(()=>panoramaOptions({end:'2026-02-30'}))
  assert.deepEqual(oeIdentity('003LIM'),{machine:3,side:'B'});assert.deepEqual(oeIdentity('003 LP'),{machine:3,side:'A'})
  assert.equal(oeIdentity('050408').machine,8);assert.equal(oeIdentity('050208').machine,null)
  assert.equal(lotIdentity('HD-143-26'),'143');assert.equal(lotIdentity('00000143'),'143');assert.equal(lotIdentity('Lote sin dato'),null)
})
test('links next-day Tensor through exact Uster while keeping dates and per-metric weighting',()=>{
  const r=build([production()],[assay(),assay({testnr:'U2',cvm:14,cvm_count:20,neps:null,neps_count:0})])
  const d=r.detail[0];assert.equal(d.cvm,13);assert.equal(d.neps,30);assert.equal(d.tenacity,13)
  assert.equal(d.usterEvidence[0].day,'2026-12-10');assert.equal(d.tensorEvidence[0].day,'2026-12-11')
  assert.equal(d.scope,'OE y lado');assert.equal(d.route,'Con pasador');assert.equal(r.matrix.fechas.length,7)
})
test('never substitutes a different machine, title, lot, side or Flame result',()=>{
  for(const extra of [{machine:'004 LP'},{title:10},{lot:'HD-142-26'},{machine:'003LIM'},{obs:'12.5 FLAME'}]){
    const d=build([production()],[assay(extra)]).detail[0]
    assert.equal(d.cvm,null);assert.equal(d.tenacity,null);assert.equal(d.usterStatus,'Sin ensayo')
  }
})
test('a machine-level assay is identified and exact side takes precedence',()=>{
  const broad=assay({machine:'003',cvm:20,testnr:'broad'})
  assert.equal(build([production()],[broad]).detail[0].scope,'OE sin lado identificado')
  assert.equal(build([production()],[broad,assay()]).detail[0].cvm,11)
})
test('FANTA SUAVE links OE 7 Ne 9.5 to its Flame Uster without borrowing it for Ne 10 Liso',()=>{
 const o=options(),epoch=s=>Date.parse(s)/1000
 const sources={oe:{rows:[production({machine:'050407',side:'U',title:'10',shift:'A',description:'HILO 10/1 LISO OE CARDA TECEL'}),production({machine:'050407',side:'U',title:'9.5',shift:'B',description:'HILO 9.5/1 FANTA SUAVE OE CARDA TECEL'}),production({machine:'050407',side:'U',title:'9.5',shift:'C',description:'HILO 9.5/1 fanta suave OE CARDA TECEL'})]},uster:{rows:[assay({testnr:'00357',machine:'007',title:'9.5',obs:'9.50/1FLAME Rotor:80.000',cvm:15.41})]},tensor:{rows:[]},cardasLab:{rows:['B','C'].flatMap((shift,i)=>[{epoch:epoch(`2026-12-10T${i?'23':'16'}:00:00-03:00`),machine_family:'TRUTZSCHLER',obs:'100 KG/hs',samples:3},{epoch:epoch(`2026-12-10T${i?'23':'16'}:00:00-03:00`),machine_family:'MANUAR',obs:'700 m/min',samples:3}])}}
 const result=buildPanorama(sources,o)
 assert.equal(result.detail.length,2)
 const flame=result.detail.find(r=>r.title===9.5),liso=result.detail.find(r=>r.title===10)
 assert.equal(flame.kind,'Flame');assert.equal(flame.cvm,15.41);assert.equal(flame.usterEvidence[0].testnr,'00357')
 assert.equal(flame.route,'Con pasador');assert.equal(flame.cardaDelivery.min,100);assert.equal(flame.preparationSamples,2)
 assert.deepEqual(flame.turnRows.map(r=>r.shift),['B','C'])
 assert.equal(flame.scope,'OE sin lado identificado');assert.equal(flame.tenacity,null)
 assert.equal(liso.kind,'Liso');assert.equal(liso.cvm,null);assert.equal(liso.route,'Sin ruta registrada');assert.deepEqual(liso.usterEvidence,[])
})
test('cuts/kg pairs valid exposure, weights efficiency and leaves missing daily cells empty',()=>{
  const r=build([production(),production({kg:300,cuts:30,efficiency:100,hours:4}),production({kg:500,cuts:null,hours:null,efficiency:5})])
  assert.equal(r.detail[0].kg,900);assert.equal(r.detail[0].cutsKg,70/400);assert.equal(r.detail[0].efficiency,1120/12)
  assert.equal(r.matrix.filas[0].celdas[0].dato,null);assert.equal(r.matrix.filas[0].celdas[6].dato.cortesKg,.175)
})
test('pending, unavailable and missing assays are distinct; contradictory routes remain visible',()=>{
  assert.equal(build(undefined,undefined,[]).detail[0].tensorStatus,'Pendiente')
  const sources={oe:{rows:[production()]},uster:{rows:[assay(),assay({testnr:'U2',pasador:'No'})]},tensor:{rows:[],error:true}}
  const r=buildPanorama(sources,options());assert.equal(r.detail[0].route,'Ruta contradictoria');assert.equal(r.detail[0].tensorStatus,'No disponible');assert.equal(r.warnings.length,1)
  sources.tensor={rows:[]};assert.equal(buildPanorama(sources,{...options(),today:'2026-12-12'}).detail[0].tensorStatus,'Sin ensayo')
})
test('query links Tensor by Uster without requiring matching measurement dates',()=>{
  const q=panoramaQueries(options())
  assert.match(q.tensor.text,/u.testnr=e.uster_testnr/);assert.match(q.tensor.text,/BETWEEN \$1::date AND \$2::date/)
  assert.deepEqual(q.tensor.values,['2026-12-10','2026-12-11']);assert.deepEqual(q.cardasLab.values,['2026-12-10'])
  assert.deepEqual(q.usterHistory.values,['2026-11-12','2026-12-09'])
  assert.match(q.usterHistory.text,/WHERE e.fecha_ensayo::date BETWEEN \$1::date AND \$2::date/)
})
test('provisional Flame reference uses the median of comparable assay means in the previous 28 days only',()=>{
 const current=assay({testnr:'00357',machine:'007',title:'9.5',obs:'9.50/1FLAME Rotor:80.000',cvm:15.41})
 const past=(day,cvm,extra={})=>({...current,testnr:day,day,cvm,...extra})
 const history=[past('2026-11-12',15.966),past('2026-11-19',15.749),past('2026-11-20',15.59),past('2026-11-11',50),past('2026-12-10',40),past('2026-11-19',90,{machine:'008'}),past('2026-11-19',80,{title:10}),past('2026-11-19',70,{obs:'9.50/1FLAME Rotor:90.000'}),past('2026-11-19',60,{pasador:'No'}),past('2026-11-19',50,{machine:'007 LP'})]
 const sources={oe:{rows:[production({machine:'050407',side:'U',title:'9.5',description:'HILO 9.5 FANTA SUAVE'})]},uster:{rows:[current]},usterHistory:{rows:history}}
 const ref=buildPanorama(sources,options()).detail[0].flameReference
 assert.equal(ref.median,15.749);assert.equal(ref.sampleCount,3);assert.equal(ref.provisional,true)
 assert.equal(ref.start,'2026-11-12');assert.equal(ref.end,'2026-12-09')
 sources.usterHistory={rows:history,error:true}
 const partial=buildPanorama(sources,options());assert.equal(partial.detail[0].flameReference,null);assert.match(partial.warnings[0],/histórico Uster/)
})
test('title transition retains the segment alert and pairs full-shift cuts/kg for the same OE and side',()=>{
 const sources={oe:{rows:[production({machine:'050407',side:'U',title:10,shift:'B',hours:.5,kg:56.7,cuts:165}),production({machine:'050407',side:'U',title:9.5,description:'9.5 FANTA SUAVE',shift:'B',hours:7.5,kg:881.4,cuts:109}),production({machine:'050407',side:'A',title:12,shift:'B',hours:8,kg:100,cuts:999}),production({machine:'050407',side:'U',title:10,shift:'C',kg:100,cuts:999}),production({machine:'050408',side:'U',title:10,shift:'B',kg:100,cuts:999})]}}
 const turn=buildPanorama(sources,options()).detail.find(r=>r.machine===7&&r.side==='U'&&r.title===10).turnRows.find(t=>t.shift==='B')
 assert.equal(turn.hours,.5);assert.equal(turn.cuts,165);assert.equal(turn.cutsKg,165/56.7)
 assert.equal(turn.shiftSummary.titleChange,true);assert.equal(turn.shiftSummary.hours,8)
 assert.equal(turn.shiftSummary.kg,938.1);assert.equal(turn.shiftSummary.cuts,274);assert.equal(turn.shiftSummary.cutsKg,274/938.1)
})
test('turns aggregate OE channels separately and preparation uses route and shift context only',()=>{
  const o=options(),epoch=day=>Date.parse(day)/1000
  const sources={oe:{rows:[production({alpha:5,ccp:2,ccm:3,jp:4,jm:6}),production({shift:'B',alpha:6,ccp:7,ccm:8,jp:10,jm:20})]},uster:{rows:[assay()]},tensor:{rows:[tensor()]},
    cardasProduction:{rows:[{maquina:'2',turno:'A',kg_h:100},{maquina:'3',turno:'B',kg_h:90},{maquina:'8',turno:'A',kg_h:60}]},
    cardasLab:{rows:[{epoch:epoch('2026-12-10T08:00:00-03:00'),machine_family:'MANUAR',samples:5,source_prefix:'M',testnr:'1'},{epoch:epoch('2026-12-10T16:00:00-03:00'),machine_family:'MANUAR',samples:5,source_prefix:'M',testnr:'2'},{epoch:epoch('2026-12-10T08:00:00-03:00'),machine_family:'CARDA RIETER',samples:5,source_prefix:'C',testnr:'3'}]}}
  const r=buildPanorama(sources,o).detail[0]
  assert.equal(r.alpha,5.5);assert.equal(r.cc,20);assert.equal(r.joins,40);assert.equal(r.cardaKgH,null);assert.equal(r.preparationSamples,2)
  assert.equal(r.turnRows[0].cc,5);assert.equal(r.turnRows[1].cc,15);assert.equal(r.turnRows[0].cardaKgH,null);assert.equal(r.turnRows[1].preparationSamples,1)
  sources.uster={rows:[]};const missing=buildPanorama(sources,o).detail[0];assert.equal(missing.cardaKgH,null);assert.equal(missing.preparationSamples,null)
})
test('panorama endpoint validates first and isolates partial source errors in read-only transaction',async()=>{
  let connected=0,released=false;const calls=[]
  const client={query:async q=>{calls.push(q.text||q);if(q.text?.includes('vw_tensorapid_ensayos'))throw new Error('unavailable');return {rows:[]}},release:()=>{released=true}}
  const app=express();app.use('/report',router({connect:async()=>{connected++;return client}}))
  assert.equal((await request(app).get('/report/panorama?end=bad')).status,400);assert.equal(connected,0)
  const res=await request(app).get('/report/panorama?end=2026-12-10');assert.equal(res.status,200);assert.match(res.body.warnings[0],/Tensorápido/)
  assert.ok(calls.includes('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'));assert.ok(calls.includes('ROLLBACK TO SAVEPOINT panorama_source'));assert.equal(released,true)
})
test('trace and matrix share PAR rates by family/day/shift, preserve changes and ignore production fallback',()=>{
 const epoch=s=>Date.parse(s)/1000
 const lab=(testnr,obs,time='2026-12-10T08:00:00-03:00',family='TRUTZSCHLER')=>({testnr,source_prefix:'STC02',maschnr:'002',nomcount:.1,epoch:epoch(time),machine_family:family,samples:3,obs})
 const sources={oe:{rows:[production(),production({shift:'B'})]},uster:{rows:[assay()]},tensor:{rows:[]},cardasProduction:{rows:[{maquina:'2',turno:'A',kg_h:999}]},cardasLab:{rows:[lab('1','90,4 KG/hs'),lab('2','100 kg/h'),lab('3','80 kg/h','2026-12-10T16:00:00-03:00'),lab('4','60 kg/h',undefined,'CARDA RIETER'),lab('5','700 m/min',undefined,'MANUAR'),lab('6','150 kg/h','2026-12-09T08:00:00-03:00')]}}
 const result=buildPanorama(sources,options()),trace=result.detail[0],matrix=result.cardas.matrices.find(m=>m.family==='TRUTZSCHLER')
 assert.deepEqual(trace.turnRows[0].cardaDelivery.values,[90.4,100])
 assert.deepEqual(trace.turnRows[0].cardaDelivery.values,matrix.shifts[0].deliveries['2'].values)
 assert.deepEqual(trace.cardaDelivery.values,[80,90.4,100])
 assert.equal(trace.turnRows[1].cardaDelivery.min,80)
 assert.equal(trace.preparationSamples,1)
 sources.cardasLab={rows:[],error:true}
 assert.equal(buildPanorama(sources,options()).detail[0].cardaKgH,null)
})
