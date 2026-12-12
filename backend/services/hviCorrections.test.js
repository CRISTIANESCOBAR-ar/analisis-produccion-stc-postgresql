import test from 'node:test'
import assert from 'node:assert/strict'
import { correctionState, validateCorrectionInput, buildHviEffectiveView } from './hviCorrections.js'

const correction = { active: true, sample_id: '220176', item: '523044', material_lot: '546', producer: 'CARAM', source_date: '10/09/2025', variable: 'MAT', original_value: '0,08', corrected_value: '0,80' }
const source = { ID: '220176', ITEM: '523044', LOTE: '546', PRODUTOR: 'CARAM', TIPO_MOV: 'NFE', DATA_MOVIMENTO: '10/09/2025', MAT: '0,08' }

test('el valor local requiere fundamento, responsable y número plausible', () => {
  const body = { variable: 'MAT', correctedValue: '0,80', sampleId: '220176', sourceDate: '10/09/2025', basis: 'estimated', responsible: 'Laboratorista', reason: 'Criterio confirmado por laboratorio' }
  assert.equal(validateCorrectionInput(body).correctedValue, '0,80')
  for (const change of [{ basis: '' }, { responsible: '' }, { reason: '' }, { correctedValue: '0.80' }, { correctedValue: '0,08' }, { variable: 'PESO' }]) {
    assert.throws(() => validateCorrectionInput({ ...body, ...change }))
  }
})

test('clasifica origen, conflictos, ausencia y retiro sin adivinar valores', () => {
  assert.equal(correctionState(correction, [source]), 'applied')
  assert.equal(correctionState(correction, [{ ...source, MAT: '0,80' }]), 'source_corrected')
  assert.equal(correctionState(correction, [{ ...source, MAT: '0,85' }]), 'conflict')
  assert.equal(correctionState(correction, [source, source]), 'conflict')
  assert.equal(correctionState(correction, [{ ...source, DATA_MOVIMENTO: '11/09/2025' }]), 'conflict')
  assert.equal(correctionState(correction, []), 'missing_source')
  assert.equal(correctionState({ ...correction, active: false }, [source]), 'withdrawn')
})

test('vista efectiva conserva columnas originales y exige identidad y valor original', () => {
  const sql = buildHviEffectiveView(['ID', 'ITEM', 'LOTE', 'PRODUTOR', 'TIPO_MOV', 'DATA_MOVIMENTO', 'MAT', 'RD'])
  assert.match(sql, /coalesce\(overlay.patch ->> 'MAT', f\."MAT"\)/)
  assert.match(sql, /origin.n = 1/)
  assert.match(sql, /origin.source_date = c.source_date/)
  assert.match(sql, /IN \('NFE', 'MIST'\)/)
  assert.match(sql, /c.original_value/)
  assert.doesNotMatch(sql, /UPDATE tb_calidad_fibra/)
})

