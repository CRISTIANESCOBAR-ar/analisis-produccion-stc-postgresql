import { drawRanking, rankingPeriod } from './revisoresRanking.js'
import { loadHilanderiaPdfAssets } from './hilanderiaPdfAssets.js'
import { paretoRows, defectoSector } from './defectosPareto.js'

const numero = value => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : 's/d'
const normalizar = value => String(value ?? '').replace(/[\r\n]+/g, ' ')
const campoCsv = value => {
  const text = normalizar(value)
  const seguro = /^[\s]*[=+\-@\t\r]/.test(text) ? "'" + text : text
  return `"${seguro.replaceAll('"', '""')}"`
}

export function incidenciasCsv(registros) {
  const fields = ['fechaRevision', 'hora', 'partida', 'pieza', 'etiqueta', 'telar', 'articulo', 'codigo', 'defecto', 'metros', 'requiereMuestras', 'continuidad', 'posibleDuplicado']
  return '\ufeff' + [fields.join(';'), ...registros.map(row => fields.map(field => campoCsv(row[field])).join(';'))].join('\r\n')
}

async function crearDocumento(titulo) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  const { regular, bold, logo } = await loadHilanderiaPdfAssets()
  for (const [style, data] of [['normal', regular], ['bold', bold]]) {
    doc.addFileToVFS(`Ubuntu-${style}.ttf`, data)
    doc.addFont(`Ubuntu-${style}.ttf`, 'Ubuntu', style)
  }
  doc.setProperties({ title: titulo, author: 'Santana STC' })
  return { doc, logo, logoWidth: 19 * doc.getImageProperties(logo).width / doc.getImageProperties(logo).height }
}

export async function crearInformeDiarioRevision({ fecha, ranking, incidencias, resumen, afectacion, tramas = 'Todas' }) {
  if (!fecha || !Array.isArray(ranking) || !Array.isArray(incidencias)) throw new Error('Faltan datos para generar el informe.')
  const mes = rankingPeriod(ranking, 'mes'), dia = rankingPeriod(ranking, 'dia')
  if (!mes.rows.length || !dia.rows.length) throw new Error('No hay datos de desempeño para la fecha seleccionada.')
  const { doc, logo, logoWidth } = await crearDocumento(`Revisión diaria ${fecha}`)
  drawRanking(doc, fecha, mes, dia, logo, logoWidth)
  doc.addPage('a4', 'landscape')
  doc.setFont('Ubuntu', 'bold'); doc.setFontSize(17); doc.setTextColor(30, 58, 95)
  doc.text('Revisión diaria · incidencias', 12, 17)
  doc.setFont('Ubuntu', 'normal'); doc.setFontSize(10); doc.setTextColor(71, 85, 105)
  doc.text(`Fecha de revisión ${fecha.split('-').reverse().join('/')} · Borrador para validación`, 12, 25)
  const candidatos = incidencias.filter(row => row.requiereMuestras === true)
  const dudosos = incidencias.filter(row => row.posibleDuplicado).length
  const sinMetros = incidencias.filter(row => row.requiereMuestras == null).length
  const texto = [
    `Revisados ${numero(resumen?.total)} m · Primera ${numero(resumen?.primera)} m · Segunda ${numero(resumen?.segunda)} m · Segunda ${numero(resumen?.porcentajeSegunda)} %`,
    `${incidencias.length} registros de segunda · ${candidatos.length} candidatos ≥40 m · suma registrada ${numero(afectacion?.sumaLongitudesCandidatas)} m`,
    `${dudosos} posibles duplicados de segunda · ${sinMetros} registros de segunda sin metraje válido`,
    'No sumar empalmes como falla continua. Si se confirma continuidad, obtener muestras de inicio y final.',
    'Una falla repartida en registros menores de 40 m puede no aparecer entre los candidatos.',
    'Ubicaciones y turnos afectados pendientes de verificación. No se asignan responsabilidades.',
    `Página 1: fecha de producción, todas las tramas. Página 2: fecha de revisión, ${tramas}.`,
    'La suma de candidatos no es metraje único ni prueba continuidad. Metros únicos pendientes.',
    'Se excluyen retalhos, otras calidades y registros sin fecha de revisión reconocida.',
  ]
  texto.forEach((line, i) => doc.text(line, 12, 30 + i * 5.0))
  doc.setFillColor(235, 241, 247); doc.rect(12, 75, 273, 8, 'F')
  doc.setFont('Ubuntu', 'bold'); doc.setFontSize(9)
  doc.text('Telar', 14, 80); doc.text('Partida', 36, 80); doc.text('Artículo', 67, 80); doc.text('Defecto', 125, 80); doc.text('Metros', 220, 80); doc.text('Estado', 240, 80)
  const visible = candidatos.slice(0, 14)
  doc.setFont('Ubuntu', 'normal')
  if (!visible.length) doc.text('No se registraron tramos de 40 m o más en la selección.', 14, 91)
  visible.forEach((r, i) => {
    const y = 89 + i * 6.3
    const fit = (v, w) => doc.splitTextToSize(normalizar(v) || '—', w)[0]
    doc.text(fit(r.telar, 18), 14, y); doc.text(fit(r.partida, 28), 36, y); doc.text(fit(r.articulo, 55), 67, y)
    doc.text(fit(`${r.codigo || '—'} ${r.defecto || ''}`, 90), 125, y); doc.text(numero(r.metros), 220, y)
    doc.text('Verificar', 240, y)
  })
  doc.setFontSize(9)
  doc.text(`Se muestran ${visible.length} de ${candidatos.length}. El detalle CSV contiene todos los registros de segunda.`, 12, 188)
  doc.text('Uso de revisión · Verificar continuidad, muestras y datos antes de comunicar.', 12, 197)
  return doc
}

