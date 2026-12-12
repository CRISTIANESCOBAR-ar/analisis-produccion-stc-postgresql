const number = (value, decimals = 1) => value != null && Number.isFinite(Number(value))
  ? Number(value).toLocaleString('es-AR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  : 's/d'

// Compose the actual visible chart with its identity and summary, including when
// embedded in RevisionCQ (where the identity lives outside the iframe).
export function renderRevisorImage({ chart, revisor, fecha, vista, rango, stats }) {
  if (!chart?.width || !chart?.height || !revisor || !stats) throw new Error('No hay datos del revisor para copiar.')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo crear la imagen.')
  const width = Math.max(1200, Math.min(2000, chart.clientWidth || chart.width))
  const padding = 24
  const font = (size, bold = false) => `${bold ? '600' : '400'} ${size}px Verdana, sans-serif`
  const wrap = (text, size) => {
    ctx.font = font(size)
    const lines = []
    let line = ''
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > width - padding * 2) { lines.push(line); line = word }
      else line = next
    }
    if (line) lines.push(line)
    return lines
  }
  const title = wrap(`Desempeño de ${revisor.Revisor}`, 22)
  const metrics = wrap([
    `Metros día: ${number(revisor.Mts_Total, 0)} m`,
    `Calidad: ${number(revisor.Calidad_Perc)}%`,
    `Pts/100 m²: ${number(revisor.Pts_100m2)}`,
    `Rollos 1era: ${number(revisor.Rollos_1era, 0)}`,
    `Sin puntos: ${number(revisor.Rollos_Sin_Pts, 0)} / ${number(revisor.Perc_Sin_Pts)}%`
  ].join('   ·   '), 13)
  const shift = wrap([
    `Resumen del turno ${stats.turno} (inicio ${stats.turnoLabel})`,
    `1ª pieza: ${stats.primerPiezaHora}`, `Total: ${number(stats.totalMetros, 0)} m`,
    `Piezas: ${stats.totalPiezas}`, `m/min jornada: ${number(stats.mminJornada)}`,
    `m/min entre piezas: ${number(stats.mminEntrePiezas)}`
  ].join('   ·   '), 13)
  const chartTop = 100 + title.length * 28 + (metrics.length + shift.length) * 22
  const chartHeight = (width - padding * 2) * chart.height / chart.width
  const footer = wrap('PRIMEIRA: verde · PRIMEIRA sin pts: borde naranja · SEGUNDA: naranja · Cambio de partida: rombo violeta · Pausa larga: borde ámbar y zona sombreada', 12)
  const note = wrap('Eje X: hora real de salida. Velocidad calculada con el tiempo neto entre salidas. Los indicadores del resumen corresponden al turno completo.', 12)
  const height = Math.ceil(chartTop + chartHeight + 30 + (footer.length + note.length) * 20 + padding)
  const scale = Math.min(2, Math.sqrt(24000000 / (width * height)))
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  ctx.scale(scale, scale)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  const text = (value, x, y, size = 13, bold = false, color = '#334155') => {
    ctx.font = font(size, bold); ctx.fillStyle = color; ctx.fillText(value, x, y)
  }
  text('SANTANA STC · REVISIÓN CQ', padding, 30, 12, true, '#64748b')
  let y = 62
  for (const line of title) { text(line, padding, y, 22, true); y += 28 }
  text(`Fecha: ${fecha.split('-').reverse().join('/')} · Vista: ${vista} · Horario visible: ${rango}`, padding, y + 2)
  y += 30
  for (const line of metrics) { text(line, padding, y); y += 22 }
  y += 4
  for (const line of shift) { text(line, padding, y); y += 22 }
  ctx.drawImage(chart, padding, chartTop, width - padding * 2, chartHeight)
  y = chartTop + chartHeight + 24
  for (const line of [...footer, ...note]) { text(line, padding, y, 12, false, '#64748b'); y += 20 }
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob?.size) resolve(blob)
    else reject(new Error('No se pudo generar el PNG del revisor.'))
  }, 'image/png'))
}
