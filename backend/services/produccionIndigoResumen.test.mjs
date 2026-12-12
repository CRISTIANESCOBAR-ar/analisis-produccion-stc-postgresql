import 'dotenv/config'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { buildProduccionIndigoResumenQuery } from './produccionIndigoResumen.mjs'

// Run from backend: INDIGO_TEST_DB=1 node --test services/produccionIndigoResumen.test.mjs
// A session-local temporary table shadows production; fixtures never touch real rows.
test('Índigo: consolidación SQL antes del período', { skip: process.env.INDIGO_TEST_DB !== '1' }, async t => {
  const pool = new pg.Pool({
    host: process.env.PG_HOST || 'localhost', port: process.env.PG_PORT || 5433,
    database: process.env.PG_DATABASE || 'stc_produccion', user: process.env.PG_USER || 'stc_user',
    password: process.env.PG_PASSWORD || 'stc_password_2026'
  })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`CREATE TEMP TABLE tb_produccion (
      "PARTIDA" text, "S" text, "DT_INICIO" text, "HORA_INICIO" text,
      "DT_FINAL" text, "HORA_FINAL" text, "DT_BASE_PRODUCAO" text, "SELETOR" text
    ) ON COMMIT DROP`)
    const run = async (rows, from, to = from) => {
      await client.query('TRUNCATE pg_temp.tb_produccion')
      for (const [id, date, time, endDate = date, endTime = '23:59', status = 'N', selector = 'INDIGO'] of rows) {
        await client.query('INSERT INTO pg_temp.tb_produccion VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
          [id, status, date, time, endDate, endTime, '01/01/2000', selector])
      }
      return (await client.query(buildProduccionIndigoResumenQuery(), [from, to])).rows
    }
    const one = [{ S: 'N', count: 1 }]
    await t.test('un tramo usa DT_INICIO, aunque DT_BASE_PRODUCAO sea otra fecha', async () => {
      assert.deepEqual(await run([['0000123', '27/10/2026', '21:00']], '2026-10-27'), one)
    })
    await t.test('dos turnos 21:00–22:00 y 22:00–22:30 cuentan una partida', async () => {
      assert.deepEqual(await run([
        ['0000123', '27/10/2026', '22:00', '27/10/2026', '22:30'],
        ['0000123', '27/10/2026', '21:00', '27/10/2026', '22:00']
      ], '2026-10-27'), one)
    })
    await t.test('medianoche cuenta únicamente en el día inicial', async () => {
      const rows = [['0000123', '27/10/2026', '23:00', '28/10/2026', '00:00'], ['0000123', '28/10/2026', '00:00']]
      assert.deepEqual(await run(rows, '2026-10-27'), one)
      assert.deepEqual(await run(rows, '2026-10-28'), [])
    })
    await t.test('cruce de mes: el segundo tramo no crea otra partida', async () => {
      const rows = [['0000123', '01/11/2026', '00:00'], ['0000123', '31/10/2026', '23:00', '01/11/2026', '00:00']]
      assert.deepEqual(await run(rows, '2026-10-01', '2026-10-31'), one)
      assert.deepEqual(await run(rows, '2026-11-01', '2026-11-30'), [])
      assert.deepEqual(await run(rows, '2026-11-01'), [])
      assert.deepEqual(await run(rows, '2026-10-31', '2026-11-01'), one)
    })
    await t.test('ceros iniciales y agrupación por S; no rellena identificadores cortos', async () => {
      assert.deepEqual(await run([
        ['0000123', '27/10/2026', '06:00'], ['0000123', '27/10/2026', '07:00'],
        ['0000124', '27/10/2026', '08:00', undefined, undefined, 'P'],
        ['123', '27/10/2026', '09:00']
      ], '2026-10-27'), [{ S: 'N', count: 1 }, { S: 'P', count: 1 }])
    })
    await t.test('nulos/vacíos no se agrupan ni reciben identificadores inventados', async () => {
      assert.deepEqual(await run([[null, '27/10/2026', '06:00'], ['', '27/10/2026', '07:00'], ['   ', '27/10/2026', '08:00']], '2026-10-27'), [])
    })
    await t.test('solo INDIGO; admite fechas ISO y horas con segundos', async () => {
      assert.deepEqual(await run([
        ['0000123', '2026-10-27', '06:00:15'],
        ['0000124', '27/10/2026', '06:00', undefined, undefined, 'N', 'URDIDORA']
      ], '2026-10-27'), one)
    })
    await t.test('inicio desconocido o estados contradictorios excluyen toda la partida', async () => {
      assert.deepEqual(await run([
        ['0000123', '26/10/2026', null], ['0000123', '27/10/2026', '06:00'],
        ['0000124', '27/10/2026', '06:00'], ['0000124', '27/10/2026', '07:00', undefined, undefined, 'P']
      ], '2026-10-27'), [])
    })
  } finally {
    await client.query('ROLLBACK')
    client.release()
    await pool.end()
  }
})