export async function crearInformeGerencialRevision({ fecha, informe, puntos, puntosMes }) {
  if (!fecha || !informe || !Array.isArray(informe.articulos)) throw new Error('Faltan datos para generar el informe.')
  const { doc, logo, logoWidth } = await crearDocumento('Informe gerencial de revisión ' + fecha)
  const navy = [30, 51, 77], teal = [14, 116, 144], muted = [71, 85, 105]
  const text = (value, x, y, width, bold = false, size = 8, color = navy) => {
    doc.setFont('Ubuntu', bold ? 'bold' : 'normal'); doc.setFontSize(size)
    doc.setTextColor(...color)
    doc.text(doc.splitTextToSize(normalizar(value), width)[0] || '', x, y)
  }
  const fill = (x, y, w, h, color) => { doc.setFillColor(...color); doc.rect(x, y, w, h, 'F') }
  const grid = (x, y, widths, height, headerHeight, rowHeight, count) => {
    doc.setDrawColor(215, 226, 234); doc.setLineWidth(0.15)
    const width = widths.reduce((sum, w) => sum + w, 0)
    doc.rect(x, y, width, height)
    let col = x
    widths.slice(0, -1).forEach(w => { col += w; doc.line(col, y, col, y + height) })
    for (let i = 0; i <= count; i++) doc.line(x, y + headerHeight + i * rowHeight, x + width, y + headerHeight + i * rowHeight)
  }
  const total = a => typeof a.primera === 'number' && typeof a.segunda === 'number' ? a.primera + a.segunda : null
  const articles = [...informe.articulos].sort((a, b) => (total(b) ?? -Infinity) - (total(a) ?? -Infinity))
  doc.addImage(logo, 'JPEG', 12, 4, logoWidth * 0.52, 9.88, 'santana-logo')
  text('SANTANA STC / REVISIÓN CQ', 38, 7, 175, true, 7, teal)
  text('Calidad y prioridades · ' + fecha.split('-').reverse().join('/') + ' · ' + informe.tramas, 38, 13, 245, true, 13)
  text('Artículos revisados', 12, 20, 273, true, 10, teal)
  fill(12, 21.5, 273, 5, [236, 241, 246])
  fill(12, 62, 273, 5.5, [224, 242, 245])
  grid(12, 21.5, [39, 57, 39, 28, 29, 26, 31, 24], 46, 5, 3.4, 10)
  text('Artículo / color', 12, 25, 38, true); text('Nombre', 51, 25, 54, true); text('Trama', 108, 25, 35, true)
  text('Total m', 147, 25, 23, true); text('Primera m', 175, 25, 24, true); text('1era %', 204, 25, 20, true); text('Pts/100 m²', 230, 25, 25, true); text('Sin pts', 261, 25, 24, true)
  const visible = articles.length > 10 ? articles.slice(0, 9) : articles
  const articleRow = (a, y) => {
    text(a.articulo, 12, y, 38); text(a.nombre || '—', 51, y, 54); text(a.trama || '—', 108, y, 35)
    text(numero(total(a)), 147, y, 23); text(numero(a.primera), 175, y, 24); text(numero(a.primeraPct), 204, y, 20); text(numero(a.pts100), 230, y, 25); text(numero(a.piezasSinPuntos), 261, y, 24)
  }
  visible.forEach((a, i) => articleRow(a, 29 + i * 3.4))
  if (articles.length > 10) {
    const extra = articles.slice(9), complete = extra.every(a => total(a) !== null)
    text('Otros (' + extra.length + ' variantes) · detalle en páginas siguientes', 12, 29 + 9 * 3.4, 125)
    text(complete ? numero(extra.reduce((n, a) => n + total(a), 0)) : 's/d', 147, 29 + 9 * 3.4, 23)
    text(complete ? numero(extra.reduce((n, a) => n + a.primera, 0)) : 's/d', 175, 29 + 9 * 3.4, 24)
    const first = complete ? extra.reduce((n, a) => n + a.primera, 0) : null, meters = complete ? extra.reduce((n, a) => n + total(a), 0) : null
    const bases = extra.every(a => typeof a.basePuntos === 'number' && typeof a.areaPrimera === 'number')
    const area = bases ? extra.reduce((n, a) => n + a.areaPrimera, 0) : 0
    text(meters > 0 ? numero(first * 100 / meters) : 's/d', 204, 29 + 9 * 3.4, 20)
    text(complete && area > 0 ? numero(extra.reduce((n, a) => n + a.basePuntos, 0) * 100 / area) : 's/d', 230, 29 + 9 * 3.4, 25)
    text(numero(extra.reduce((n, a) => n + (a.piezasSinPuntos || 0), 0)), 261, 29 + 9 * 3.4, 24)
  }
  const sum = informe.totalArticulos
  if (sum) { text('Total general · ' + sum.cantidadArticulos + ' artículos', 12, 66, 100, true); text(numero(total(sum)), 147, 66, 23, true); text(numero(sum.primera), 175, 66, 24, true); text(numero(sum.primeraPct), 204, 66, 20, true); text(numero(sum.pts100), 230, 66, 25, true); text(numero(sum.piezasSinPuntos), 261, 66, 24, true) }
  text('Puntos por defecto · primera calidad', 12, 74, 273, true, 10, teal)
  const drawDefects = (data, x, title) => {
    text(title, x, 79, 130, true, 8, teal)
    fill(x, 80.5, 132, 4.5, [236, 241, 246])
    fill(x, 111.6, 132, 5, [224, 242, 245])
    grid(x, 80.5, [87, 22, 23], 36.1, 4.5, 3.8, 7)
    text('Defecto', x + 1, 83.8, 84, true, 7, muted)
    text('Sector', x + 88, 83.8, 20, true, 7, muted)
    text('Pts/100 m²', x + 110, 83.8, 21, true, 7, muted)
    if (!data) { text('Desglose no disponible.', x + 1, 89, 130); return }
    if (!data.rows?.length) { text('Sin puntos registrados.', x + 1, 89, 130); return }
    const result = paretoRows(data.rows, data.total?.pts_totales || 0, data.total?.area_m2 || 0, 6)
    const rows = [...result.visible, ...(result.otros ? [result.otros] : [])]
    rows.forEach((r, i) => { const y = 88 + i * 3.8; text((r.isOtros ? '' : r.cod_def + ' · ') + r.desc_defeito, x + 1, y, 84); text(r.isOtros ? 'Varios' : defectoSector(r.cod_def), x + 88, y, 18); text(numero(Number(r.pts_100m2)), x + 110, y, 21) })
    text('Total', x + 1, 115, 85, true, 8, teal); text(numero(Number(data.total?.pts_100m2)), x + 110, 115, 21, true, 8, teal)
  }
  drawDefects(puntos, 12, 'Día · ' + fecha.split('-').reverse().join('/'))
  drawDefects(puntosMes, 151, 'Acumulado · 01/' + fecha.slice(5, 7) + '/' + fecha.slice(0, 4) + '–' + fecha.split('-').reverse().join('/'))
  text('Prioridades por sector', 12, 123, 273, true, 10, teal)
  const sectors = [...new Set(['HILANDERIA', 'INDIGO', 'TEJEDURIA', 'ACABAMENTO', ...informe.prioridades.map(p => p.sector)])]
  const cases = sectors.flatMap(sector => informe.prioridades.filter(p => p.sector === sector).slice(0, 2).map(p => ({ ...p, sector })))
  cases.slice(0, 8).forEach((p, i) => {
    const x = i % 2 ? 151 : 12, y = 129 + Math.floor(i / 2) * 15
    fill(x, y - 3.3, 132, 13.5, [248, 250, 252])
    doc.setDrawColor(215, 226, 234); doc.setLineWidth(0.15); doc.rect(x, y - 3.3, 132, 13.5)
    text(p.sector + ' · ' + p.codigo + ' ' + p.defecto + ' · ' + numero(p.metros) + ' m', x + 1, y, 130, true, 8, teal)
    const telar = p.sector === 'TEJEDURIA' && p.telares?.[0] ? p.telares[0].label + ' · ' + p.telares[0].diasAnteriores + ' días previos (30 días) · ' : ''
    text(telar + (p.candidatos ? p.candidatos + ' tramos ≥40 m · verificar continuidad' : 'Continuidad no verificada'), x + 1, y + 4, 130, false, 8, p.candidatos ? [174, 82, 8] : muted)
    if (p.tramas?.length) text(p.tramas.map(t => t.trama + ': ' + numero(t.porcentaje) + '%').join(' · ') + ' del metraje por trama', x + 1, y + 8, 130, false, 8, muted)
  })
  text('Puntos por defecto: ancho de revisión. Tramos ≥40 m: candidatos; verificar continuidad y muestras.', 12, 196, 273, false, 7)
  doc.addPage('a4', 'landscape'); let y = 14
  const encabezadoDetalle = () => {
    doc.addImage(logo, 'JPEG', 12, 4, logoWidth * 0.52, 9.88, 'santana-logo')
    text('SANTANA STC / REVISIÓN CQ', 38, 7, 175, true, 7, teal)
    text('Detalle de artículos revisados · ' + fecha.split('-').reverse().join('/'), 38, 13, 245, true, 13)
    fill(12, 18, 273, 6, [236, 241, 246])
    text('Artículo / color', 13, 22, 37, true); text('Nombre', 51, 22, 54, true); text('Trama', 108, 22, 35, true)
    text('Total m', 147, 22, 23, true); text('Primera m', 175, 22, 24, true); text('1era %', 204, 22, 20, true); text('Pts/100 m²', 230, 22, 25, true); text('Sin pts', 261, 22, 24, true)
    y = 28
  }
  encabezadoDetalle()
  if (!articles.length) { text('Sin artículos para la selección.', 13, y, 270); y += 6 }
  for (const a of articles) {
    if (y > 191) { doc.addPage('a4', 'landscape'); encabezadoDetalle() }
    articleRow(a, y)
    doc.setDrawColor(215, 226, 234); doc.setLineWidth(0.15); doc.line(12, y + 1.2, 285, y + 1.2)
    y += 5
  }
  for (const p of cases.slice(8)) {
    if (y > 191) { doc.addPage('a4', 'landscape'); encabezadoDetalle() }
    text([p.sector, p.codigo, p.defecto, numero(p.metros) + ' m', p.candidatos + ' tramos ≥40 m · verificar continuidad'].join(' · '), 12, y, 273); y += 5
  }
  return doc
}

