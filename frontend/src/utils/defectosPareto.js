export function defectoSector(cod) {
  return ({ 1: 'INDI', 2: 'HILA', 3: 'TEJE', 4: 'ACAB' })[String(cod || '').trim()[0]] || '—'
}

export function paretoRows(rows, totalPts, areaM2, maxVisible = Infinity) {
  if (!rows.length) return { visible: [], otros: null }
  let acum = 0
  let cutIndex = rows.length
  if (totalPts > 0) {
    for (let i = 0; i < rows.length; i++) {
      acum += Number(rows[i].pts_totales) || 0
      if (acum / totalPts >= 0.8) { cutIndex = i + 1; break }
    }
  }
  cutIndex = Math.min(cutIndex, maxVisible)
  const visible = rows.slice(0, cutIndex), hidden = rows.slice(cutIndex)
  if (!hidden.length) return { visible, otros: null }
  const puntos = hidden.reduce((sum, row) => sum + (Number(row.pts_totales) || 0), 0)
  return { visible, otros: { cod_def: '—', desc_defeito: `Otros (${hidden.length})`, pts_totales: puntos, pts_100m2: areaM2 > 0 ? Math.round(puntos * 100 / areaM2 * 100) / 100 : 0, porcentaje: totalPts > 0 ? Math.round(puntos * 100 / totalPts * 100) / 100 : 0, isOtros: true } }
}
