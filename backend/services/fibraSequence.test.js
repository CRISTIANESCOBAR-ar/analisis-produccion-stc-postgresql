import test from 'node:test'
import assert from 'node:assert/strict'
import {buildStockProjection} from './fibraStock.js'
import {buildFiberSequence} from './fibraSequence.js'
import {explainTargetConstraints} from './fibraComparison.js'
const values={STR:30,UHML:28,ELG:7,SF:11,UI:80,RD:70}
const stock=[{...values,PRODUTOR:'A',LOTE:'1',DESTINO:'D','QTDE ESTOQUE':10,'SALDO DISPONIVEL':6,'QTDE RESERV':4,PESO:1000},
 {...values,PRODUTOR:'B',LOTE:'2',DESTINO:'D','QTDE ESTOQUE':3,'SALDO DISPONIVEL':3,PESO:600}]
const recipe=[{...values,NOME_PRODUTOR:'A',LOTE:'1',DESTINO:'D',QTDE:2,PESO:200},
 {...values,NOME_PRODUTOR:'B',LOTE:'2',DESTINO:'D',QTDE:1,PESO:200}]
const rules={rules:[{parametro:'STR',valor_ideal_min:26}]}
test('deducts current loads before optimizing residual physical stock and conserves kg',()=>{
 const s=buildFiberSequence(stock,buildStockProjection(stock,recipe),rules)
 assert.equal(s.currentLoads,3)
 assert.equal(s.stockKg,1600);assert.equal(s.consumedKg,1200);assert.equal(s.remainingKg,400)
 assert.equal(s.stockKg,s.consumedKg+s.remainingKg)
 assert.deepEqual(s.rows.map(r=>r.after),[4,0])
 assert.equal(s.projectedLoads,1);assert.equal(s.projectedKg,300)
 assert.equal(s.projection.policy.basis,'physical-remnant')
 assert.equal(s.projection.points[0].hvi.STR.value,30)
})
test('reservation identity remains unresolved with explicit bounds, never silently double deducted',()=>{
 const s=buildFiberSequence(stock,buildStockProjection(stock,recipe),rules)
 assert.equal(s.reservationStatus,'unreconciled')
 assert.equal(s.freeMinKg,0);assert.equal(s.freeMaxKg,400)
 assert.equal(s.rows[0].reportedAvailable,6)
 assert.equal(s.rows[0].freeMin,0);assert.equal(s.rows[0].freeMax,4)
})
test('does not allocate ambiguous duplicate stock records as if they were a single lot',()=>{
 const duplicates=[{...stock[0],'QTDE ESTOQUE':5},{...stock[0],'QTDE ESTOQUE':5},stock[1]]
 assert.equal(buildFiberSequence(duplicates,buildStockProjection(duplicates,recipe),rules).blocked,true)
})
test('proves target conflict with a tolerance quota without mistaking a heuristic failure for impossibility',()=>{
 const candidates=[{QTDE_ESTOQUE:20,PESO:2000,RD:75,UHML:25.5},{QTDE_ESTOQUE:100,PESO:10000,RD:70,UHML:28}]
 const proof=explainTargetConstraints(candidates,[{parametro:'RD',valor_ideal_min:72},{parametro:'LEN',rango_tol_min:25,rango_tol_max:26,porcentaje_min_ideal:80}],10)
 assert.ok(proof.some(p=>p.parameter==='RD'&&p.constraint==='LEN'&&p.maxToleranceBales===2))
 assert.equal(explainTargetConstraints(candidates,[{parametro:'RD',valor_ideal_min:72}],10).length,0)
})
test('computed fractional kg are retained as numbers rather than parsed again as regional CSV text',()=>{
 const s=buildFiberSequence(stock.map(r=>({...r,PESO:r.PESO+.53})),buildStockProjection(stock,recipe),rules)
 assert.ok(s.projection.points.length>0)
 assert.ok(!s.projection.notice.includes('1 lote(s) sin datos completos'))
 assert.ok(Math.abs(s.stockKg-s.consumedKg-s.remainingKg)<1e-9)
})