export async function crearFichaTecnicaRevision(detalle) {
  if (!detalle?.partida || !Array.isArray(detalle.calidad) || !Array.isArray(detalle.turnos)) throw new Error('Faltan datos de la partida.')
  const { doc } = await crearDocumento(`Ficha técnica ${detalle.partida}`)
  let y = 14
  function linea(texto, { bold = false, size = 9 } = {}) {
    doc.setFont('Ubuntu', bold ? 'bold' : 'normal'); doc.setFontSize(size)
    const lines = doc.splitTextToSize(normalizar(texto), 270)
    for (const line of lines) {
      if (y > 197) { doc.addPage('a4', 'landscape'); y = 14 }
      doc.text(line, 12, y); y += size >= 14 ? 8 : 5
    }
  }
  linea(`Ficha técnica de incidencia · Partida ${detalle.partida}`, { bold: true, size: 15 })
  const primera = detalle.calidad[0] || {}, produccion = detalle.turnos[0] || {}
  linea(`Artículo: ${primera.articulo || 's/d'} ${primera.nombre || ''} | Telar: ${primera.telar || 's/d'} | Estado: ${primera.status || 's/d'}`)
  linea(`Base urdimbre: ${produccion.baseUrdimbre || 's/d'} | Sector/código indicado en los registros de calidad.`)
  linea('Trazabilidad no válida: no se dispone de posiciones físicas verificadas ni continuidad demostrada.', { bold: true })
  linea('Muestras de inicio y final: requeridas para una falla continua de 40 m o más. Estado de entrega no registrado.')
  linea(`Ficha actual: encogimiento ${detalle.ficha?.encogimientoActual == null ? 'no disponible' : detalle.ficha.encogimientoActual + ' %'} · vigencia histórica no confirmada.`)
  linea('No se asignan posiciones ni turnos afectados. El orden de los registros no demuestra orden físico.')
  if (detalle.afectacion) linea(`${detalle.afectacion.candidatos} registros de 40 m o más. Continuidad y metros únicos afectados pendientes de verificar.`)
  if (detalle.motivosSegunda?.length) {
    y += 2; linea('Motivos registrados de segunda · agrupación sin continuidad demostrada', { bold: true, size: 11 })
    detalle.motivosSegunda.forEach(m => linea(`${m.sector || 's/d'} | ${m.codigo || 's/d'} ${m.defecto || ''} | ${m.registros} registros | ${m.etiquetas} etiquetas | ${numero(m.longitudRegistrada)} m registrados | ${m.candidatos} de 40 m o más${m.requiereConciliacion ? ' | revisar datos o duplicados' : ''}`))
  }
  y += 2; linea('Registros de calidad de toda la partida', { bold: true, size: 11 })
  if (!detalle.calidad.length) linea('Sin registros de calidad.')
  detalle.calidad.forEach(r => linea(`${r.fechaRevision || 's/d'} ${r.hora || ''} | ${r.etiqueta || 's/d'} | ${r.calidad || 's/d'} | ${r.sector || 's/d'} | ${r.codigo || 's/d'} ${r.defecto || ''} | ${numero(r.metros)} m`))
  y += 2; linea('Producción de Tejeduría por turno · contexto, no turnos afectados', { bold: true, size: 11 })
  if (!detalle.turnos.length) linea('Sin registros de Tejeduría.')
  detalle.turnos.forEach(t => linea(`${t.fecha || 's/d'} | turno ${t.turno || 's/d'} | telar ${t.maquina || 's/d'} | crudos ${numero(t.metros)} m | ajustados ${numero(t.metrosAjustadosRegistrados)} m | ficha actual ${numero(t.metrosEstimadosFichaActual)} m | eficiencia ${numero(t.eficiencia)} % | paradas trama/urdimbre ${numero(t.paradasTrama)}/${numero(t.paradasUrdimbre)} | roturas 10⁵ ${numero(t.roturasTrama105)}/${numero(t.roturasUrdimbre105)} | RPM ${numero(t.rpm)}`))
  return doc
}
