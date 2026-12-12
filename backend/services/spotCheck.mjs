import { scText as text, scNumber as num, normalizeSpotPartida, formatSpotPartida } from '../../shared/spotCheck.js'

const seq = value => String(Number(text(value).slice(-3))).padStart(3, '0')
const fail = message => { const e = new Error(message); e.status = 422; throw e }
function sourceDate(value) {
  const s = text(value)
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})(?:\s|$)/)
  return m ? `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s
}
export function buildSpotSnapshot(partida, quality, defects, stock = []) {
  partida = normalizeSpotPartida(partida)
  if (!quality.length) { const e = new Error('No hay piezas de esta partida en Calidad.'); e.status = 404; throw e }
  const pieces = new Map()
  for (const q of quality) {
    const s = seq(q['PEÇA'])
    if (!/^\d{3}$/.test(s) || Number(s) === 0) fail('Secuencia de pieza inválida en Calidad.')
    const meters = num(q.METRAGEM), width = num(q.LARGURA)
    if (!(meters > 0) || !(width > 0)) fail(`Pieza ${s}: faltan metros o ancho válidos.`)
    let p = pieces.get(s)
    if (!p) {
      p = { seq: s, etiqueta: text(q.ETIQUETA), article: text(q.ARTIGO), name: text(q['NM MERC']), trama: text(q.TRAMA), color: text(q.COR), reviewer: text(q['REVISOR FINAL']), date: sourceDate(q.DAT_PROD), meters: 0, width, firstMeters: 0, qualityPoints: [], defects: [], nuance: '-', emend: '-' }
      pieces.set(s, p)
    }
    if (p.article !== text(q.ARTIGO) || p.reviewer !== text(q['REVISOR FINAL']) || p.etiqueta !== text(q.ETIQUETA)) fail(`Pieza ${s}: artículo, etiqueta o revisor discordantes. Conciliar antes de generar.`)
    if (Math.abs(p.width - width) > .001) fail(`Pieza ${s}: hay distintos anchos.`)
    p.meters += meters
    p.date = [p.date, sourceDate(q.DAT_PROD)].sort().at(-1)
    if (text(q.QUALIDADE).startsWith('PRIMEIRA')) p.firstMeters += meters
    if (num(q.PONTUACAO) !== null) p.qualityPoints.push(num(q.PONTUACAO))
  }
  defects.forEach((d, i) => {
    const s = seq(d.PECA), p = pieces.get(s)
    if (!p) fail(`Defectos sin pieza de Calidad: ${s}.`)
    if (p.article !== text(d.ARTIGO) || p.etiqueta !== text(d.ETIQUETA)) fail(`Pieza ${s}: artículo o etiqueta discordantes en Defectos.`)
    const points = num(d.PONTOS)
    if (points === null || points < 0) fail(`Pieza ${s}: puntos originales pendientes o inválidos.`)
    p.defects.push({ id: `${s}-${i + 1}`, code: text(d.COD_DEF), description: text(d.DESC_DEFEITO), points, sourcePosition: i + 1 })
  })
  for (const p of pieces.values()) {
    p.points = p.defects.reduce((s, d) => s + d.points, 0)
    const zero = p.defects.some(d => Number(d.code) === 0 && d.points === 0)
    const qp = p.qualityPoints.length ? p.qualityPoints.reduce((s, n) => s + n, 0) / p.qualityPoints.length : zero ? 0 : null
    if (qp === null) fail(`Pieza ${p.seq}: puntuación original pendiente.`)
    if (Math.abs(qp - p.points) > .001) fail(`Pieza ${p.seq}: no concilian los puntos de Calidad (${qp}) y Defectos (${p.points}).`)
    delete p.qualityPoints
    p.density = p.points * 10000 / (p.meters * p.width)
    p.defects.reverse() // Operational hypothesis: unwind in reverse reviewer entry order.
    const stocks = stock.filter(s => seq(s.SEQ) === p.seq && text(s.ARTIGO) === p.article)
    p.nuance = [...new Set(stocks.map(s => text(s.NUANCE)).filter(Boolean))].join(' / ') || '-'
    p.emend = [...new Set(stocks.map(s => text(s.EMEND)).filter(Boolean))].join(' / ') || '-'
    p.location = [...new Set(stocks.map(s => text(s.LOCAL)).filter(Boolean))].join(' / ')
  }
  const list = [...pieces.values()].sort((a, b) => a.seq.localeCompare(b.seq))
  const meters = list.reduce((s, p) => s + p.meters, 0), area = list.reduce((s, p) => s + p.meters * p.width / 100, 0), points = list.reduce((s, p) => s + p.points, 0)
  return { schemaVersion: 1, partida, displayPartida: formatSpotPartida(partida), capturedAt: new Date().toISOString(),
    orderBasis: 'reversed-captured-order', orderAssumed: true,
    article: list[0].article, name: list[0].name, color: list[0].color, trama: list[0].trama,
    reviewers: [...new Set(list.map(p => p.reviewer))], pieces: list,
    totals: { meters, area, points, density: points * 100 / area, firstQualityPercent: list.reduce((s, p) => s + p.firstMeters, 0) * 100 / meters } }
}

export async function loadSpotSnapshot(pool, value) {
  const partida = normalizeSpotPartida(value)
  const client = await pool.connect()
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
    const quality = await client.query('SELECT * FROM tb_calidad WHERE btrim("EMP")=$1 AND btrim("PARTIDA")=$2', ['STC', partida])
    // ctid is only a capture order for historical rows, NOT proof of legacy chronology.
    // It is frozen in the snapshot; never used as a persisted identity or live linkage.
    const defects = await client.query('SELECT * FROM tb_defectos WHERE btrim("FILIAL")=$1 AND btrim("PARTIDA")=$2 ORDER BY ctid', ['05', partida])
    const exists = await client.query("SELECT to_regclass('public.tb_estoque_pecas') AS name")
    const stock = exists.rows[0]?.name ? await client.query('SELECT * FROM tb_estoque_pecas WHERE btrim("EMP")=$1 AND right(btrim("PARTIDA"),7)=$2', ['STC', partida]) : { rows: [] }
    const snapshot = buildSpotSnapshot(partida, quality.rows, defects.rows, stock.rows)
    await client.query('COMMIT')
    return snapshot
  } catch (e) { await client.query('ROLLBACK'); throw e }
  finally { client.release() }
}
