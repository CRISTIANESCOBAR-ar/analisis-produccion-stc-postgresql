import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeStock, stockDefaults, stockArticleGroups } from '../../shared/stockPecas.js'
test('article table counts distinct partitions, separates quality and avoids counting direction 70 twice',()=>{
  const piece=(SEQ,extras={})=>({EMP:'STC',ARTIGO:'ARTICULO5560',NOME_MERCADO:'CAPRI',QLD:'1',PARTIDA:'50560001',SEQ,DIREC:'',METROS:'100,00',PONT:'10',...extras})
  const data=normalizeStock([piece('001'),piece('002'),piece('003',{PARTIDA:'50560002',DIREC:'70',METROS:'50,00'}),piece('004',{PARTIDA:'50560002',PONT:'21',METROS:'80,00'}),piece('005',{QLD:'2',METROS:'60,00'})])
  const groups=stockArticleGroups(data,stockDefaults())
  assert.equal(groups.length,2)
  const first=groups.find(g=>g.first.QLD==='1')
  assert.equal(first.partCount,2);assert.equal(first.meters,330)
  assert.equal(first.confeUndirected,200);assert.equal(first.mayoUndirected,80);assert.equal(first.direction70,50)
  assert.equal(first.confeUndirected+first.mayoUndirected+first.direction70,first.meters)
  assert.notEqual(groups[0].key,groups[1].key)
})
