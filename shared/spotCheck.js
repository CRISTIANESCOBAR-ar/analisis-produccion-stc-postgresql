// Shared by API and cards: a blank finding is pending, never a zero-point finding.
export const scText = value => String(value ?? '').trim()
export function scNumber(value) {
  if (value === null || value === undefined || scText(value) === '') return null
  const s = scText(value)
  const n = Number(s.includes(',') ? s.replaceAll('.', '').replace(',', '.') : s)
  return Number.isFinite(n) ? n : null
}
export function normalizeSpotPartida(value) {
  let s = scText(value).replace(/[-.]/g, '')
  if (!/^\d{1,8}$/.test(s)) throw new Error('Indique una partida numérica de hasta 7 dígitos o su código de stock de 8 dígitos.')
  if (s.length === 8) s = s.slice(1)
  return s.padStart(7, '0')
}
export const formatSpotPartida = p => `${p.slice(0, 1)}-${p.slice(1, 5)}.${p.slice(5)}`
export const findingUsed = d => [d.code, d.description, d.points].some(v => scText(v) !== '')
export const findingValid = d => /^\d{1,3}$/.test(scText(d.code)) && !!scText(d.description) && scNumber(d.points) !== null && scNumber(d.points) >= 0 && !(Number(d.code) === 0 && scNumber(d.points) !== 0)
export function emptySpotDraft(snapshot) {
  return { auditor: '', pieces: Object.fromEntries(snapshot.pieces.map(p => [p.seq, {
    date: '', meters: '', width: '', nuance: '', emend: '', status: 'Pendiente', cleanConfirmed: false,
    observations: '', defects: Array.from({ length: Math.max(10, p.defects.length + 6) }, (_, i) => ({ id: `${p.seq}-${i}`, code: '', description: '', points: '' })),
  }])) }
}
export function spotPieceIssue(piece, auditor = '') {
  const used = piece.defects.filter(findingUsed)
  if (used.some(d => !findingValid(d))) return 'Complete código, descripción y puntos de cada hallazgo.'
  if (piece.status !== 'Completa') return ''
  if (!scText(auditor)) return 'Indique el nombre del auditor antes de completar la pieza.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(piece.date) || !Number.isFinite(Date.parse(piece.date)) || new Date(`${piece.date}T12:00:00Z`).toISOString().slice(0, 10) !== piece.date) return 'Indique una fecha válida para completar la pieza.'
  if (!(scNumber(piece.meters) > 0) || !(scNumber(piece.width) > 0)) return 'Indique metros y ancho mayores que cero.'
  const positives = used.some(d => scNumber(d.points) > 0)
  if (!positives && !piece.cleanConfirmed) return 'Confirme que terminó de revisar la pieza sin penalizaciones.'
  if (positives && piece.cleanConfirmed) return 'La pieza tiene penalizaciones: quite la confirmación de pieza limpia.'
  return ''
}
export function spotPieceMetrics(original, audit, auditor = '') {
  const used = audit.defects.filter(findingUsed)
  const ready = audit.status === 'Completa' && !spotPieceIssue(audit, auditor)
  const points = ready ? used.reduce((s, d) => s + scNumber(d.points), 0) : null
  const area = ready ? scNumber(audit.meters) * scNumber(audit.width) / 100 : null
  return { ready, points, density: ready ? points * 100 / area : null,
    delta: ready ? points - original.points : null,
    // Same denominator and zero convention as the supplied VBA, before conciliation.
    variation: !ready ? null : original.points === 0 ? (points === 0 ? 0 : 'Sin base') : (points - original.points) / original.points * 100,
  }
}
export function validateSpotDraft(snapshot, draft) {
  if (!draft || typeof draft.auditor !== 'string' || draft.auditor.length > 150 || !draft.pieces || Array.isArray(draft.pieces)) throw new Error('Datos de auditoría inválidos.')
  const seqs = snapshot.pieces.map(p => p.seq)
  if (Object.keys(draft.pieces).length !== seqs.length || seqs.some(s => !draft.pieces[s])) throw new Error('Las piezas del borrador no coinciden con la auditoría original.')
  for (const seq of seqs) {
    const p = draft.pieces[seq]
    if (!p || !['Pendiente', 'Completa'].includes(p.status) || typeof p.cleanConfirmed !== 'boolean' || !Array.isArray(p.defects) || p.defects.length > 1000) throw new Error(`Pieza ${seq}: datos inválidos.`)
    for (const k of ['date', 'meters', 'width', 'nuance', 'emend', 'observations']) {
      if (!['string', 'number'].includes(typeof p[k]) || String(p[k]).length > (k === 'observations' ? 4000 : 80)) throw new Error(`Pieza ${seq}: campo ${k} inválido.`)
    }
    const ids = new Set()
    for (const d of p.defects) {
      if (!d || typeof d.id !== 'string' || !d.id || d.id.length > 100 || ids.has(d.id)) throw new Error(`Pieza ${seq}: renglón inválido.`)
      ids.add(d.id)
      for (const k of ['code', 'description', 'points']) {
        if (!['string', 'number'].includes(typeof d[k]) || String(d[k]).length > (k === 'description' ? 500 : 30)) throw new Error(`Pieza ${seq}: hallazgo inválido.`)
      }
      // Incomplete findings are allowed in a pending draft, but not in completed pieces.
      if (scText(d.points) && (scNumber(d.points) === null || scNumber(d.points) < 0)) throw new Error(`Pieza ${seq}: los puntos deben ser números mayores o iguales a cero.`)
    }
    if (p.status === 'Completa') {
      const issue = spotPieceIssue(p, draft.auditor)
      if (issue) throw new Error(`Pieza ${seq}: ${issue}`)
    }
  }
  // Whitelist persisted fields; source data and computed metrics never come from the client.
  return { auditor: draft.auditor, pieces: Object.fromEntries(seqs.map(seq => {
    const p = draft.pieces[seq]
    return [seq, Object.fromEntries(['date', 'meters', 'width', 'nuance', 'emend', 'observations', 'status', 'cleanConfirmed', 'defects'].map(k => [k, k === 'defects' ? p.defects.map(d => ({ id: d.id, code: scText(d.code), description: scText(d.description), points: d.points })) : p[k]]))]
  })) }
}
