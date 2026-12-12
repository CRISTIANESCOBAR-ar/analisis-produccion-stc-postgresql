import test from 'node:test'
import assert from 'node:assert/strict'
import {weightedProfile,freeStockComparison} from './fibraComparison.js'
test('mass weighting preserves missing HVI coverage',()=>{
 const p=weightedProfile([{kg:100,values:{STR:20,UI:null}},{kg:300,values:{STR:32,UI:80}}])
 assert.equal(p.STR.value,29);assert.equal(p.UI.coverage,.75)
})
const stock=[{DESTINO:'D',PRODUTOR:'A',LOTE:'1','QTDE ESTOQUE':'10','SALDO DISPONIVEL':'8',PESO_MEDIO:'200',STR:'30',UHML:'28',ELG:'7',SF:'11',UI:'80'}]
test('optimizer projection uses only free bales and weighted values',()=>{
 const p=freeStockComparison(stock,[{QTDE:2}],{rules:[{parametro:'STR',valor_ideal_min:26,limite_min_absoluto:25}]})
 assert.ok(p.points.length>0)
 assert.equal(p.points[0].hvi.STR.value,30)
 assert.equal(p.points[0].loads,4)
 assert.equal(p.points[0].valid,true)
})
test('negative free stock and excluded hard caps cannot create projected consumption',()=>{
 const negative=freeStockComparison([{...stock[0],'SALDO DISPONIVEL':'-2'}],[{QTDE:2}],{rules:[{parametro:'STR',valor_ideal_min:26}]})
 assert.equal(negative.points.length,0)
 const rejected=freeStockComparison(stock,[{QTDE:2}],{rules:[{parametro:'STR',limite_min_absoluto:31}]})
 assert.equal(rejected.points.length,0)
})
test('strict PoC search does not project candidates missing an active weighted goal',()=>{
 const candidate=freeStockComparison(stock,[{QTDE:2}],{rules:[{parametro:'STR',valor_ideal_min:31}]})
 assert.equal(candidate.points.length,0)
 assert.equal(candidate.policy.algorithm,'stability-strict')
 assert.equal(candidate.policy.groupSmallLots,false)
 assert.equal(candidate.policy.blendSize,2)
 assert.equal(weightedProfile([{kg:null,values:{STR:30}},{kg:200,values:{STR:32}}]).STR.coverage,0)
})
test('strict tolerance caps block stock exceeding the authorized quota',()=>{
 const p=freeStockComparison(stock,[{QTDE:2}],{rules:[{parametro:'STR',rango_tol_min:29,rango_tol_max:31,porcentaje_min_ideal:100}]})
 assert.equal(p.points.length,0)
})
test('source records remain separate even when producer and lot labels coincide',()=>{
 const p=freeStockComparison([{...stock[0],'SALDO DISPONIVEL':'4'}, {...stock[0],'SALDO DISPONIVEL':'4',PESO_MEDIO:'300'}],[{QTDE:2}],{rules:[{parametro:'STR',valor_ideal_min:26}]})
 assert.equal(p.remaining.length,2)
 assert.notEqual(p.remaining[0].id,p.remaining[1].id)
 assert.ok(p.remaining.every(r=>r.available===4 && r.used<=r.available))
 assert.equal(p.points[0].hvi.STR.value,30)
})
