// Cálculos puros para Calidad. Las posiciones y la continuidad deben venir
// respaldadas por evidencia externa. Ninguna hora se interpreta aquí como posición.

const numeroFinito = value => typeof value === 'number' && Number.isFinite(value)
const noNegativo = value => numeroFinito(value) && value >= 0
const fechaValida = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function convertirMetrosCrudos(metros, encogimientoPorcentaje, estiramiento) {
  if (!noNegativo(metros) || !noNegativo(encogimientoPorcentaje) || encogimientoPorcentaje >= 100 || !numeroFinito(estiramiento) || estiramiento <= 0) {
    throw new RangeError('Se requieren metros, encogimiento porcentual y estiramiento válidos.')
  }
  return metros * (1 - encogimientoPorcentaje / 100) * estiramiento
}

// Solo se aplica el umbral a un tramo individual, sin sumar piezas empalmadas.
export function protocoloTramo(metros) {
  if (!noNegativo(metros)) throw new RangeError('La longitud del tramo debe ser un número no negativo.')
  return { metros, requiereMuestras: metros >= 40 }
}

// Unir posiciones solo dentro de la misma partida y en la misma unidad.
// La unión evita contar dos veces defectos que se solapan, sin afirmar continuidad.
export function metrosUnicosAfectados(intervalos, evidencia) {
  const motivos = []
  if (evidencia?.posicionesVerificadas !== true) motivos.push('Faltan posiciones físicas verificadas.')
  if (evidencia?.mismaUnidad !== true) motivos.push('No se verificó una unidad longitudinal común.')
  if (evidencia?.sinReprocesosNoConciliados !== true) motivos.push('No se descartaron reprocesos o reordenamientos sin conciliar.')
  if (evidencia?.coberturaCompleta !== true) motivos.push('No se verificó la cobertura de todas las incidencias.')
  if (!Array.isArray(intervalos)) motivos.push('Los intervalos no están disponibles.')
  else if (intervalos.some(t => !t || typeof t.partida !== 'string' || !t.partida.trim() || !noNegativo(t.inicio) || !noNegativo(t.fin) || t.fin <= t.inicio)) {
    motivos.push('Hay intervalos o partidas inválidos.')
  }
  if (motivos.length) return { valido: false, metros: null, motivos }

  const porPartida = new Map()
  for (const tramo of intervalos) {
    const partida = tramo.partida.trim()
    if (!porPartida.has(partida)) porPartida.set(partida, [])
    porPartida.get(partida).push({ inicio: tramo.inicio, fin: tramo.fin })
  }
  let metros = 0
  for (const tramos of porPartida.values()) {
    tramos.sort((a, b) => a.inicio - b.inicio || a.fin - b.fin)
    let actual = null
    for (const tramo of tramos) {
      if (!actual) actual = { ...tramo }
      else if (tramo.inicio <= actual.fin) actual.fin = Math.max(actual.fin, tramo.fin)
      else { metros += actual.fin - actual.inicio; actual = { ...tramo } }
    }
    if (actual) metros += actual.fin - actual.inicio
  }
  return { valido: true, metros, motivos: [] }
}

export function analizarIntervalo({ inicio, fin, sentido, longitudTotal, turnos, evidencia } = {}) {
  const motivos = []
  const pruebas = [
    ['posicionesVerificadas', 'No se verificaron las posiciones del tramo.'],
    ['secuenciaConfiable', 'La secuencia física no está garantizada.'],
    ['sinSimultaneidadAmbigua', 'La simultaneidad o continuidad de revisión no está resuelta.'],
    ['sinReprocesoAlterante', 'El reproceso, corte o reordenamiento no está descartado.'],
    ['recorridoVerificado', 'El recorrido no está verificado.'],
    ['metrajeConsistente', 'El metraje no está conciliado.'],
    ['turnosVerificados', 'Los intervalos de producción no están verificados.'],
  ]
  for (const [clave, mensaje] of pruebas) if (evidencia?.[clave] !== true) motivos.push(mensaje)
  if (!noNegativo(inicio) || !noNegativo(fin) || fin <= inicio) motivos.push('El intervalo de defecto no es válido.')
  if (!['directo', 'invertido'].includes(sentido)) motivos.push('El sentido del recorrido es desconocido.')
  if (sentido === 'invertido' && (!numeroFinito(longitudTotal) || longitudTotal <= 0 || evidencia?.longitudTotalConfiable !== true)) {
    motivos.push('La longitud total necesaria para invertir no es confiable.')
  }
  if (numeroFinito(longitudTotal) && longitudTotal > 0 && noNegativo(fin) && fin > longitudTotal) motivos.push('El tramo excede la longitud total.')
  if (!Array.isArray(turnos) || turnos.length === 0 || turnos.some(t => !t || !fechaValida(t.fecha) || typeof t.turno !== 'string' || !t.turno.trim() || !noNegativo(t.inicio) || !noNegativo(t.fin) || t.fin <= t.inicio)) {
    motivos.push('Los intervalos de turnos no son válidos.')
  } else {
    for (let i = 1; i < turnos.length; i++) {
      if (turnos[i].inicio < turnos[i - 1].fin) {
        motivos.push('Los turnos están desordenados o se superponen.')
        break
      }
    }
  }
  if (motivos.length) return { valido: false, motivos, intervalo: null, turnos: [] }

  const intervalo = sentido === 'invertido'
    ? { inicio: longitudTotal - fin, fin: longitudTotal - inicio }
    : { inicio, fin }
  const afectados = turnos.map(t => ({
    ...t,
    metrosAfectados: Math.max(0, Math.min(intervalo.fin, t.fin) - Math.max(intervalo.inicio, t.inicio)),
  })).filter(t => t.metrosAfectados > 0)
  // Revisar cobertura geométrica evita comparar sumas de decimales binarios.
  let cubiertoHasta = intervalo.inicio
  for (const turno of afectados) {
    if (turno.inicio > cubiertoHasta) break
    cubiertoHasta = Math.max(cubiertoHasta, Math.min(turno.fin, intervalo.fin))
  }
  if (cubiertoHasta < intervalo.fin) {
    return { valido: false, motivos: ['La cobertura de turnos no coincide exactamente con el intervalo; requiere conciliación.'], intervalo: null, turnos: [] }
  }
  return { valido: true, motivos: [], intervalo, turnos: afectados }
}
