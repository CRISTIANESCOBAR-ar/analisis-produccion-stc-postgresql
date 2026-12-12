export function horaToMins(horaStr) {
  const s = String(horaStr || '').replace(/[^0-9]/g, '').padStart(4, '0').slice(-4)
  const hh = parseInt(s.slice(0, 2))
  const mm = parseInt(s.slice(2, 4))
  if (!isFinite(hh) || !isFinite(mm)) return null
  return hh * 60 + mm
}

export function detectTurno(rawMins) {
  if (rawMins >= 360 && rawMins < 840)  return { turno:'A', turnoStart:360,  turnoLabel:'06:00' }
  if (rawMins >= 840 && rawMins < 1320) return { turno:'B', turnoStart:840,  turnoLabel:'14:00' }
  return                                       { turno:'C', turnoStart:1320, turnoLabel:'22:00' }
}

export function descansoDescuento(tIni, tFin) {
  const BREAK_INI = 690
  const BREAK_FIN = 720
  if (tFin <= BREAK_INI || tIni >= BREAK_FIN) return 0
  return Math.min(tFin, BREAK_FIN) - Math.max(tIni, BREAK_INI)
}

export function procesarPiezas(rawPiezas) {
  // Parse and sort
  const sorted = rawPiezas
    .map(p => ({ ...p, _rawMins: horaToMins(p.Hora) }))
    .filter(p => p._rawMins !== null)
    .sort((a, b) => a._rawMins - b._rawMins)

  if (!sorted.length) return []

  const { turno, turnoStart, turnoLabel } = detectTurno(sorted[0]._rawMins)

  // For turno C (22:00+), pieces crossing midnight get +1440
  const withEffective = sorted.map(p => {
    let eff = p._rawMins
    if (turno === 'C' && p._rawMins < 360) eff += 1440
    return { ...p, _effectiveMins: eff }
  }).sort((a, b) => a._effectiveMins - b._effectiveMins)

  return withEffective.map((p, idx) => {
    const tFin = p._effectiveMins
    const tIni = idx === 0 ? turnoStart : withEffective[idx - 1]._effectiveMins
    const durBruta = Math.max(0, tFin - tIni)
    const descuento = descansoDescuento(tIni, tFin)
    const durNeta = Math.max(1, durBruta - descuento)
    const metragem = Number(p.Metragem) || 0
    const mmin = durNeta > 0 ? +(metragem / durNeta).toFixed(2) : null

    return {
      ...p,
      _turno: turno,
      _turnoStart: turnoStart,
      _turnoLabel: turnoLabel,
      _tIni: tIni,
      _tFin: tFin,
      _durBruta: durBruta,
      _durNeta: durNeta,
      _mmin: mmin
    }
  })
}

export function detectarGapsLargos(piezas) {
  const empty = { esGapLargo: piezas.map(() => false), umbral: Infinity, mediana: 0 }
  if (piezas.length < 4) return empty
  // _durNeta de la pieza i es el tiempo transcurrido desde la pieza i-1
  const durs = piezas.slice(1).map(p => p._durNeta).filter(d => d > 0)
  if (!durs.length) return empty
  const sorted = [...durs].sort((a, b) => a - b)
  const q1 = sorted[Math.floor(sorted.length * 0.25)]
  const q3 = sorted[Math.floor(sorted.length * 0.75)]
  const iqr = q3 - q1
  const mediana = sorted[Math.floor(sorted.length * 0.5)]
  // Umbral: Q3 + 1.5×IQR, mínimo 8 minutos para no disparar en ritmos muy rápidos
  const umbral = Math.max(q3 + 1.5 * iqr, 8)
  const esGapLargo = piezas.map((p, i) => i > 0 && p._durNeta >= umbral)
  return { esGapLargo, umbral, mediana }
}

export function formatHora(hora) {
  if (!hora) return '-'
  const s = String(hora).replace(/[^0-9]/g, '').padStart(4, '0')
  return `${s.slice(0, 2)}:${s.slice(2, 4)}`
}

export function formatPartida(partida) {
  const s = String(partida || '').replace(/\D/g, '')
  if (s.length === 7) return `${s[0]}-${s.slice(1, 5)}.${s.slice(5)}`
  return String(partida || '-')
}

export function formatSecuencia(piezaObj) {
  const val = piezaObj.Peca || piezaObj.PECA || piezaObj['PEÇA'] || piezaObj['PEçA'] || piezaObj.peca || piezaObj['peça'] || piezaObj.Pieza || piezaObj.PIEZA
  if (!val) return '000'
  const str = String(val).trim()
  if (str.length < 3) return str.padStart(3, '0')
  return str.slice(-3)
}

export function formatMinutos(mins) {
  if (mins === null || mins === undefined) return '-'
  // Handle values > 1440 (turno C crossing midnight)
  const normalized = ((Math.round(mins) % 1440) + 1440) % 1440
  const hh = String(Math.floor(normalized / 60)).padStart(2, '0')
  const mm = String(normalized % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

export function getRevisorStats(piezas) {
  if (!piezas.length) return null
  const turno = piezas[0]._turno
  const turnoLabel = piezas[0]._turnoLabel
  const primerPiezaHora = formatHora(piezas[0].Hora)
  const totalMetros = piezas.reduce((s, p) => s + (Number(p.Metragem) || 0), 0)
  const totalPiezas = piezas.length

  // m/min jornada: total metros / (ultimo tFin - turnoStart)
  const turnoStart = piezas[0]._turnoStart
  const lastTFin = piezas[piezas.length - 1]._tFin
  const jornadaMin = Math.max(1, lastTFin - turnoStart)
  const mminJornada = totalMetros / jornadaMin

  // m/min entre piezas: sum of (metros / durNeta) weighted by metros
  const sumMetrosDelta = piezas.filter(p => p._durNeta > 0).reduce((s,p) => s + Number(p.Metragem), 0)
  const sumMinDelta = piezas.filter(p => p._durNeta > 0).reduce((s,p) => s + p._durNeta, 0)
  const mminEntrePiezas = sumMinDelta > 0 ? sumMetrosDelta / sumMinDelta : 0

  return { turno, turnoLabel, primerPiezaHora, totalMetros, totalPiezas, mminJornada, mminEntrePiezas }
}
