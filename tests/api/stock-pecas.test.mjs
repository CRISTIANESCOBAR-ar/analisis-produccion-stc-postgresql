import test from 'node:test'
import assert from 'node:assert/strict'
import { stockDefaults, normalizeStock, filterStock, stockTotals, pieceKey, stockWorkText, validateStockFilters } from '../../shared/stockPecas.js'
const piece=(SEQ,overrides={})=>({EMP:'STC',ARTIGO:'YIC20951C5561C',NOME_MERCADO:'INFLUX',PARTIDA:'50564801',SEQ,QLD:'1',DIREC:'',METROS:'100,00',PONT:'20',BLOQ:'',...overrides})
test('daily criteria include direction 70 and first quality at the exact length limit',()=>{
  const f=stockDefaults()
  const rows=normalizeStock([piece('001'),piece('002',{DIREC:'70',METROS:'50,00'}),piece('003',{QLD:'2'}),piece('004',{DIREC:'43'}),piece('005',{METROS:'49,99'})])
  assert.deepEqual(filterStock(rows,f).map(r=>r.SEQ),['001','002'])
  assert.equal(stockTotals(filterStock(rows,f),f).meters,150)
})
test('block display never makes blocked rolls commercially available',()=>{
  const raw=piece('001',{BLOQ:'S'}),f=stockDefaults(),rows=normalizeStock([raw],{[pieceKey(raw)]:{category:'MAYO',color:'CONFORME'}})
  const totals=stockTotals(filterStock(rows,f),f)
  assert.equal(totals.blocked,100);assert.equal(totals.potential,0);assert.equal(totals.confirmed,0)
  assert.equal(filterStock(rows,{...f,blocked:'no'}).length,0)
})
test('Top is optional subset and manual decisions survive changed thresholds',()=>{
  const raw=piece('001',{PONT:'16'}),f=stockDefaults()
  const rows=normalizeStock([raw],{[pieceKey(raw)]:{category:'MAYO',color:'PENDIENTE'}})
  assert.equal(filterStock(rows,{...f,top:true}).length,0)
  assert.equal(stockTotals(rows,{...f,confeMax:10,mayoMin:11}).mayo,100)
  assert.equal(stockTotals(rows,f).confirmed,0)
})
test('a color evaluation alone does not confirm an automatic commercial suggestion',()=>{
  const raw=piece('001'),f=stockDefaults()
  assert.equal(stockTotals(normalizeStock([raw],{[pieceKey(raw)]:{color:'FUERA_PATRON'}}),f).confirmed,0)
  assert.equal(stockTotals(normalizeStock([raw],{[pieceKey(raw)]:{category:'MAYO',color:'FUERA_PATRON'}}),f).confirmed,100)
})
test('invalid point values are not interpreted as zero and repeated headings are excluded',()=>{
  const rows=normalizeStock([piece('001',{PONT:''}),{EMP:'EMP',ARTIGO:'ARTIGO'}]),f=stockDefaults()
  assert.equal(rows.length,1);assert.equal(stockTotals(rows,f).unclassified,100)
  assert.equal(stockTotals(rows,f).potential,0)
})
test('TXT includes traceable keys, decimal meters, filters and block condition',()=>{
  const f=stockDefaults(),text=stockWorkText(normalizeStock([piece('001',{BLOQ:'S',METROS:'155,20'})]),f,'26/10/2026')
  assert.match(text,/50564801/);assert.match(text,/155,20/);assert.match(text,/BLOQUEADO/);assert.match(text,/Longitud mínima: 50/)
})
test('overlapping commercial thresholds are rejected',()=>{
  assert.ok(validateStockFilters({...stockDefaults(),mayoMin:20}))
  assert.ok(validateStockFilters({...stockDefaults(),top:true,topMax:21}))
})
