import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import request from 'supertest'
import router from './hvi-corrections.mjs'

const sample = { ID: '220176', ITEM: '523044', LOTE: '546', PRODUTOR: 'CARAM', DATA_MOVIMENTO: '10/09/2025', MAT: '0,08', TIPO_MOV: 'NFE' }
function setup(sources = [sample]) {
  const calls = []
  const query = async (sql, values) => {
    calls.push({ sql, values })
    if (sql.includes('information_schema.columns') && sql.includes("table_name = 'tb_calidad_fibra'")) return { rows: Object.keys(sample).map(column_name => ({ column_name })) }
    if (sql.startsWith('SELECT * FROM tb_calidad_fibra')) return { rows: sources }
    if (sql.startsWith('INSERT INTO tb_hvi_local_corrections')) return { rows: [{ id: 1, original_value: values[6], corrected_value: values[7], basis: values[8] }] }
    return { rows: [] }
  }
  const pool = { query, connect: async () => ({ query, release() {} }) }
  const app = express(); app.use(express.json()); app.use('/hvi', router(pool))
  return { app, calls }
}
const body = { sampleId: '220176', sourceDate: '10/09/2025', originalValue: '0,08', correctedValue: '0,80', variable: 'MAT', basis: 'estimated', responsible: 'Responsable HVI', reason: 'Estimación confirmada por laboratorio' }

test('API registra estimación sin actualizar la tabla fuente', async () => {
  const { app, calls } = setup()
  const response = await request(app).post('/hvi').send(body)
  assert.equal(response.status, 200)
  assert.equal(response.body.correction.basis, 'estimated')
  assert.equal(response.body.correction.original_value, '0,08')
  assert.ok(calls.some(c => c.sql === 'COMMIT'))
  assert.ok(!calls.some(c => /UPDATE\s+tb_calidad_fibra/i.test(c.sql)))
})

test('API rechaza fuente ambigua y valor original desactualizado', async () => {
  for (const sources of [[sample, sample], [{ ...sample, MAT: '0,85' }]]) {
    const { app, calls } = setup(sources)
    const response = await request(app).post('/hvi').send(body)
    assert.equal(response.status, 400)
    assert.ok(calls.some(c => c.sql === 'ROLLBACK'))
    assert.ok(!calls.some(c => c.sql.startsWith('INSERT INTO tb_hvi_local_corrections')))
  }
})

test('API rechaza una corrección sin confirmación humana', async () => {
  const { app } = setup()
  const response = await request(app).post('/hvi').send({ ...body, responsible: '', basis: '' })
  assert.equal(response.status, 400)
})
