import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStockProjection } from './fibraStock.js'
const stock = [{ ID:'123', PRODUTOR:'SUDOESTE ', LOTE:'805', DESTINO:'D', 'QTDE ESTOQUE':'38,00', 'QTDE RESERV':'60,00', 'SALDO DISPONIVEL':'-22,00' }]
const recipe = [{ ID:'123', NOME_PRODUTOR:'SUDOESTE', LOTE:'805', DESTINO:'D', QTDE:'8,00' }]
test('keeps physical stock, reservations and negative available balance distinct', () => {
  const result = buildStockProjection(stock,recipe)
  assert.equal(result.rows[0].stock,38)
  assert.equal(result.rows[0].available,-22)
  assert.equal(result.rows[0].requirement,8)
  assert.equal(Math.floor(result.rows[0].stock/result.rows[0].requirement),4)
})
test('never assigns stock from another lot sharing an ID', () => {
  const result = buildStockProjection(stock,[{ ...recipe[0], LOTE:'805/1' }])
  assert.equal(result.issues.length,1)
  assert.equal(result.rows.find(r => r.unmatched).stock,null)
  assert.equal(result.rows.find(r => !r.unmatched).requirement,0)
})
test('links a unique producer/lot when corporate ID is not retained in the stock table', () => {
  const result = buildStockProjection([{...stock[0],ID:undefined}],recipe)
  assert.equal(result.issues.length,0)
  assert.equal(result.rows[0].requirement,8)
})
test('sorts lots numerically with their suffixes regardless of recipe or producer', () => {
  const lots = ['821','820/10','820/2','99','820','820/1','100']
  const rows = lots.map((lot,i) => ({...stock[0],ID:String(i),LOTE:lot,PRODUTOR:i%2 ? 'A' : 'Z'}))
  const result = buildStockProjection(rows, [{...recipe[0],ID:'0',LOTE:'821',NOME_PRODUTOR:'Z'}])
  assert.deepEqual(result.rows.map(r=>r.lot), ['99','100','820','820/1','820/2','820/10','821'])
})
test('reports physical stock kg and kg per active recipe without counting other destinations', () => {
  const result = buildStockProjection([{...stock[0],PESO:'7.600,00'},{...stock[0],DESTINO:'X',PESO:'999,00'}],[{...recipe[0],PESO:'1.600,00'}])
  assert.equal(result.stockKg,7600)
  assert.equal(result.recipeKg,1600)
  assert.equal(result.recipeKg * 4,6400)
  assert.equal(buildStockProjection(stock,recipe).stockKg,null)
})
test('weights recipe HVI by kg and keeps missing coverage explicit', () => {
  const first={...recipe[0],PESO:'100,00',STR:'20,00',UHML:'26,00',ELG:'7,00',SF:'12,00',UI:'80,00'}
  const second={...first,ID:'456',LOTE:'806',PESO:'300,00',STR:'32,00',UI:''}
  const result=buildStockProjection(stock,[first,second])
  assert.equal(result.hvi.STR.value,29)
  assert.equal(result.hvi.STR.coverage,1)
  assert.equal(result.hvi.UI.value,80)
  assert.equal(result.hvi.UI.coverage,.25)
  assert.equal(result.composition.length,2)
})
