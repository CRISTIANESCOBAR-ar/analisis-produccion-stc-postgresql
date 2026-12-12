import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSpotSnapshot } from './spotCheck.mjs'
import { emptySpotDraft, validateSpotDraft, spotPieceMetrics, normalizeSpotPartida } from '../../shared/spotCheck.js'
const q = (seq, more = {}) => ({ 'PEÇA': '0565513' + seq, ETIQUETA: '7000' + seq, ARTIGO:'AF311006E5561', 'NM MERC':'ICON IV', TRAMA:'7/1 OE', COR:'561', 'REVISOR FINAL':'Maximiliano', DAT_PROD:'2/11/26 0:00', METRAGEM:'110,00', LARGURA:'169', PONTUACAO:'8', QUALIDADE:'PRIMEIRA', ...more })
const d = (seq, code, pts) => ({ PECA:seq, ETIQUETA:'7000' + seq, ARTIGO:'AF311006E5561', COD_DEF:code, DESC_DEFEITO:code === '000' ? '--' : 'TRAMA MOLE', PONTOS:pts })
function sample() { return buildSpotSnapshot('50565513', [q('001'), q('002', { METRAGEM:'40', PONTUACAO:'4' }), q('002', { METRAGEM:'45', PONTUACAO:'4' }), q('003', { METRAGEM:'30', PONTUACAO:null })], [d('001','340','4'),d('001','340','4'),d('002','382','4'),d('003','000','0')]) }
test('matches VBA: sums segments, averages repeated piece points, preserves duplicate defects and reverses each captured list', () => {
  const s = sample()
  assert.equal(s.partida, '0565513'); assert.equal(s.pieces.length, 3)
  assert.equal(s.totals.meters, 225); assert.equal(s.totals.points, 12)
  assert.equal(s.pieces[1].meters, 85); assert.equal(s.pieces[0].date, '2026-11-02')
  assert.deepEqual(s.pieces[0].defects.map(x => x.sourcePosition), [2,1])
  assert.equal(s.pieces[2].points, 0)
  assert.equal(s.orderAssumed, true)
})
test('rejects missing points without explicit clean sentinel, inconsistent widths, missing detail and mixed identities', () => {
  assert.throws(() => buildSpotSnapshot('0565513', [q('001', { PONTUACAO:null })], []), /pendiente/)
  assert.throws(() => buildSpotSnapshot('0565513', [q('001')], [d('001','205','1')]), /no concilian/)
  assert.throws(() => buildSpotSnapshot('0565513', [q('001'),q('001',{LARGURA:'170'})], []), /distintos anchos/)
  assert.throws(() => buildSpotSnapshot('0565513', [q('001'),q('001',{'REVISOR FINAL':'Facundo'})], []), /discordantes/)
  assert.throws(() => buildSpotSnapshot('0565513', [q('001')], [d('002','340','4')]), /sin pieza/)
})
test('pending is not zero; completion requires valid surface, findings and explicit clean confirmation', () => {
  const s = sample(), draft = emptySpotDraft(s), p = draft.pieces['001']
  assert.equal(spotPieceMetrics(s.pieces[0],p).points, null)
  p.status='Completa';p.date='2026-11-08';p.meters='110';p.width='169'
  assert.throws(() => validateSpotDraft(s,draft), /auditor/)
  draft.auditor='Auditor de prueba'
  assert.throws(() => validateSpotDraft(s,draft), /sin penalizaciones/)
  p.cleanConfirmed=true
  assert.equal(spotPieceMetrics(s.pieces[0],p,draft.auditor).points, 0)
  p.defects[0]={id:'a',code:'340',description:'TRAMA MOLE',points:'4'}
  assert.throws(() => validateSpotDraft(s,draft), /tiene penalizaciones/)
  p.cleanConfirmed=false
  const metrics = spotPieceMetrics(s.pieces[0],p,draft.auditor)
  assert.equal(metrics.points,4);assert.equal(metrics.delta,-4);assert.equal(metrics.variation,-50)
  assert.ok(Math.abs(metrics.density - 4*10000/(110*169)) < 1e-12)
  p.defects[0].points=''
  assert.throws(() => validateSpotDraft(s,draft), /Complete código/)
})
test('draft snapshots reject foreign pieces and duplicate row ids; zero baseline has no invented percentage', () => {
  const s=sample(),draft=emptySpotDraft(s)
  draft.pieces['003'].defects[0]={id:'clean',code:'205',description:'FIO IRREGULAR',points:'1'}
  Object.assign(draft.pieces['003'],{status:'Completa',date:'2026-11-08',meters:'30',width:'169'})
  draft.auditor='Auditor'
  assert.equal(spotPieceMetrics(s.pieces[2],draft.pieces['003'],draft.auditor).variation,'Sin base')
  assert.equal(normalizeSpotPartida('0-5655.13'),'0565513')
  draft.pieces.extra={}
  assert.throws(() => validateSpotDraft(s,draft), /no coinciden/)
  delete draft.pieces.extra
  draft.pieces['001'].defects[1].id=draft.pieces['001'].defects[0].id
  assert.throws(() => validateSpotDraft(s,draft), /renglón inválido/)
})
