import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPartidasTelar,localStamp,validDay,telarHistoryQuery } from '../../backend/services/partidasTelar.mjs'
import routerFactory from '../../backend/routes/partidas-telar.mjs'
const record=(partida,day,extra={})=>({partida,article:'ART1',day,start_date:day,start_time:'06:00',end_date:day,end_time:'14:00',meters:100,shrunk_meters:85,picks:200,theoretical:250,weft_stops:4,warp_stops:6,...extra})
const options={machine:'035001',start:'2026-10-30',end:'2026-10-31'}
test('selects active partidas in range but includes their entire history only on the queried loom',()=>{
 const data=buildPartidasTelar([record('A','2026-10-20'),record('A','2026-10-30'),record('A','2026-11-02'),record('B','2026-10-20'),record('C','2026-10-31',{meters:0})],options)
 assert.deepEqual(data.rows.map(r=>r.partida),['A'])
 assert.equal(data.rows[0].meters,300);assert.equal(data.rows[0].shrunkMeters,255)
 assert.equal(data.rows[0].start,'2026-10-20 06:00:00');assert.equal(data.rows[0].end,'2026-11-02 14:00:00')
 assert.equal(data.rows[0].beforeRange,true);assert.equal(data.rows[0].afterRange,true)
 const q=telarHistoryQuery(options.machine)
 assert.deepEqual(q.values,['035001']);assert.ok(q.sql.includes('btrim("MAQUINA")=$1'));assert.ok(!q.sql.includes('BETWEEN'))
})
test('excludes zero production shifts from paired efficiency sums without averaging percentages',()=>{
 const data=buildPartidasTelar([record('A','2026-10-30',{picks:100,theoretical:200}),record('A','2026-10-31',{picks:900,theoretical:1000}),record('A','2026-10-31',{meters:0,picks:0,theoretical:500}),record('A','2026-10-31',{theoretical:null,picks:100})],options)
 const row=data.rows[0]
 assert.equal(row.efficiency,1000/1200*100);assert.equal(row.omittedZero,1);assert.equal(row.missingEfficiency,1)
 assert.equal(row.rt105,12/1100*100);assert.equal(row.ru105,18/1100*100)
})
test('advances overnight finish to next day while preserving true subsequent-day finishes',()=>{
 const row=buildPartidasTelar([record('A','2026-10-31',{start_time:'22:00',end_time:'06:00'})],options).rows[0]
 assert.equal(row.end,'2026-11-01 06:00:00');assert.equal(row.midnightCorrections,1)
 assert.equal(localStamp('31/10/2026','22:00'),Date.parse('2026-10-31T22:00:00Z'))
 assert.equal(localStamp('31/02/2026','22:00'),null)
})
test('warns on A B A with intervening production, not on idle days or zero records',()=>{
 const result=buildPartidasTelar([record('A','2026-10-20'),record('B','2026-10-22'),record('A','2026-10-30')],options)
 assert.deepEqual(result.rows[0].returns,[{at:'2026-10-30 06:00:00',after:['B']}])
 const idle=buildPartidasTelar([record('A','2026-10-20'),record('B','2026-10-22',{meters:0}),record('A','2026-10-30')],options)
 assert.deepEqual(idle.rows[0].returns,[])
})
test('missing clocks and absent exposure stay absent rather than fabricating midnight or rates',()=>{
 const row=buildPartidasTelar([record('A','2026-10-30',{start_time:'',end_time:'',picks:null,theoretical:null,shrunk_meters:null,weft_stops:null,warp_stops:null})],options).rows[0]
 assert.equal(row.start,null);assert.equal(row.end,null);assert.equal(row.efficiency,null);assert.equal(row.rt105,null);assert.equal(row.ru105,null);assert.equal(row.shrunkMeters,null);assert.equal(row.invalidTimes,1)
 assert.equal(validDay('2026-02-30'),false)
})
const response=()=>({code:200,status(code){this.code=code;return this},json(body){this.body=body;return this},set(){return this}})
test('API rejects invalid ranges before touching the database and returns complete historical aggregation',async()=>{
 const calls=[],pool={query:async(sql,values)=>{calls.push({sql,values});return {rows:[record('A','2026-10-20'),record('A','2026-10-30')]}}}
 const router=routerFactory(pool),handler=router.stack.find(r=>r.route?.path==='/').route.stack[0].handle
 const bad=response();await handler({query:{...options,start:'2026-11-10'}},bad);assert.equal(bad.code,400);assert.equal(calls.length,0)
 const good=response();await handler({query:options},good);assert.equal(good.code,200);assert.equal(good.body.rows[0].meters,200);assert.deepEqual(calls[0].values,['035001'])
})


