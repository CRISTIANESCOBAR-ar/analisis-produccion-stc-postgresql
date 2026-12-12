import { procesarPiezas, getRevisorStats, formatMinutos } from './revisorData.js'
import { createRevisorShiftChart } from './revisorShiftChart.js'

const number = (value, decimals = 1) => value != null && Number.isFinite(Number(value))
  ? Number(value).toLocaleString('es-AR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : 's/d'

/** A fixed, independent chart per reviewer; the visible modal is never changed. */
export async function createRevisoresPdf({ fecha, revisores, getPiezas, onProgress = () => {}, isCancelled = () => false }) {
  if (!fecha || !revisores?.length) throw new Error('No hay revisores para generar el PDF.')
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  doc.setProperties({ title: `Desempeño de revisores - ${fecha}`, author: 'Santana STC' })
  const checkCancelled = () => { if (isCancelled()) throw new Error('Exportación cancelada.') }
  for (const [index, revisor] of revisores.entries()) {
    checkCancelled()
    onProgress({ current: index + 1, total: revisores.length, revisor: revisor.Revisor })
    // Let the progress indicator paint before fetching and rendering each page.
    await new Promise(resolve => setTimeout(resolve, 0))
    let piezas
    try {
      piezas = procesarPiezas(await getPiezas(fecha, revisor.Revisor) || [])
    } catch (err) {
      throw new Error(`No se pudo cargar el detalle de ${revisor.Revisor}: ${err.message || 'error de conexión'}`)
    }
    checkCancelled()
    if (index) doc.addPage('a4', 'landscape')
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    const left = 10, width = pageWidth - 20
    const text = (value, x, y, size = 9, bold = false, color = [51, 65, 85]) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal')
      doc.setFontSize(size); doc.setTextColor(...color)
      doc.text(Array.isArray(value) ? value : String(value), x, y)
    }
    text('SANTANA STC / REVISIÓN CQ', left, 10, 8, true, [100, 116, 139])
    text(`Fecha: ${fecha.split('-').reverse().join('/')}`, pageWidth - 47, 10, 9)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(17)
    const name = doc.splitTextToSize(String(revisor.Revisor), width)
    // The header has room for two lines, including long reviewer names.
    text(name.slice(0, 2), left, 19, 17, true)
    const cards = [
      ['Metros día', `${number(revisor.Mts_Total, 0)} m`],
      ['Calidad', `${number(revisor.Calidad_Perc)}%`],
      ['Pts/100 m²', number(revisor.Pts_100m2)],
      ['Rollos 1era', number(revisor.Rollos_1era, 0)],
      ['Sin puntos', `${number(revisor.Rollos_Sin_Pts, 0)} / ${number(revisor.Perc_Sin_Pts)}%`]
    ]
    const cardWidth = (width - 4 * 3) / 5
    cards.forEach(([label, value], i) => {
      const x = left + i * (cardWidth + 3)
      doc.setFillColor(248, 250, 252); doc.roundedRect(x, 30, cardWidth, 16, 1.5, 1.5, 'F')
      text(label, x + 3, 35, 8, false, [100, 116, 139])
      text(value, x + 3, 42, 13, true)
    })
    const stats = getRevisorStats(piezas)
    if (stats) {
      const start = piezas[0]._turnoStart
      // Always cover every roll, even when the recorded shift ends late.
      const end = Math.max(start + 480, piezas.at(-1)._tFin + 5)
      text(`Turno ${stats.turno} completo: ${formatMinutos(start)} - ${formatMinutos(end)}  |  1ª pieza: ${stats.primerPiezaHora}  |  ${number(stats.totalMetros, 0)} m  |  ${stats.totalPiezas} piezas`, left, 53, 9, true)
      text(`Velocidad de jornada: ${number(stats.mminJornada)} m/min  |  Velocidad entre piezas: ${number(stats.mminEntrePiezas)} m/min`, left, 59, 9)
      const canvas = document.createElement('canvas')
      canvas.width = 1100; canvas.height = 450
      let chart
      try {
        chart = createRevisorShiftChart({ canvas, piezas, start, end, exportMode: true })
        if (!chart) throw new Error(`No se pudo dibujar el gráfico de ${revisor.Revisor}.`)
        const chartWidth = width, chartHeight = width * 450 / 1100
        doc.addImage(canvas.toDataURL('image/png'), 'PNG', left, 65, chartWidth, chartHeight, undefined, 'FAST')
      } finally { chart?.destroy() }
    } else {
      text('Sin rollos con horario válido para graficar en esta fecha.', left, 90, 12)
    }
    // Text and legend are native PDF content, keeping the summary sharp in print.
    const legend = [
      ['PRIMEIRA', [34, 197, 94], [22, 163, 74]],
      ['PRIMEIRA sin pts', [34, 197, 94], [249, 115, 22]],
      ['SEGUNDA', [249, 115, 22], [234, 88, 12]]
    ]
    let x = left + 2
    for (const [label, fill, border] of legend) {
      doc.setFillColor(...fill); doc.setDrawColor(...border); doc.setLineWidth(0.5)
      doc.circle(x, 184, 1.4, 'FD'); text(label, x + 3, 185, 8); x += 41
    }
    text('Rombo violeta: cambio de partida  |  Sombra ámbar: pausa larga', left + 126, 185, 8)
    text('Etiquetas: velocidad en m/min. En zonas densas se priorizan los puntos destacados.', left, 192, 8)
    text('Velocidad calculada con el tiempo neto entre salidas. La calidad y las pausas influyen en el ritmo.', left, 197, 8, false, [100, 116, 139])
    text(`${index + 1} / ${revisores.length}`, pageWidth - 23, pageHeight - 6, 8)
  }
  checkCancelled()
  return doc
}

export async function downloadRevisoresPdf(options) {
  const doc = await createRevisoresPdf(options)
  await doc.save(`desempeno-revisores-${options.fecha}.pdf`, { returnPromise: true })
  return doc.getNumberOfPages()
}
