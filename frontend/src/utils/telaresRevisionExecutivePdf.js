import { REVISION_FILTERS, selectRevisionRows } from './telaresRevisionPdf.js'

export function selectExecutiveRows(report, filter = 'all') {
  return selectRevisionRows(report, filter).filter(row => row.score > 0)
    .slice().sort((a, b) => b.score - a.score || (b.impactMeters ?? b.current.weavingSecondMeters ?? 0) - (a.impactMeters ?? a.current.weavingSecondMeters ?? 0) || String(a.id).localeCompare(String(b.id), 'es', { numeric: true })).slice(0, 5)
}
const n = (value, digits = 1) => value == null ? 'Sin datos' : Number(value).toLocaleString('es-AR', { maximumFractionDigits: digits })
const pct = value => value == null ? 'Sin datos' : n(value) + '%'
const pp = value => value == null ? 'Sin referencia' : (Math.round(value * 10) > 0 ? '+' : '') + n(Math.round(value * 10) / 10 || 0) + ' pp'
const day = value => value ? value.slice(8, 10) + '/' + value.slice(5, 7) + '/' + value.slice(0, 4) : 'Sin fecha'
const clean = value => String(value ?? '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ').trim()
export function executiveSignals(row, options) {
  return {
    efficiencyLow: row.sufficientEfficiency && row.current.efficiency != null && row.current.efficiency < options.efficiencyTarget,
    efficiencyDrop: row.sufficientEfficiency && row.efficiencyDelta != null && row.efficiencyDelta <= -5,
    qualityHigh: row.sufficientQuality && row.current.weavingSecondPercent != null && row.current.weavingSecondPercent > options.secondLimit,
    qualityRise: row.sufficientQuality && row.qualityDelta != null && row.qualityDelta >= 2,
    peerGap: row.sufficientEfficiency && row.peer?.coverage >= 50 && row.peer.efficiency != null && row.peer.reference != null && row.peer.efficiency <= row.peer.reference - 5,
  }
}
export function executiveReason(row, options) {
  const signal = executiveSignals(row, options)
  const reasons = []
  if (signal.efficiencyLow) reasons.push(row.lowDays >= options.minDays ? 'Baja eficiencia persistente' : 'Eficiencia bajo umbral')
  if (signal.efficiencyDrop) reasons.push('Deterioro de eficiencia')
  if (signal.qualityHigh) reasons.push('Segunda de tejeduría elevada')
  if (signal.qualityRise) reasons.push('Aumento de segunda de tejeduría')
  if (signal.peerGap) reasons.push('Por debajo de telares comparables')
  return reasons.join('; ') || 'Repetición de desvíos: revisar el detalle'
}
export function executiveAction(row, options) {
  const defect = (row.defects || []).find(d => d.sector === 'TEJEDURIA')
  const qualitySignal = row.sufficientQuality && (row.current.weavingSecondPercent > options.secondLimit || row.qualityDelta != null && row.qualityDelta >= 2)
  if (defect && qualitySignal) return `Verificar ${defect.code || 'defecto'}: ${clean(defect.description)} y los turnos afectados.`
  if (row.sufficientEfficiency) return `Revisar paradas de ${row.current.weftStops >= row.current.warpStops ? 'trama' : 'urdimbre'} y ajustes; contrastar los turnos de menor eficiencia.`
  return 'Verificar los defectos registrados y completar la muestra de producción.'
}

