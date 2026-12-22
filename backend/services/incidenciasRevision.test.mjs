import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import request from 'supertest'
import router from '../routes/incidencias-revision.mjs'
import { construirDetalle, fechasTexto, mapearTramos, normalizarPartida, resumirAfectacion, resumirMotivosPartida } from './incidenciasRevision.mjs'

const raw = (metros, more = {}) => ({ PARTIDA: '0564207', 'PEÇA': '0564207009', ETIQUETA: '123', ARTIGO: 'AI311103G5920', QUALIDADE: 'SEGUNDA', COD_DE: '340', METRAGEM: metros, ...more })

test('conserva tramos, señala umbral y advierte duplicados sin eliminarlos', () => {
  const rows = mapearTramos([raw('39,00'), raw('40,00'), raw('40,00'), raw('incompleto')])
  assert.deepEqual(rows.map(r => r.requiereMuestras), [false, true, true, null])
  assert.deepEqual(rows.map(r => r.posibleDuplicado), [false, true, true, false])
  assert.equal(normalizarPartida('0-5642.07'), '0564207')
  for (const fecha of ['2026-01-02', '02/01/2026', '2/01/2026', '02/1/26', '2/1/26']) assert.ok(fechasTexto('2026-01-02').includes(fecha))
})

test('detalle conserva todos los registros y etiqueta ficha actual como estimación', () => {
  const detail = construirDetalle('0564207', [raw('80,00'), raw('30,00')], [{ ARTIGO: 'AI311103G5920', DT_BASE_PRODUCAO: '12/10/2026', TURNO: 'B', METRAGEM: '219,26', 'METRAGEM ENCOLH': '186,76', 'ESTIRAGEM REVISAO': '1,014' }], [{ 'ENC.ACAB URD': '16,00' }])
  assert.equal(detail.calidad.length, 2)
  assert.equal(detail.trazabilidad.valido, false)
  assert.deepEqual(detail.trazabilidad.turnos, [])
  assert.equal(detail.ficha.vigenciaHistoricaConfirmada, false)
  assert.ok(Math.abs(detail.turnos[0].metrosEstimadosFichaActual - 219.26 * 0.84 * 1.014) < 1e-9)
  assert.equal(construirDetalle('x', [raw('2')], [{ METRAGEM: '20', 'ESTIRAGEM REVISAO': '1,014' }], [{ 'ENC.ACAB URD': '16' }, { 'ENC.ACAB URD': '16,5' }]).turnos[0].metrosEstimadosFichaActual, null)
  assert.equal(construirDetalle('x', [raw('2')], [{ ARTIGO: 'OTRO', METRAGEM: '20', 'ESTIRAGEM REVISAO': '1,014' }], [{ 'ENC.ACAB URD': '16' }]).turnos[0].metrosEstimadosFichaActual, null)
  const contexto = construirDetalle('x', [raw('2')], [{ PONTOS_LIDOS: '500', 'PONTOS_100%': '625', 'PARADA TEC TRAMA': '10', 'PARADA TEC URDUME': '5' }], []).turnos[0]
  assert.equal(contexto.eficiencia, 80)
  assert.equal(contexto.roturasTrama105, 2)
  assert.equal(contexto.roturasUrdimbre105, 1)
})

test('identifica candidatos por tramo sin convertirlos en fallas continuas confirmadas', () => {
  const tramos = mapearTramos([raw('39'), raw('40', { 'PEÇA': '2', ETIQUETA: '2' }), raw('48', { 'PEÇA': '3', ETIQUETA: '3' })])
  const resumen = resumirAfectacion(tramos)
  assert.equal(resumen.candidatos, 2)
  assert.equal(resumen.sumaLongitudesCandidatas, 88)
  assert.equal(resumen.continuidad, 'no_verificada')
  assert.equal(resumen.metrosUnicos.metros, null)
  const repetidos = resumirAfectacion(mapearTramos([raw('40'), raw('40')]))
  assert.equal(repetidos.candidatos, 2)
  assert.equal(repetidos.sumaLongitudesCandidatas, null)
  assert.equal(resumirAfectacion(mapearTramos([raw('40'), raw('no valido')])).sumaLongitudesCandidatas, null)
  assert.equal(resumirAfectacion(mapearTramos([raw('40', { ETIQUETA: '' })])).sumaLongitudesCandidatas, null)
})

