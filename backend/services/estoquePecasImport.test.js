import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { parseEstoquePecas, importEstoquePecas } from './estoquePecasImport.js'

const header = 'EMP,ARTIGO,PARTIDA,SEQ,METROS,STATUS'
const csv = header + '\nSTC,ART,001,002,"120,00",\n'

test('preserves codes, decimal strings and empty optional status', () => {
  const result = parseEstoquePecas(Buffer.from(csv))
  assert.deepEqual(result.rows[0], ['STC', 'ART', '001', '002', '120,00', ''])
})
test('rejects empty, incomplete and malformed snapshots', () => {
  for (const content of [header, header + '\nSTC,ART,,002,120,P', header + '\nSTC,ART,1,2,120,P,extra', 'EMP,EMP\n1,2']) {
    assert.throws(() => parseEstoquePecas(Buffer.from(content)))
  }
})
test('supports Windows-1252 headers', () => {
  assert.equal(parseEstoquePecas(Buffer.from(csv.replace('STATUS', 'REVISÃO,STATUS').replace('"120,00",', '"120,00",data,'), 'latin1')).headers[5], 'REVISÃO')
})

function fakePool(failInsert = false) {
  const calls = []
  const previous = [{ EMP: 'STC', ARTIGO: 'OLD', PARTIDA: '1', SEQ: '1', METROS: '50', STATUS: 'P' }]
  const client = {
    async query(sql, args) {
      calls.push({ sql, args })
      if (sql === 'SELECT * FROM tb_estoque_pecas') return { rows: previous }
      if (sql.startsWith('SELECT column_name')) return { rows: header.split(',').map(column_name => ({ column_name })) }
      if (failInsert && sql.startsWith('INSERT INTO tb_estoque_pecas (')) throw new Error('simulated insert failure')
      return { rows: [] }
    },
    release() { calls.push({ sql: 'RELEASE' }) }
  }
  return { calls, previous, connect: async () => client }
}
async function withCsv(fn) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'stock-test-'))
  try {
    const file = path.join(folder, 'estoquePecas.csv')
    fs.writeFileSync(file, csv)
    await fn(file)
  } finally { fs.rmSync(folder, { recursive: true, force: true }) }
}
test('backs up prior DB rows before replacing, then commits metadata', async () => {
  await withCsv(async file => {
    const pool = fakePool()
    const result = await importEstoquePecas(pool, file)
    assert.equal(result.rows, 1)
    assert.equal(result.backupRows, 1)
    const backup = pool.calls.find(c => c.sql.startsWith('INSERT INTO tb_estoque_pecas_backup'))
    assert.deepEqual(JSON.parse(gunzipSync(backup.args[2])), pool.previous)
    assert.ok(pool.calls.indexOf(backup) < pool.calls.findIndex(c => c.sql.startsWith('TRUNCATE')))
    assert.equal(pool.calls.at(-2).sql, 'COMMIT')
    assert.ok(pool.calls.find(c => c.sql.includes('pg_advisory_xact_lock')))
  })
})
test('rolls back backup, stock and metadata on failed replacement', async () => {
  await withCsv(async file => {
    const pool = fakePool(true)
    await assert.rejects(importEstoquePecas(pool, file), /simulated/)
    assert.equal(pool.calls.at(-2).sql, 'ROLLBACK')
    assert.ok(!pool.calls.some(c => c.sql === 'COMMIT'))
  })
})

test('ignores repeated page headers without losing real stock pieces',()=>{
  const result=parseEstoquePecas(Buffer.from(csv + header + '\n' + csv.split('\n')[1] + '\n'));
  assert.equal(result.rows.length,2);
});
