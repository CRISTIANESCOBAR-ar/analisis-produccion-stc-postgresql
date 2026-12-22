import test from 'node:test'
import assert from 'node:assert/strict'
import { construirInformeGerencial } from './informeGerencialRevision.mjs'

const row = (overrides = {}) => ({ dia: '2026-10-19', ARTIGO: 'A1', TRAMA: '7/1 OE', PARTIDA: '1', 'PEÇA': '11', ETIQUETA: '1', QUALIDADE: 'PRIMEIRA', METRAGEM: '100', PONTUACAO: '10', ancho_ficha: 150, fichas: 1, TEAR: '5065', ...overrides })
test('compara artículos y telares sin convertir candidatos en fallas continuas', () => {
  const rows = [row(), row({ 'PEÇA': '12', ETIQUETA: '2', QUALIDADE: 'SEGUNDA', METRAGEM: '50', COD_DE: '340', DEFEITO: 'TRAMA MOLE', GRP_DEF: 'TECELAGEM' }), row({ dia: '2026-10-07', PARTIDA: '2', 'PEÇA': '21', QUALIDADE: 'SEGUNDA', COD_DE: '340', DEFEITO: 'TRAMA MOLE', GRP_DEF: 'TECELAGEM' })]
  const report = construirInformeGerencial(rows, '2026-10-19')
  assert.equal(report.articulos[0].primeraPct, 100 * 100 / 150)
  assert.equal(report.articulos[0].pts100, 10 * 100 / 150)
  assert.equal(report.prioridades[0].candidatos, 1)
  assert.equal(report.prioridades[0].continuidad, 'no_verificada')
  assert.equal(report.prioridades[0].telares[0].label, 'Telar 65')
  assert.equal(report.prioridades[0].telares[0].diasAnteriores, 1)
  assert.equal(report.prioridades[0].tramas[0].porcentaje, 100 * 50 / 150)
})
test('advierte puntuación ausente y no suma registros duplicados', () => {
  const a = row({ PONTUACAO: null }), b = row({ 'PEÇA': '12', ETIQUETA: '2', QUALIDADE: 'SEGUNDA', METRAGEM: '40', COD_DE: '221', GRP_DEF: 'FIACAO' })
  const report = construirInformeGerencial([a, b, b], '2026-10-19')
  assert.equal(report.articulos[0].primera, null)
  assert.equal(report.articulos[0].piezasSinPuntos, 1)
  assert.equal(report.prioridades[0].metros, null)
  assert.equal(report.prioridades[0].sector, 'HILANDERIA')
  assert.equal(report.totalArticulos.primera, null)
  assert.equal(report.totalArticulos.pts100, null)
})

test('suma metros y pondera calidad por metraje y puntos por área de primera', () => {
  const rows = [
    row({ ARTIGO: '1234567890A', 'NM MERC': 'ARTÍCULO A', PONTUACAO: '10', METRAGEM: '100', ancho_ficha: 150 }),
    row({ ARTIGO: '1234567890A', 'NM MERC': 'ARTÍCULO A', QUALIDADE: 'SEGUNDA', 'PEÇA': '12', ETIQUETA: '2', METRAGEM: '50' }),
    row({ ARTIGO: '1234567890B', 'NM MERC': 'ARTÍCULO A', 'PEÇA': '13', ETIQUETA: '3', PONTUACAO: '20', METRAGEM: '200', ancho_ficha: 200 }),
  ]
  const result = construirInformeGerencial(rows, '2026-10-19')
  assert.equal(result.articulos[0].nombre, 'ARTÍCULO A')
  assert.equal(result.totalArticulos.cantidadArticulos, 1)
  assert.equal(result.totalArticulos.variantes, 2)
  assert.equal(result.totalArticulos.primera, 300)
  assert.equal(result.totalArticulos.segunda, 50)
  assert.equal(result.totalArticulos.primeraPct, 30000 / 350)
  assert.equal(result.totalArticulos.pts100, 3000 / 550)
})