test('PostgreSQL: propaga por muestra, conserva originales y sobrevive reimportación', { skip: !process.env.HVI_CORRECTIONS_PG_TEST }, async () => {
  const { default: pg } = await import('../node_modules/pg/lib/index.js')
  const client = new pg.Client({ host: process.env.PG_HOST, port: +process.env.PG_PORT, database: process.env.PG_DATABASE, user: process.env.PG_USER, password: process.env.PG_PASSWORD, connectionTimeoutMillis: 5000 })
  await client.connect()
  try {
    await client.query('BEGIN')
    // Solo tablas/vista temporales de esta sesión; las tablas reales no se modifican.
    await client.query(`CREATE TEMP TABLE tb_calidad_fibra ("ID" TEXT, "ITEM" TEXT, "LOTE" TEXT, "PRODUTOR" TEXT, "TIPO_MOV" TEXT, "DATA_MOVIMENTO" TEXT, "MAT" TEXT, "RD" TEXT, "SEQ" TEXT)`)
    await client.query(`CREATE TEMP TABLE tb_hvi_local_corrections (id INTEGER, sample_id TEXT, item TEXT, material_lot TEXT, producer TEXT, source_date TEXT, variable TEXT, original_value TEXT, corrected_value TEXT, active BOOLEAN, basis TEXT, responsible TEXT, reason TEXT)`)
    await client.query(`INSERT INTO tb_hvi_local_corrections VALUES (1,'220176','523044','546','CARAM','10/09/2025','MAT','0,08','0,80',TRUE,'estimated','Laboratorio','Estimación confirmada')`)
    const cols = ['ID', 'ITEM', 'LOTE', 'PRODUTOR', 'TIPO_MOV', 'DATA_MOVIMENTO', 'MAT', 'RD', 'SEQ']
    await client.query(buildHviEffectiveView(cols).replace('CREATE OR REPLACE VIEW', 'CREATE TEMP VIEW'))
    const seed = async () => {
      for (const [id, type, value, seq] of [['220176', 'NFE', '0,08', ''], ['220176', 'MIST', '0,08', '01'], ['220176', 'MIST', '0,08', '02'], ['220176', 'MIST', '0,82', '03'], ['999', 'MIST', '0,08', '04']]) {
        await client.query(`INSERT INTO tb_calidad_fibra (${cols.map(c => '"' + c + '"').join(',')}) VALUES ($1,'523044','546','CARAM',$2,'10/09/2025',$3,'69,00',$4)`, [id, type, value, seq])
      }
    }
    const effective = async () => (await client.query(`SELECT * FROM vw_calidad_fibra_efectiva ORDER BY "ID", "SEQ"`)).rows
    await seed()
    let rows = await effective()
    assert.deepEqual(rows.map(r => r.MAT), ['0,80', '0,80', '0,80', '0,82', '0,08'])
    assert.ok(rows.every(r => r.RD === '69,00'))
    assert.equal(rows[1]._hvi_corrections[0].basis, 'estimated')
    assert.equal((await client.query(`SELECT "MAT" FROM tb_calidad_fibra WHERE "TIPO_MOV"='NFE'`)).rows[0].MAT, '0,08')
    await client.query('ALTER TABLE tb_calidad_fibra ADD COLUMN "EXTRA_CSV" TEXT')
    await client.query(buildHviEffectiveView([...cols, 'EXTRA_CSV'], [...cols, '_hvi_corrections']).replace('CREATE OR REPLACE VIEW', 'CREATE OR REPLACE TEMP VIEW'))
    assert.equal((await effective())[1].MAT, '0,80')
    await client.query('TRUNCATE tb_calidad_fibra'); await seed()
    assert.deepEqual((await effective()).map(r => r.MAT), rows.map(r => r.MAT))
    await client.query(`UPDATE tb_calidad_fibra SET "MAT"='0,80' WHERE "TIPO_MOV"='NFE'`)
    assert.equal((await effective())[1].MAT, '0,80')
    await client.query(`UPDATE tb_calidad_fibra SET "MAT"='0,85' WHERE "TIPO_MOV"='NFE'`)
    assert.equal((await effective())[1].MAT, '0,08')
    await client.query(`UPDATE tb_calidad_fibra SET "MAT"='0,08' WHERE "TIPO_MOV"='NFE'`)
    await client.query(`INSERT INTO tb_calidad_fibra SELECT * FROM tb_calidad_fibra WHERE "TIPO_MOV"='NFE'`)
    assert.equal((await effective()).find(r => r.SEQ === '01').MAT, '0,08')
    await client.query(`DELETE FROM tb_calidad_fibra WHERE "TIPO_MOV"='NFE'`)
    assert.equal((await effective())[0].MAT, '0,08')
    await client.query('TRUNCATE tb_calidad_fibra'); await seed()
    await client.query('UPDATE tb_hvi_local_corrections SET active = FALSE')
    assert.equal((await effective())[1].MAT, '0,08')
  } finally { await client.query('ROLLBACK'); await client.end() }
})
