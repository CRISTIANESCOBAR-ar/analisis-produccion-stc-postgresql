export const REVISION_FILTERS = Object.freeze({ all: 'Todos los telares', review: 'Con recomendación', high: 'Prioridad alta', insufficient: 'Datos insuficientes en algún indicador' })

export function selectRevisionRows(report, filter = 'all') {
  if (!Object.hasOwn(REVISION_FILTERS, filter)) throw new Error('Filtro de informe inválido.')
  return (report?.rows || []).filter(row => filter === 'all' || filter === 'review' && row.score > 0 || filter === 'high' && row.priority === 'Alta' || filter === 'insufficient' && (!row.sufficientEfficiency || !row.sufficientQuality))
}

const number = (value, decimals = 1) => value == null ? 'Sin datos' : Number(value).toLocaleString('es-AR', { maximumFractionDigits: decimals })
const percent = value => value == null ? 'Sin datos' : number(value) + '%'
const points = value => value == null ? 'Sin referencia' : (Math.round(value * 10) > 0 ? '+' : '') + number(Math.round(value * 10) / 10 || 0) + ' pp'
const date = value => value ? value.slice(8, 10) + '/' + value.slice(5, 7) + '/' + value.slice(0, 4) : 'Sin fecha'
const clean = value => String(value ?? '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/→/g, '>').replace(/\s+/g, ' ').trim()

/** Build from the already applied API snapshot; exporting never requeries or rescales the ranking. */
export async function createTelaresRevisionPdf(report, { filter = 'all' } = {}) {
  const rows = selectRevisionRows(report, filter)
  if (!report?.options || !rows.length) throw new Error('No hay telares para generar el informe con este filtro.')
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  doc.setProperties({ title: 'Telares a revisar', subject: `Análisis al ${report.options.end}`, author: 'Santana STC' })
  const left = 14, right = 283, bottom = 190, width = right - left
  let y = 0
  const text = (value, x, at, size = 10, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(35, 57, 74)
    doc.text(value, x, at, x === right ? { align: 'right' } : {})
  }
  const header = () => {
    text('SANTANA STC / TEJEDURÍA', left, 12, 8, true)
    text('Telares a revisar', left, 22, 18, true)
    text(`Corte: ${date(report.options.end)}. ${REVISION_FILTERS[filter]}.`, right, 14, 9)
    // Right-aligned metadata has its own baseline, avoiding the report title.
    doc.setDrawColor(204, 218, 224); doc.line(left, 26, right, 26)
    y = 34
  }
  const page = () => { doc.addPage(); header() }
  const ensure = height => { if (y + height > bottom) page() }
  const paragraph = (value, { size = 10, bold = false, gap = 3 } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size)
    const lines = doc.splitTextToSize(clean(value), width), lineHeight = size * 0.43
    for (const line of lines) { ensure(lineHeight); text(line, left, y, size, bold); y += lineHeight }
    y += gap
  }
  header()
  paragraph(`Período reciente: ${date(report.options.start)} al ${date(report.options.end)}. Referencia: ${date(report.options.baselineStart)} al ${date(report.options.baselineEnd)}.`)
  const high = rows.filter(r => r.priority === 'Alta').length, recommended = rows.filter(r => r.score > 0).length
  paragraph(`${rows.length} telares incluidos de ${report.rows.length} analizados. ${high} de prioridad alta; ${recommended} con recomendación; ${rows.filter(r => !r.sufficientEfficiency || !r.sufficientQuality).length} con algún indicador insuficiente.`, { bold: true })
  if (report.generatedAt) paragraph(`Captura del análisis: ${new Date(report.generatedAt).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })} (hora Argentina).`, { size: 9 })
  paragraph(`Criterios aplicados: eficiencia ${number(report.options.efficiencyTarget)}%; segunda de tejeduría ${number(report.options.secondLimit)}%; mínimo ${number(report.options.minMeters, 0)} m por indicador y ${report.options.minDays} días medidos para eficiencia. Umbrales orientativos. Todos los telares son del mismo modelo.`, { size: 9 })
  paragraph('La calidad se asigna a la fecha de fin de tejido y solo incluye revisión registrada hasta el corte. Puede estar incompleta. El sector histórico del defecto determina la segunda atribuida a tejeduría; se usa el catálogo si falta el sector. Los días sin datos no equivalen a cero defectos.', { size: 9 })
  const warnings = report.warnings || {}
  paragraph(`Datos excluidos del análisis completo: ${number(warnings.undatedQualityMeters || 0, 0)} m sin fecha de fin de tejido; ${number(warnings.unmappedQuality || 0, 0)} m de calidad sin telar reconocido; ${warnings.unmappedProduction || 0} grupos de producción sin telar reconocido.`, { size: 9 })
  paragraph('Orden: puntaje de prioridad, luego metros de segunda de tejeduría. El puntaje orienta la revisión; no es una probabilidad de falla. El detalle posterior incluye los telares con recomendación dentro del filtro elegido.', { size: 9 })

  const widths = [22, 26, 24, 29, 26, 30, 112]
  const tableHeader = () => {
    ensure(13)
    doc.setFillColor(233, 240, 243); doc.rect(left, y - 4, width, 11, 'F')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8)
    let x = left
    for (const [i, label] of ['Telar / prioridad', 'Eficiencia 7d', 'Cambio 28d', 'Ref. comparable', 'Segunda total', 'Segunda tejeduría', 'Motivo de revisión'].entries()) {
      text(doc.splitTextToSize(label, widths[i] - 4), x + 2, y, 8, true); x += widths[i]
    }
    y += 11
  }
  ensure(30); paragraph('Ranking de telares', { size: 12, bold: true }); tableHeader()
  for (const row of rows) {
    const cells = [
      `${row.label}\n${row.priority}\n${row.score} puntos`,
      `${percent(row.current.efficiency)}\n${number(row.current.meters, 0)} m\n${row.current.efficiencyDays} días medidos${row.sufficientEfficiency ? '' : '\nMuestra insuficiente'}`,
      `${points(row.efficiencyDelta)}\nAntes: ${percent(row.baseline.efficiency)}`,
      `${percent(row.peer.reference)}\n${row.peer.peers} otros telares\n${percent(row.peer.coverage)} comparable`,
      `${percent(row.current.secondPercent)}\n${number(row.current.secondMeters, 0)} / ${number(row.current.reviewed, 0)} m`,
      `${percent(row.current.weavingSecondPercent)}\n${number(row.current.weavingSecondMeters, 0)} m\n${points(row.qualityDelta)}${row.sufficientQuality ? '' : '\nMuestra insuficiente'}`,
      row.reasons.length ? row.reasons.join(' ') : row.priority === 'Sin alerta' ? 'Sin desvíos según los criterios aplicados.' : 'Datos insuficientes para evaluar ambos indicadores.',
    ]
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8)
    const lines = cells.map((cell, i) => cell.split('\n').flatMap(line => doc.splitTextToSize(clean(line), widths[i] - 4)))
    let offset = 0, remaining = Math.max(...lines.map(cell => cell.length))
    const completeHeight = remaining * 3.6 + 5
    if (y + completeHeight > bottom && completeHeight <= 140) { page(); tableHeader() }
    while (remaining > 0) {
      if (bottom - y < 12) { page(); tableHeader() }
      const count = Math.min(remaining, Math.max(1, Math.floor((bottom - y - 5) / 3.6)))
      const height = count * 3.6 + 5
      let x = left
      for (const [i, cell] of lines.entries()) { text(cell.slice(offset, offset + count), x + 2, y + 1, 8); x += widths[i] }
      doc.setDrawColor(223, 232, 237); doc.line(left, y + height - 4, right, y + height - 4)
      y += height; offset += count; remaining -= count
      if (remaining) { page(); tableHeader(); text(`${row.label} (continuación)`, left + 2, y - 2, 7, true) }
    }
  }

  function chart(row, key, label, x, at, chartWidth, color) {
    text(label, x, at, 11, true)
    const daily = row.daily || [], max = Math.ceil(Math.max(key === 'efficiency' ? 100 : 10, ...daily.map(d => d[key] ?? 0)) / 10) * 10
    const x0 = x + 12, y0 = at + 7, w = chartWidth - 16, h = 33
    doc.setFillColor(235, 245, 240); doc.rect(x0 + w * 27.5 / 34, y0, w * 6.5 / 34, h, 'F')
    doc.setDrawColor(202, 216, 224); doc.setLineWidth(0.2); doc.line(x0, y0, x0, y0 + h); doc.line(x0, y0 + h, x0 + w, y0 + h)
    text(`${max}%`, x, y0 + 2, 7); text('0%', x + 4, y0 + h, 7)
    let previous = null
    for (const [index, d] of daily.entries()) {
      const value = d[key]
      if (value == null || !Number.isFinite(Number(value))) { previous = null; continue }
      const cx = x0 + index / Math.max(daily.length - 1, 1) * w, cy = y0 + h - value / max * h
      doc.setDrawColor(...color); doc.setFillColor(...color); doc.setLineWidth(0.4)
      if (previous) doc.line(previous.x, previous.y, cx, cy)
      doc.circle(cx, cy, 0.7, 'F'); previous = { x: cx, y: cy }
    }
    text(date(report.options.baselineStart), x0, y0 + h + 5, 7)
    text(date(report.options.end), x0 + w - 15, y0 + h + 5, 7)
  }
  for (const row of rows.filter(row => row.score > 0)) {
    page()
    paragraph(`${row.label}: prioridad ${row.priority.toLowerCase()}, ${row.score} puntos`, { size: 14, bold: true })
    paragraph(`Eficiencia: ${percent(row.current.efficiency)} (${points(row.efficiencyDelta)}). Segunda total: ${percent(row.current.secondPercent)}. Segunda de tejeduría: ${percent(row.current.weavingSecondPercent)} (${number(row.current.weavingSecondMeters, 0)} m; ${points(row.qualityDelta)}).`, { size: 10 })
    paragraph(`Muestra: ${number(row.current.meters, 0)} m producidos, ${row.current.efficiencyDays} días medidos de eficiencia, ${number(row.current.reviewed, 0)} m revisados. Referencia comparable: ${percent(row.peer.reference)}, ${row.peer.peers} otros telares y ${percent(row.peer.coverage)} comparable. Propia comparable: ${percent(row.peer.efficiency)}.`, { size: 9 })
    if (!row.sufficientEfficiency || !row.sufficientQuality) paragraph(`Muestra insuficiente en: ${[!row.sufficientEfficiency && 'eficiencia', !row.sufficientQuality && 'calidad'].filter(Boolean).join(' y ')}.`, { size: 9, bold: true })
    ensure(60)
    chart(row, 'efficiency', 'Eficiencia diaria', left, y, 129, [33, 103, 95])
    chart(row, 'weavingSecondPercent', 'Segunda de tejeduría diaria', left + 140, y, 129, [184, 95, 38])
    y += 53
    paragraph('Zona sombreada: últimos 7 días. Los días sin datos quedan vacíos. El cambio histórico puede incluir cambios de artículo.', { size: 8 })
    for (const reason of row.reasons) paragraph('- ' + reason, { size: 9, gap: 1 })
    paragraph(`Defectos de segunda (hasta cinco principales): ${(row.defects || []).map(d => `${d.code || 'Sin código'} ${d.description}, ${d.sector}, ${number(d.meters, 0)} m`).join('; ') || 'Sin registros'}.`, { size: 9 })
    paragraph(`Partidas del período: ${(row.partidas || []).join(', ') || 'Sin producción registrada'}. Registros incompletos de eficiencia: ${row.current.missingEfficiency || 0}. Segunda sin sector reconocido: ${number(row.current.unknownSecondMeters || 0, 0)} m.`, { size: 8 })
    paragraph('Acción sugerida: revisar el defecto predominante y los turnos afectados. Confirmar el origen antes de atribuir una causa mecánica al telar.', { size: 9, bold: true })
  }
  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i); doc.setDrawColor(215, 225, 230); doc.line(left, 196, right, 196)
    text(`Santana STC. Corte ${date(report.options.end)}. ${REVISION_FILTERS[filter]}.`, left, 202, 8)
    text(`Página ${i} de ${totalPages}`, right, 202, 8)
  }
  return { doc, filename: `Telares_a_revisar_${report.options.end}_${filter}.pdf`, rowCount: rows.length }
}

export async function downloadTelaresRevisionPdf(report, options) {
  const { doc, filename } = await createTelaresRevisionPdf(report, options)
  await doc.save(filename, { returnPromise: true })
}