test('keeps commercial article names separate per code without duplicating production',()=>{
 const result=buildPartidasTelar([
  record('A','2026-10-30',{article:'ART1',article_names:['INFLUX']}),
  record('A','2026-10-31',{article:'ART1',article_names:['INFLUX']}),
  record('A','2026-10-31',{article:'ART2',article_names:[]}),
 ],options).rows[0]
 assert.deepEqual(result.articleNames,{ART1:['INFLUX'],ART2:[]})
 assert.equal(result.meters,300)
})


test('Telar 70 split shift C changes partida at 31/10 03:20 without a false return',()=>{
 const rows=[]
 for(const day of ['2026-10-27','2026-10-28','2026-10-29','2026-10-30']){
  rows.push(record('0565701',day,{shift:'A',start_time:day==='2026-10-27'?'12:40':'06:00',end_time:'14:00'}))
  rows.push(record('0565701',day,{shift:'B',start_time:'14:00',end_time:'22:00'}))
  rows.push(record('0565701',day,{shift:'C',start_time:'22:00',end_time:day==='2026-10-30'?'03:20':'06:00'}))
 }
 rows.push(record('0565716','2026-10-30',{shift:'C',start_time:'03:20',end_time:'06:00'}))
 for(const day of ['2026-10-31','2026-11-01'])for(const [shift,start_time,end_time]of [['A','06:00','14:00'],['B','14:00','22:00'],['C','22:00','06:00']])rows.push(record('0565716',day,{shift,start_time,end_time}))
 const data=buildPartidasTelar(rows,{...options,machine:'035070',start:'2026-10-04',end:'2026-11-02'})
 const old=data.rows.find(r=>r.partida==='0565701'),next=data.rows.find(r=>r.partida==='0565716')
 assert.equal(old.end,'2026-10-31 03:20:00')
 assert.equal(next.start,'2026-10-31 03:20:00')
 assert.equal(next.end,'2026-11-02 06:00:00')
 assert.equal(data.returnWarnings,0)
 assert.equal(old.meters,1200);assert.equal(next.meters,700)
})

test('C shift midnight rolls over once and already calendar-correct timestamps are preserved',()=>{
 for(const [start_date,start_time,end_date,end_time,expectedStart,expectedEnd] of [
  ['2026-10-30','00:00','2026-10-30','06:00','2026-10-31 00:00:00','2026-10-31 06:00:00'],
  ['2026-10-31','03:20','2026-10-31','06:00','2026-10-31 03:20:00','2026-10-31 06:00:00'],
  ['2026-10-30','22:00','2026-10-31','03:20','2026-10-30 22:00:00','2026-10-31 03:20:00'],
 ]){
  const row=buildPartidasTelar([record('A','2026-10-30',{shift:'C',start_date,start_time,end_date,end_time})],options).rows[0]
  assert.equal(row.start,expectedStart);assert.equal(row.end,expectedEnd)
 }
})


test('shift details are chronological, consolidate partial intervals and retain idle shifts',()=>{
 const raw=[
  record('A','2026-10-31',{shift:'A',meters:0,picks:0,theoretical:250,weft_stops:0,warp_stops:0}),
  record('A','2026-10-30',{shift:'C',start_time:'03:20',end_time:'06:00',meters:200,picks:200,theoretical:250,weft_stops:2}),
  record('A','2026-10-29',{shift:'B',start_time:'14:00',end_time:'22:00'}),
  record('A','2026-10-30',{shift:'C',start_time:'22:00',end_time:'03:20',meters:100,picks:100,theoretical:200,weft_stops:4}),
 ]
 const row=buildPartidasTelar(raw,options).rows[0]
 assert.deepEqual(row.shifts.map(s=>[s.day,s.shift]),[['2026-10-29','B'],['2026-10-30','C'],['2026-10-31','A']])
 const night=row.shifts[1]
 assert.equal(night.start,'2026-10-30 22:00:00');assert.equal(night.end,'2026-10-31 06:00:00')
 assert.equal(night.hours,8);assert.equal(night.records,2);assert.equal(night.meters,300);assert.equal(night.efficiency,300/450*100);assert.equal(night.rt105,6/300*100)
 assert.equal(row.shifts[2].efficiency,null);assert.equal(row.shifts[2].omittedZero,1)
 assert.equal(row.shifts.reduce((sum,s)=>sum+s.meters,0),row.meters)
})
