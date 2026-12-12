export const HVI_REPORT_COLUMNS = ['ID', 'DATA_MOVIMENTO', 'TIPO_MOV', 'PRODUTOR', 'LOTE', 'SCI', 'MST', 'MIC', 'MAT', 'UHML', 'UI', 'SF', 'STR', 'ELG', 'RD', 'PLUS_B', 'TIPO', 'TrCNT', 'TrAR', 'TRID']

export function hviDateKey(value) {
  const text = String(value || '').trim()
  const match = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s.*)?$/.exec(text)
  if (!match) return null
  const [, day, month, year] = match
  const date = new Date(`${year}-${month}-${day}T12:00:00Z`)
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() === +year && date.getUTCMonth() + 1 === +month && date.getUTCDate() === +day ? `${year}-${month}-${day}` : null
}

export function defaultHviPeriod(report) {
  const end = new Date(new Date(report.checkedAt).getTime() - 3 * 3600000)
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - 89)
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) }
}

export function selectHviNfeRows(report, { from = '', to = '' } = {}) {
  if (!Array.isArray(report.nfeRows)) throw new Error('Este resultado es anterior al informe NFE. Vuelve a importar la tabla de fibra para obtener el detalle completo.')
  if (from && to && from > to) throw new Error('La fecha Desde no puede ser posterior a Hasta.')
  return report.nfeRows.filter(row => {
    if (String(row.values.TIPO_MOV).trim().toUpperCase() !== 'NFE') return false
    const date = hviDateKey(row.values.DATA_MOVIMENTO)
    return (!from && !to) || (date && (!from || date >= from) && (!to || date <= to))
  }).sort((a, b) => (hviDateKey(b.values.DATA_MOVIMENTO) || '').localeCompare(hviDateKey(a.values.DATA_MOVIMENTO) || '') || String(a.values.ID).localeCompare(String(b.values.ID), 'es', { numeric: true }))
}

export function formatHviImportReport(report, options = {}) {
  const rows = selectHviNfeRows(report, options)
  return [
    '*Revisión de datos HVI - ingresos NFE*',
    `Fecha de revisión: ${new Date(report.checkedAt).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}`,
    `Período: ${options.from || 'sin límite inicial'} a ${options.to || 'sin límite final'}.`,
    `${rows.length} registros NFE con valores para verificar.`,
    'Adjunto PDF con la tabla completa, ordenada desde los ingresos más recientes y con las celdas observadas resaltadas.',
    'Por favor verificar en el sistema de origen y corregir si corresponde. Se conservaron los valores originales; los colores indican prioridad de revisión, no calidad del algodón.'
  ].join('\n')
}

const COLORS = { low: [255, 244, 184], medium: [255, 214, 158], high: [255, 194, 194] }

export async function createHviPdf(report, options = {}) {
  const rows = selectHviNfeRows(report, options)
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3', compress: true })
  doc.setProperties({ title: 'Revisión HVI de ingresos NFE', subject: 'Inconsistencias para verificar en origen' })
  const widths = [18, 27, 18, 43, 30, ...Array(15).fill(17.6)]
  const left = 10, bottom = 282
  const medium = Math.round((report.severityFractionOfRange?.medium ?? 0.10) * 100)
  const high = Math.round((report.severityFractionOfRange?.high ?? 0.25) * 100)
  const text = (value, x, y, size = 9, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(25, 30, 38)
    doc.text(Array.isArray(value) ? value : String(value), x, y)
  }
  const header = () => {
    text('Revisión HVI de ingresos NFE', left, 14, 16, true)
    text(`Fecha de revisión: ${new Date(report.checkedAt).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })} | ${rows.length} registros observados | Más recientes primero`, left, 21)
    text(`DATA_MOVIMENTO: ${options.from || 'sin límite inicial'} a ${options.to || 'sin límite final'} | Reglas v${report.ruleVersion}`, left, 27)
    let x = left
    for (const [label, color] of [['Leve', COLORS.low], ['Moderado', COLORS.medium], ['Alto / dato faltante o ilegible', COLORS.high]]) {
      doc.setFillColor(...color); doc.rect(x, 31, 6, 4, 'F'); text(label, x + 8, 34, 8); x += label === 'Moderado' ? 39 : 28
    }
    text(`Desvío fuera del rango / amplitud del rango: leve hasta ${medium}%; moderado hasta ${high}%; alto mayor a ${high}%.`, left, 41, 8)
    text('Rangos orientativos de revisión. No califican la calidad del algodón. * = celda a verificar. Valores originales sin corregir.', left, 46, 8)
    x = left
    HVI_REPORT_COLUMNS.forEach((field, i) => {
      doc.setFillColor(224, 232, 241); doc.setDrawColor(190, 198, 207); doc.rect(x, 50, widths[i], 11, 'FD')
      const label = field === 'PLUS_B' ? '+b' : field === 'DATA_MOVIMENTO' ? ['DATA_', 'MOVIMENTO'] : field === 'TIPO_MOV' ? ['TIPO_', 'MOV'] : field
      text(label, x + 1.5, 54, 7.5, true); x += widths[i]
    })
    return 61
  }
  let y = header()
  for (const row of rows) {
    const cells = HVI_REPORT_COLUMNS.map((field, i) => {
      doc.setFont('helvetica', row.observations[field] ? 'bold' : 'normal'); doc.setFontSize(8.5)
      return doc.splitTextToSize(`${row.values[field] || '-'}${row.observations[field] ? '*' : ''}`, widths[i] - 3)
    })
    const height = Math.max(8, Math.max(...cells.map(c => c.length)) * 3.7 + 3)
    if (y + height > bottom) { doc.addPage(); y = header() }
    let x = left
    HVI_REPORT_COLUMNS.forEach((field, i) => {
      const issue = row.observations[field]
      doc.setFillColor(...(issue ? COLORS[issue.severity] || COLORS.high : [255, 255, 255]))
      doc.setDrawColor(208, 213, 219); doc.rect(x, y, widths[i], height, 'FD')
      text(cells[i], x + 1.5, y + 4.3, 8.5, !!issue); x += widths[i]
    })
    y += height
  }
  if (!rows.length) text('No hay registros NFE observados en el período seleccionado.', left, y + 8, 10)
  if (y + 24 > bottom) { doc.addPage(); y = header() }
  const ranges = Object.entries(report.ranges || {}).map(([field, range]) => `${field === 'PLUS_B' ? '+b' : field}: ${range[0]} a ${range[1]}`).join(' | ')
  doc.setFontSize(8); doc.setFont('helvetica', 'normal')
  doc.text(doc.splitTextToSize(`Rangos de revisión: ${ranges}`, 395), left, y + 8)
  if (report.nfeRows.some(row => !hviDateKey(row.values.DATA_MOVIMENTO))) {
    text('Hay registros sin fecha válida: solo se incluyen al seleccionar todo el historial y se ubican al final.', left, y + 23, 8)
  }
  const total = doc.getNumberOfPages()
  for (let page = 1; page <= total; page++) {
    doc.setPage(page); text(`Ingresos NFE | ${report.csvFile || 'CSV de fibra'}`, left, 291, 8)
    doc.text(`${page} / ${total}`, 410, 291, { align: 'right' })
  }
  return doc
}

export async function downloadHviPdf(report, options) {
  const doc = await createHviPdf(report, options)
  doc.save(`Revision_HVI_NFE_${options.from || 'historico'}_${options.to || 'actual'}.pdf`)
}
