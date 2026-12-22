import test from 'node:test'
import assert from 'node:assert/strict'
import { analizarIntervalo, convertirMetrosCrudos, metrosUnicosAfectados, protocoloTramo } from './trazabilidadRevision.mjs'

const evidencia = {
  posicionesVerificadas: true, secuenciaConfiable: true, sinSimultaneidadAmbigua: true,
  sinReprocesoAlterante: true, recorridoVerificado: true, metrajeConsistente: true,
  turnosVerificados: true, longitudTotalConfiable: true,
}
const turnos = [
  { fecha: '2026-10-12', turno: 'A', inicio: 532, fin: 719 },
  { fecha: '2026-10-12', turno: 'B', inicio: 719, fin: 905 },
  { fecha: '2026-10-12', turno: 'C', inicio: 905, fin: 1088 },
  { fecha: '2026-10-13', turno: 'A', inicio: 1088, fin: 1284 },
  { fecha: '2026-10-13', turno: 'B', inicio: 1284, fin: 1487 },
  { fecha: '2026-10-13', turno: 'C', inicio: 1487, fin: 1654 },
]
const caso = { inicio: 846, fin: 1494, sentido: 'directo', longitudTotal: 1928, turnos, evidencia }

test('reproduce el ejemplo suministrado cuando todas sus posiciones están verificadas', () => {
  const r = analizarIntervalo(caso)
  assert.equal(r.valido, true)
  assert.deepEqual(r.turnos.map(t => t.metrosAfectados), [59, 183, 196, 203, 7])
  assert.equal(r.turnos.reduce((sum, t) => sum + t.metrosAfectados, 0), 648)
})

test('convierte usando la ficha decimal y el estiramiento sin redondear cada operación', () => {
  assert.ok(Math.abs(convertirMetrosCrudos(2268.89, 16, 1.014) - 1932.5497464) < 1e-9)
  assert.ok(Math.abs(convertirMetrosCrudos(1000, 16.5, 1.014) - 846.69) < 1e-9)
  for (const args of [[1, null, 1], [1, 100, 1], [1, 16, 0], [-1, 16, 1]]) {
    assert.throws(() => convertirMetrosCrudos(...args), RangeError)
  }
})

test('aplica 40 m a cada tramo sin combinar empalmes', () => {
  assert.equal(protocoloTramo(39).requiereMuestras, false)
  assert.equal(protocoloTramo(40).requiereMuestras, true)
  assert.equal(protocoloTramo(30).requiereMuestras, false)
  assert.equal(protocoloTramo(48).requiereMuestras, true)
  assert.throws(() => protocoloTramo(null), RangeError)
})

test('invierte usando la longitud total confiable y respeta límites exactos', () => {
  const r = analizarIntervalo({ ...caso, sentido: 'invertido', turnos: [
    { fecha: '2026-10-12', turno: 'A', inicio: 0, fin: 434 }, { fecha: '2026-10-12', turno: 'B', inicio: 434, fin: 1082 },
    { fecha: '2026-10-12', turno: 'C', inicio: 1082, fin: 1928 },
  ] })
  assert.deepEqual(r.intervalo, { inicio: 434, fin: 1082 })
  assert.deepEqual(r.turnos.map(t => [t.turno, t.metrosAfectados]), [['B', 648]])
  assert.equal(analizarIntervalo({ ...caso, sentido: 'invertido', evidencia: { ...evidencia, longitudTotalConfiable: false } }).valido, false)
})

test('niega asignaciones ante evidencia ausente, simultaneidad o reproceso', () => {
  for (const clave of ['posicionesVerificadas', 'secuenciaConfiable', 'sinSimultaneidadAmbigua', 'sinReprocesoAlterante', 'recorridoVerificado', 'metrajeConsistente', 'turnosVerificados']) {
    const r = analizarIntervalo({ ...caso, evidencia: { ...evidencia, [clave]: false } })
    assert.equal(r.valido, false, clave)
    assert.deepEqual(r.turnos, [])
  }
  assert.equal(analizarIntervalo({ ...caso, sentido: 'desconocido' }).valido, false)
  assert.equal(analizarIntervalo({ ...caso, evidencia: undefined }).valido, false)
})

test('rechaza huecos, solapamientos y límites fuera de la partida', () => {
  for (const list of [
    [{ fecha: '2026-10-12', turno: 'A', inicio: 800, fin: 1000 }, { fecha: '2026-10-12', turno: 'B', inicio: 1001, fin: 1600 }],
    [{ fecha: '2026-10-12', turno: 'A', inicio: 800, fin: 1100 }, { fecha: '2026-10-12', turno: 'B', inicio: 1000, fin: 1600 }],
    [{ fecha: '2026-10-12', turno: 'A', inicio: 1000, fin: 1600 }, { fecha: '2026-10-12', turno: 'B', inicio: 800, fin: 1000 }],
  ]) assert.equal(analizarIntervalo({ ...caso, turnos: list }).valido, false)
  assert.equal(analizarIntervalo({ ...caso, fin: 2000 }).valido, false)
  assert.equal(analizarIntervalo({ ...caso, inicio: 5, fin: 5 }).valido, false)
  assert.equal(analizarIntervalo({ ...caso, turnos: [{ inicio: 0, fin: 1928 }] }).valido, false)
  assert.equal(analizarIntervalo({ ...caso, turnos: [{ fecha: '2026-02-30', turno: 'A', inicio: 0, fin: 1928 }] }).valido, false)
})

test('acepta cobertura decimal continua sin establecer tolerancias arbitrarias', () => {
  const r = analizarIntervalo({ inicio: 0.1, fin: 0.7, sentido: 'directo', evidencia, turnos: [
    { fecha: '2026-10-12', turno: 'A', inicio: 0, fin: 0.3 }, { fecha: '2026-10-12', turno: 'B', inicio: 0.3, fin: 0.7 },
  ] })
  assert.equal(r.valido, true)
})

test('cuenta una sola vez intervalos solapados y conserva partidas separadas', () => {
  const pruebas = { posicionesVerificadas: true, mismaUnidad: true, sinReprocesosNoConciliados: true, coberturaCompleta: true }
  const tramos = [
    { partida: 'A', inicio: 846, fin: 1494 },
    { partida: 'A', inicio: 1000, fin: 1100 },
    { partida: 'A', inicio: 1494, fin: 1500 },
    { partida: 'A', inicio: 846, fin: 1494 },
    { partida: 'B', inicio: 846, fin: 946 },
  ]
  assert.deepEqual(metrosUnicosAfectados(tramos, pruebas), { valido: true, metros: 754, motivos: [] })
  assert.equal(metrosUnicosAfectados([], pruebas).metros, 0)
  for (const clave of Object.keys(pruebas)) assert.equal(metrosUnicosAfectados(tramos, { ...pruebas, [clave]: false }).metros, null)
  assert.equal(metrosUnicosAfectados([{ partida: 'A', inicio: 5, fin: 5 }], pruebas).valido, false)
  assert.equal(metrosUnicosAfectados(null, pruebas).valido, false)
})
