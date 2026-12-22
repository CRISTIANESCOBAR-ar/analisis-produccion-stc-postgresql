import { drawRanking, rankingPeriod } from './revisoresRanking.js'
import { loadHilanderiaPdfAssets } from './hilanderiaPdfAssets.js'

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

export async function crearInformeGerencialRevision({ fecha, ranking, informe, puntos }) {
  if (!fecha || !informe || !Array.isArray(ranking)) throw new Error('Faltan datos para generar el informe.')
  const mes = rankingPeriod(ranking, 'mes'), dia = rankingPeriod(ranking, 'dia')
  if (!mes.rows.length || !dia.rows.length) throw new Error('No hay datos de desempeño para la fecha seleccionada.')
  const { doc, logo, logoWidth } = await crearDocumento(`Informe gerencial de revisión ${fecha}`)
  drawRanking(doc, fecha, mes, dia, logo, logoWidth)
  doc.addPage('a4', 'landscape')
  let y = 14
  const line = (text, bold = false, size = 9) => {
    doc.setFont('Ubuntu', bold ? 'bold' : 'normal'); doc.setFontSize(size)
    for (const s of doc.splitTextToSize(normalizar(text), 270)) {
      if (y > 195) { doc.addPage('a4', 'landscape'); y = 14 }
      doc.text(s, 12, y); y += size >= 14 ? 8 : 5
    }
  }
  line(`Calidad y prioridades · ${fecha.split('-').reverse().join('/')} · ${informe.tramas}`, true, 14)
  line('Fecha operativa DAT_PROD · primera y segunda registradas · cifras preliminares')
  line('Desempeño: todas las tramas. Calidad: trama seleccionada.')
  line('Artículos revisados: artículo | trama | primera m | segunda m | primera % | puntos/100 m²', true)
  for (const a of informe.articulos) line(`${a.articulo} | ${a.trama || 's/d'} | ${numero(a.primera)} | ${numero(a.segunda)} | ${numero(a.primeraPct)} % | ${numero(a.pts100)}${a.piezasSinPuntos ? ` (${a.piezasSinPuntos} piezas sin puntuación)` : ''}`)
  if (!informe.articulos.length) line('Sin artículos para la selección.')
  y += 2; line('Prioridades por sector · longitudes registradas de segunda', true, 11)
  for (const sector of [...new Set(['HILANDERIA', 'INDIGO', 'TEJEDURIA', 'ACABAMENTO', ...informe.prioridades.map(p => p.sector)])]) {
    const cases = informe.prioridades.filter(p => p.sector === sector).slice(0, 2)
    for (const p of cases) {
      const t = p.telares?.[0]
      line(`${sector} · ${p.codigo} ${p.defecto} · ${numero(p.metros)} m · ${p.candidatos} tramos ≥40 m, continuidad sin verificar`, true)
      if (sector === 'TEJEDURIA' && t) line(`${t.label} · ${t.diasAnteriores} días previos con igual código (30 días) · asociación a investigar`)
      if (p.tramas?.length) line(p.tramas.map(t => `${t.trama}: ${numero(t.porcentaje)} %`).join(' · ') + ' del metraje revisado por trama')
    }
  }
  y += 2; line('Puntos por defecto en primera · ancho de revisión', true, 11)
  for (const p of (puntos?.rows || [])) line(`${p.cod_def} ${p.desc_defeito}: ${numero(Number(p.pts_100m2))} puntos/100 m²`)
  if (!puntos) line('Desglose no disponible.')
  line('Los puntos por defecto usan una base de área distinta del indicador de artículo con ancho de ficha.')
  line('Fallas continuas, posiciones y metros únicos requieren verificación. La ficha técnica conserva el detalle.')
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