/** Fixed layouts: one summary plus one or two chart pages, never over three pages. */
export async function createTelaresExecutivePdf(report, { filter = 'all' } = {}) {
  const rows = selectExecutiveRows(report, filter)
  if (!report?.options || !rows.length) throw new Error('No hay telares con recomendación para el informe ejecutivo con este filtro.')
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  doc.setProperties({ title: 'Prioridades de revisión de telares', subject: `Informe ejecutivo al ${report.options.end}`, author: 'Santana STC' })
  const left = 14, right = 283, width = 269, options = report.options
  const text = (value, x, y, size = 10, bold = false, color = [35, 57, 74], align = 'left') => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color)
    doc.text(String(value), x, y, { align })
  }
  function box(value, x, y, w, maxLines, size = 9, bold = false) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size)
    const lines = doc.splitTextToSize(clean(value), w)
    if (lines.length > maxLines) {
      lines.length = maxLines
      let last = lines[maxLines - 1]
      while (last && doc.getTextWidth(last + '...') > w) last = last.slice(0, -1)
      lines[maxLines - 1] = last + '...'
    }
    for (const [i, line] of lines.entries()) text(line, x, y + i * size * 0.42, size, bold)
  }
  function header(subtitle) {
    text('SANTANA STC / TEJEDURÍA', left, 12, 8, true, [33, 103, 95])
    text('Prioridades de revisión de telares', left, 23, 17, true)
    text(`Corte: ${day(options.end)}`, right, 13, 9, false, undefined, 'right')
    text(subtitle, right, 22, 9, false, undefined, 'right')
    doc.setDrawColor(204, 218, 224); doc.line(left, 27, right, 27)
  }
  header('Informe ejecutivo')
  text(`Últimos 7 días: ${day(options.start)} al ${day(options.end)}. Referencia: ${day(options.baselineStart)} al ${day(options.baselineEnd)}.`, left, 35, 10)
  const candidates = selectRevisionRows(report, filter).filter(row => row.score > 0)
  text(`${rows.length} prioridades seleccionadas entre ${candidates.length} telares con recomendación del filtro. ${report.rows.length} telares analizados en total.`, left, 43, 10, true)
  text(`Filtro: ${REVISION_FILTERS[filter]}. Orden: puntaje; desempate por metros de segunda de tejeduría.`, left, 50, 9)
  box(`Umbrales orientativos: eficiencia ${n(options.efficiencyTarget)}%; segunda de tejeduría ${n(options.secondLimit)}%; mínimo ${n(options.minMeters, 0)} m por indicador y ${options.minDays} días de eficiencia. Todos los telares son del mismo modelo.`, left, 57, width, 2, 9)
  text('Intervenir en este orden', left, 71, 12, true, [33, 103, 95])
  const widths = [22, 24, 28, 31, 78, 86]
  const headers = ['Orden / telar', 'Prioridad', 'Eficiencia 7d', 'Segunda tejeduría', 'Por qué se prioriza', 'Primera revisión sugerida']
  doc.setFillColor(233, 240, 243); doc.rect(left, 76, width, 12, 'F')
  let x = left
  headers.forEach((label, i) => { box(label, x + 2, 81, widths[i] - 4, 2, 8.5, true); x += widths[i] })
  rows.forEach((row, index) => {
    const y = 94 + index * 16
    const values = [`${index + 1}. ${row.label}`, `${row.priority}\n${row.score} puntos`, `${pct(row.current.efficiency)}\n${pp(row.efficiencyDelta)}`, `${pct(row.current.weavingSecondPercent)}\n${n(row.current.weavingSecondMeters, 0)} m`, executiveReason(row, options), executiveAction(row, options)]
    x = left
    values.forEach((value, i) => {
      if (i === 1 || i === 2 || i === 3) value.split('\n').forEach((line, lineIndex) => box(line, x + 2, y + lineIndex * 4, widths[i] - 4, 1, 8.5, lineIndex === 0))
      else box(value, x + 2, y, widths[i] - 4, 3, 8.5, i === 0)
      x += widths[i]
    })
    doc.setDrawColor(222, 232, 237); doc.line(left, y + 12, right, y + 12)
  })
  const insufficient = rows.filter(row => !row.sufficientEfficiency || !row.sufficientQuality)
  box(insufficient.length ? `Muestra insuficiente en algún indicador: ${insufficient.map(row => `${row.label} (${[!row.sufficientEfficiency && 'eficiencia', !row.sufficientQuality && 'calidad'].filter(Boolean).join(' y ')})`).join('; ')}. Se priorizan por la evidencia disponible.` : 'Los telares seleccionados cumplen la muestra mínima en ambos indicadores.', left, 177, width, 2, 8)
  const warnings = report.warnings || {}
  box(`Calidad incompleta hasta el corte; se ubica por fin de tejido. Exclusiones del análisis: ${n(warnings.undatedQualityMeters || 0, 0)} m sin fecha, ${n(warnings.unmappedQuality || 0, 0)} m sin telar y ${warnings.unmappedProduction || 0} grupos de producción sin telar. El puntaje no diagnostica una falla mecánica.`, left, 186, width, 2, 8)

  // Shared scales make the five machines visually comparable. Missing days remain gaps.
  const scales = Object.fromEntries(['efficiency', 'weavingSecondPercent'].map(key => [key, Math.ceil(Math.max(key === 'efficiency' ? 100 : 10, ...rows.flatMap(row => (row.daily || []).map(d => d[key] ?? 0))) / 10) * 10]))
  function chart(row, key, title, x, top, w, h, color) {
    const threshold = key === 'efficiency' ? options.efficiencyTarget : options.secondLimit
    text(`${title}: ${pct(row.current[key])}`, x, top, 8.5, true, color)
    const x0 = x + 11, y0 = top + 4, plotWidth = w - 16, max = scales[key], daily = row.daily || []
    doc.setFillColor(235, 245, 240); doc.rect(x0 + plotWidth * 27.5 / 34, y0, plotWidth * 6.5 / 34, h, 'F')
    doc.setDrawColor(198, 213, 222); doc.setLineWidth(0.2); doc.line(x0, y0, x0, y0 + h); doc.line(x0, y0 + h, x0 + plotWidth, y0 + h)
    text(`${n(max, 0)}%`, x, y0 + 2, 7); text('0%', x + 3, y0 + h, 7)
    const thresholdY = y0 + h - threshold / max * h
    doc.setDrawColor(150, 160, 168); doc.setLineDashPattern([1, 1], 0); doc.line(x0, thresholdY, x0 + plotWidth, thresholdY); doc.setLineDashPattern([], 0)
    let previous = null
    const valuePoints = []
    for (const [index, point] of daily.entries()) {
      const value = point[key]
      if (value == null || !Number.isFinite(Number(value))) { previous = null; continue }
      const px = x0 + index / Math.max(daily.length - 1, 1) * plotWidth, py = y0 + h - value / max * h
      doc.setDrawColor(...color); doc.setFillColor(...color); doc.setLineWidth(0.4)
      if (previous) doc.line(previous.x, previous.y, px, py)
      doc.circle(px, py, 0.6, 'F'); previous = { x: px, y: py }
      if (key === 'weavingSecondPercent') valuePoints.push({ x: px, y: py, label: pct(Number(value)) })
    }
    // Place percentage labels inside the plot, using alternate rows for close
    // dates and zeros. Draw after the series so every label stays readable.
    const placed = []
    for (const point of valuePoints) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5)
      const labelWidth = doc.getTextWidth(point.label) + 1, labelHeight = 2.8
      let position = null
      for (const offsetY of [-2.2, 4, -5.5, 7.3, -8.8, 10.6, -12.1, 13.9]) {
        for (const offsetX of [0, -3, 3, -6, 6]) {
          const cx = Math.max(x0 + labelWidth / 2, Math.min(x0 + plotWidth - labelWidth / 2, point.x + offsetX))
          const baseline = Math.max(y0 + labelHeight, Math.min(y0 + h - 0.5, point.y + offsetY))
          const candidate = { left: cx - labelWidth / 2, top: baseline - labelHeight + 0.4, right: cx + labelWidth / 2, bottom: baseline + 0.4, cx, baseline }
          if (placed.some(other => candidate.left < other.right + 0.4 && candidate.right > other.left - 0.4 && candidate.top < other.bottom + 0.4 && candidate.bottom > other.top - 0.4)) continue
          position = candidate; break
        }
        if (position) break
      }
      // The fixed plot has ample space for the 35 daily values; keep even an
      // unexpected denser source visible rather than silently dropping labels.
      if (!position) {
        const cx = Math.max(x0 + labelWidth / 2, Math.min(x0 + plotWidth - labelWidth / 2, point.x))
        const baseline = Math.max(y0 + labelHeight, Math.min(y0 + h - 0.5, point.y - 2.2))
        position = { left: cx - labelWidth / 2, top: baseline - labelHeight + 0.4, right: cx + labelWidth / 2, bottom: baseline + 0.4, cx, baseline }
      }
      placed.push(position)
      if (Math.abs(position.cx - point.x) > 2 || Math.abs(position.baseline - point.y) > 5) {
        doc.setDrawColor(...color); doc.setLineWidth(0.15)
        doc.line(point.x, point.y, position.cx, position.baseline - 1)
      }
      doc.setFillColor(255, 255, 255); doc.rect(position.left, position.top, labelWidth, labelHeight, 'F')
      text(point.label, position.cx, position.baseline, 6.5, true, color, 'center')
    }
    text(day(options.baselineStart), x0, y0 + h + 4, 7)
    text(day(options.end), x0 + plotWidth, y0 + h + 4, 7, false, undefined, 'right')
  }
  for (let offset = 0; offset < rows.length; offset += 3) {
    doc.addPage(); header('Evidencia para intervenir')
    const group = rows.slice(offset, offset + 3), cardHeight = group.length <= 2 ? 73 : 51
    group.forEach((row, index) => {
      const top = 34 + index * cardHeight, graphHeight = cardHeight - 34
      text(`${offset + index + 1}. ${row.label}`, left, top, 12, true, [33, 103, 95])
      text(`Prioridad ${row.priority.toLowerCase()}, ${row.score} puntos`, right, top, 9, true, undefined, 'right')
      box(`Eficiencia: ${pp(row.efficiencyDelta)}. Segunda tejeduría: ${pp(row.qualityDelta)}. Revisados: ${n(row.current.reviewed, 0)} m. ${!row.sufficientEfficiency || !row.sufficientQuality ? 'Muestra insuficiente en algún indicador.' : 'Muestra suficiente en ambos indicadores.'}`, left, top + 6, width, 1, 8)
      chart(row, 'efficiency', 'Eficiencia diaria', left, top + 12, 129, graphHeight, [33, 103, 95])
      chart(row, 'weavingSecondPercent', 'Segunda de tejeduría diaria', left + 140, top + 12, 129, graphHeight, [184, 95, 38])
      // Recommendations are complete on page one; this is a deliberately brief reminder.
      box(executiveAction(row, options), left, top + cardHeight - 8, width, 1, 8)
      doc.setDrawColor(222, 232, 237); doc.line(left, top + cardHeight - 5, right, top + cardHeight - 5)
    })
    box(`Zona sombreada: últimos 7 días. Línea punteada: umbral de eficiencia ${n(options.efficiencyTarget)}% y segunda ${n(options.secondLimit)}%. Días sin datos: vacíos. El cambio histórico puede incluir cambios de artículo.`, left, 190, width, 1, 7.5)
  }
  const totalPages = doc.getNumberOfPages()
  if (totalPages > 3) throw new Error('El informe ejecutivo excede el límite de tres páginas.')
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page); doc.setDrawColor(204, 218, 224); doc.line(left, 196, right, 196)
    text(`Santana STC. Ejecutivo. Corte ${day(options.end)}. Consultar el informe detallado para ampliar.`, left, 202, 8)
    text(`Página ${page} de ${totalPages}`, right, 202, 8, false, undefined, 'right')
  }
  return { doc, filename: `Telares_prioridades_ejecutivo_${options.end}_${filter}.pdf`, rowCount: rows.length, ids: rows.map(row => row.id) }
}
export async function downloadTelaresExecutivePdf(report, options) {
  const { doc, filename } = await createTelaresExecutivePdf(report, options)
  await doc.save(filename, { returnPromise: true })
}
