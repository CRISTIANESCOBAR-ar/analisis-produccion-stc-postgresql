// Speed is read from the assay observation; it is never inferred from card production.
export function manuarSpeed(family, observation) {
  if (!/MANUAR|PASADOR|DRAW FRAME/i.test(String(family ?? ''))) return null
  const match = String(observation ?? '').match(/(-?\d+(?:[.,]\d+)?)\s*m\s*\/\s*min\b/i)
  if (!match) return null
  const speed = Number(match[1].replace(',', '.'))
  return Number.isFinite(speed) && speed > 0 ? speed : null
}