test('agrupa motivos como registros, conserva etiquetas y no suma duplicados', () => {
  const filas = mapearTramos([raw('80', { ETIQUETA: '1', GRP_DEF: 'TECELAGEM', DEFEITO: 'TRAMA MOLE' }), raw('30', { ETIQUETA: '2', GRP_DEF: 'TECELAGEM', DEFEITO: 'TRAMA MOLE' }), raw('48', { ETIQUETA: '2', GRP_DEF: 'TECELAGEM', DEFEITO: 'TRAMA MOLE' })])
  const [m] = resumirMotivosPartida(filas)
  assert.deepEqual([m.registros, m.etiquetas, m.longitudRegistrada, m.candidatos], [3, 2, 158, 2])
  assert.equal(m.continuidad, 'no_verificada')
  const [duplicado] = resumirMotivosPartida(mapearTramos([raw('40'), raw('40')]))
  assert.equal(duplicado.longitudRegistrada, null)
  assert.equal(duplicado.requiereConciliacion, true)
})

test('API valida parámetros, usa lectura transaccional y conserva filtros', async () => {
  const queries = []
  const client = { query: async (sql, values) => { queries.push([sql, values]); return { rows: sql.includes('FROM tb_calidad') ? [raw('40')] : [] } }, release() {} }
  const app = express(); app.use('/api', router({ connect: async () => client }))
  assert.equal((await request(app).get('/api/incidencias?fecha=2026-02-30')).status, 400)
  assert.equal((await request(app).get('/api/incidencias?fecha=2026-10-19&tramas=invalid')).status, 400)
  const res = await request(app).get('/api/incidencias?fecha=2026-10-19&tramas=ALG%20100%25')
  assert.equal(res.status, 200)
  assert.equal(res.body.criterioFecha, 'DATA_REVISAO')
  assert.equal(res.body.registros[0].requiereMuestras, true)
  assert.equal(res.body.afectacion.candidatos, 1)
  assert.equal(res.body.afectacion.metrosUnicos.metros, null)
  assert.equal(res.body.resumen.segunda, 40)
  assert.equal(res.body.resumen.porcentajeSegunda, 100)
  assert.match(queries[0][0], /READ ONLY/)
  assert.match(queries.find(([sql]) => sql.includes('FROM tb_calidad'))[0], /btrim\("DATA_REVISAO"\)/)
  assert.equal(queries.find(([sql]) => sql.includes('FROM tb_calidad'))[1][1], 'A')
  assert.equal(queries.at(-1)[0], 'COMMIT')
  assert.equal((await request(app).get('/api/partidas/no-valida')).status, 400)
})

test('no entrega totales si hay duplicados o metraje inválido', async () => {
  const records = [raw('50', { QUALIDADE: 'PRIMEIRA' }), raw('40'), raw('40')]
  const client = { query: async sql => ({ rows: sql.includes('FROM tb_calidad') ? records : [] }), release() {} }
  const app = express(); app.use('/api', router({ connect: async () => client }))
  let res = await request(app).get('/api/incidencias?fecha=2026-10-19')
  assert.equal(res.body.registros.length, 2)
  assert.equal(res.body.resumen.duplicados, 2)
  assert.equal(res.body.resumen.total, null)
  records.splice(2, 1, raw('invalid', { ETIQUETA: 'distinta' }))
  res = await request(app).get('/api/incidencias?fecha=2026-10-19')
  assert.equal(res.body.resumen.incompletos, 1)
  assert.equal(res.body.resumen.total, null)
})
