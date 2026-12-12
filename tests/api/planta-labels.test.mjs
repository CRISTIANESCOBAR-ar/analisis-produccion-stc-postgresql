import test from 'node:test'
import assert from 'node:assert/strict'
import { machineInfo, machineLabel, MACHINE_CATALOG, lotLabel } from '../../shared/plantaLabels.js'

test('same loom is readable across production, process, quality and alternate encoding', () => {
  for (const [code, sector] of [['035057',''],['35057',''],['053057',''],['5057','telar'],['005057','tejeduría'],[57,'telar']]) {
    assert.equal(machineLabel(code, sector), 'Telar 57')
    assert.equal(machineInfo(code, sector).rawCode, String(code))
  }
  assert.equal(machineLabel('035080'), 'Telar 80')
  assert.equal(machineLabel('035100'), 'Telar 100')
  assert.equal(machineInfo('5057').recognized, false, 'short quality identifiers require sector context')
})

test('Open End and carda prefixes do not collide with loom numbers, sides remain explicit', () => {
  assert.equal(machineLabel('050403', '', {lado:'a'}), 'OE 3 · lado A')
  assert.equal(machineLabel('50407', '', {lado:'U'}), 'OE 7 · lado único')
  assert.equal(machineLabel('OR07','oe'), 'OE 7')
  assert.equal(machineLabel('003 LP','oe'), 'OE 3 (LP)')
  assert.equal(machineLabel('050217'), 'Carda 17')
  assert.equal(machineLabel(2,'cardas'), 'Carda 2')
  assert.equal(machineLabel('035003','', {lado:'A'}), 'Telar 3')
})

test('finishing process identifiers remain distinct and deprecated code carries a visible warning', () => {
  assert.equal(machineLabel('125010'), 'Mercerizadora')
  assert.equal(machineInfo('125010').status, 'vigente')
  assert.equal(machineInfo('125001').name, 'Mercerizadora')
  assert.equal(machineInfo('125001').status, 'en_desuso')
  assert.match(machineLabel('125001'), /verificar proceso/)
  assert.notEqual(machineInfo('125010').code, machineInfo('125001').code)
  assert.ok(Object.isFrozen(MACHINE_CATALOG['125001']))
  assert.equal(machineLabel('165001'), 'Integrada')
})

test('missing and unknown machinery cannot masquerade as a known number', () => {
  for (const code of [null,undefined,'','  ','0','000000',0]) assert.equal(machineLabel(code), 'Máquina sin identificar')
  for (const code of ['999057','OTRA-57','TOTAL:']) {
    assert.equal(machineInfo(code).recognized, false)
    assert.equal(machineInfo(code).rawCode, code)
    assert.match(machineInfo(code).warning, /sin equivalencia/)
  }
  assert.equal(lotLabel('0000000142'), 'Lote 142')
})
