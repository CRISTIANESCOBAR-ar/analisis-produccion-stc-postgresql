import { scNumber, scText, normalizeSpotPartida } from '../../shared/spotCheck.js'
import { analizarIntervalo, convertirMetrosCrudos, metrosUnicosAfectados, protocoloTramo } from './trazabilidadRevision.mjs'

const numero = value => {
  const n = scNumber(value)
  return Number.isFinite(n) ? n : null
}

export function mapearTramo(row) {
  const metros = numero(row.METRAGEM)
  return {
    partida: scText(row.PARTIDA), pieza: scText(row['PEÇA']), etiqueta: scText(row.ETIQUETA),
    fechaProduccion: scText(row.DAT_PROD), fechaRevision: scText(row.DATA_REVISAO),
    hora: scText(row.HORA), horaFinal: scText(row['HORA PECA FINAL']),
    articulo: scText(row.ARTIGO), nombre: scText(row['NM MERC']), telar: scText(row.TEAR),
    trama: scText(row.TRAMA), calidad: scText(row.QUALIDADE), codigo: scText(row.COD_DE),
    defecto: scText(row.DEFEITO), sector: scText(row.GRP_DEF), status: scText(row['ST IND']), revisor: scText(row['REVISOR FINAL']), empalme: scText(row.EMENDAS), reproceso: scText(row.REPROCESSO),
    metros, requiereMuestras: metros !== null && metros >= 0 ? protocoloTramo(metros).requiereMuestras : null,
    continuidad: 'no_verificada',
  }
}

export function mapearTramos(rows) {
  const mapped = rows.map(mapearTramo)
  const counts = new Map()
  for (const row of mapped) {
    const key = JSON.stringify(row)
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  return mapped.map(row => ({ ...row, posibleDuplicado: counts.get(JSON.stringify(row)) > 1 }))
}

export function normalizarPartida(value) { return normalizeSpotPartida(value) }

export function resumirAfectacion(registros) {
  const candidatos = registros.filter(row => row.requiereMuestras === true)
  const sinMetraje = registros.filter(row => row.requiereMuestras == null).length
  const posiblesDuplicados = candidatos.filter(row => row.posibleDuplicado).length
  const sinIdentidad = candidatos.filter(row => !row.partida || !row.pieza || !row.etiqueta || !row.codigo).length
  const suma = sinMetraje || posiblesDuplicados || sinIdentidad ? null : candidatos.reduce((total, row) => total + row.metros, 0)
  return {
    candidatos: candidatos.length,
    registrosSinMetraje: sinMetraje,
    candidatosConPosibleDuplicado: posiblesDuplicados,
    candidatosSinIdentidad: sinIdentidad,
    sumaLongitudesCandidatas: suma,
    // La base actual no digitaliza los extremos físicos ni prueba cobertura completa.
    metrosUnicos: metrosUnicosAfectados([], {}),
    continuidad: 'no_verificada',
  }
}

// Agrupación administrativa de registros de una partida; no representa una falla física única.
export function resumirMotivosPartida(registros) {
  const motivos = new Map()
  for (const r of registros) {
    const key = JSON.stringify([r.sector, r.codigo, r.defecto])
    if (!motivos.has(key)) motivos.set(key, { sector: r.sector, codigo: r.codigo, defecto: r.defecto, registros: [], etiquetas: new Set() })
    const motivo = motivos.get(key)
    motivo.registros.push(r)
    if (r.etiqueta) motivo.etiquetas.add(r.etiqueta)
  }
  return [...motivos.values()].map(motivo => {
    const filas = motivo.registros
    const incierto = filas.some(r => r.posibleDuplicado || r.metros === null || r.metros < 0 || !r.partida || !r.pieza || !r.etiqueta || !r.codigo)
    return { sector: motivo.sector, codigo: motivo.codigo, defecto: motivo.defecto,
      registros: filas.length, etiquetas: motivo.etiquetas.size,
      longitudRegistrada: incierto ? null : filas.reduce((total, r) => total + r.metros, 0),
      candidatos: filas.filter(r => r.requiereMuestras === true).length,
      continuidad: 'no_verificada', requiereConciliacion: incierto }
  }).sort((a, b) => b.candidatos - a.candidatos || (b.longitudRegistrada ?? -1) - (a.longitudRegistrada ?? -1))
}

export function fechasTexto(fecha) {
  const [year, month, day] = fecha.split('-')
  return [...new Set([fecha, ...[day, String(Number(day))].flatMap(d =>
    [month, String(Number(month))].flatMap(m => [year, year.slice(-2)].map(y => `${d}/${m}/${y}`)))])]
}

export function construirDetalle(partida, calidad, produccion, fichas) {
  const articulos = [...new Set(calidad.map(r => scText(r.ARTIGO)).filter(Boolean))]
  const fichaValores = [...new Set(fichas.map(r => numero(r['ENC.ACAB URD'])).filter(n => n !== null))]
  const encogimiento = articulos.length === 1 && fichas.length > 0 && fichas.every(r => numero(r['ENC.ACAB URD']) !== null) && fichaValores.length === 1 ? fichaValores[0] : null
  const turnos = produccion.map(row => {
    const metros = numero(row.METRAGEM), estiramiento = numero(row['ESTIRAGEM REVISAO'])
    const puntos = numero(row.PONTOS_LIDOS), puntosTeoricos = numero(row['PONTOS_100%'])
    const paradasTrama = numero(row['PARADA TEC TRAMA']), paradasUrdimbre = numero(row['PARADA TEC URDUME'])
    let estimado = null
    if (metros !== null && encogimiento !== null && estiramiento !== null && scText(row.ARTIGO) === articulos[0]) {
      try { estimado = convertirMetrosCrudos(metros, encogimiento, estiramiento) } catch { /* datos incompletos */ }
    }
    return { fecha: scText(row.DT_BASE_PRODUCAO), turno: scText(row.TURNO), maquina: scText(row.MAQUINA),
      inicio: scText(row.DT_INICIO), horaInicio: scText(row.HORA_INICIO), fin: scText(row.DT_FINAL), horaFin: scText(row.HORA_FINAL),
      metros, metrosAjustadosRegistrados: numero(row['METRAGEM ENCOLH']), estiramiento, metrosEstimadosFichaActual: estimado,
      eficiencia: puntos !== null && puntos >= 0 && puntosTeoricos !== null && puntosTeoricos > 0 ? puntos * 100 / puntosTeoricos : null,
      paradasTrama, paradasUrdimbre,
      roturasTrama105: puntos > 0 && paradasTrama !== null && paradasTrama >= 0 ? paradasTrama * 100 / puntos : null,
      roturasUrdimbre105: puntos > 0 && paradasUrdimbre !== null && paradasUrdimbre >= 0 ? paradasUrdimbre * 100 / puntos : null,
      rpm: numero(row['RPM LEITURA']), baseUrdimbre: scText(row['BASE URDUME']) }
  })
  const evaluacion = analizarIntervalo()
  const tramos = mapearTramos(calidad)
  const segunda = tramos.filter(row => row.calidad.toUpperCase().startsWith('SEGUNDA'))
  return { partida, calidad: tramos, turnos, afectacion: resumirAfectacion(segunda), motivosSegunda: resumirMotivosPartida(segunda),
    ficha: { encogimientoActual: encogimiento, vigenciaHistoricaConfirmada: false, valoresDistintos: fichaValores.length },
    trazabilidad: { ...evaluacion, motivos: ['No hay posiciones físicas verificadas ni continuidad demostrada en los datos consultados.'] },
  }
}
