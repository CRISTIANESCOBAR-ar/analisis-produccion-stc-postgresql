import { defectoSector } from './defectosPareto.js'

export async function copyDefectosTable(displayRows, total, subtitle, label, fecha, Toast) {
  Toast.fire({ icon: 'info', title: 'Generando imagen...', timer: 1500, showConfirmButton: false })
  try {
    const scale = 2
    const FONT        = '11px Verdana, sans-serif'
    const FONT_BOLD   = 'bold 11px Verdana, sans-serif'
    const FONT_SMALL  = '9px Verdana, sans-serif'
    const FONT_MONO   = '10px "Courier New", monospace'
    const ROW_H       = 22
    const HEADER_H    = 26   // una sola línea
    const COL_HDR_H   = 20  // fila de encabezados de columna
    const PAD         = 6   // padding horizontal de celda

    const cols = [
      { label: 'COD',       width: 50,  align: 'center' },
      { label: 'SEC',       width: 38,  align: 'center' },
      { label: 'DEFECTO',   width: 188, align: 'left'   },
      { label: 'PTS/100M²', width: 74,  align: 'right'  },
      { label: 'TOTAL',     width: 80,  align: 'right'  },
      { label: '%',         width: 64,  align: 'right'  },
    ]

    const allRows = [...(displayRows?.visible ?? [])]
    if (displayRows?.otros) allRows.push(displayRows.otros)

    const W = cols.reduce((s, c) => s + c.width, 0)
    const H = HEADER_H + COL_HDR_H + allRows.length * ROW_H + ROW_H  // +ROW_H = footer

    const canvas = document.createElement('canvas')
    canvas.width  = W * scale
    canvas.height = H * scale
    const ctx = canvas.getContext('2d')
    ctx.scale(scale, scale)

    // helpers
    const drawRect = (x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h) }
    const drawBorder = (x, y, w, h) => { ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.5; ctx.strokeRect(x + 0.25, y + 0.25, w - 0.25, h - 0.25) }
    const textAt = (text, x, y, align, font, color) => {
      ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'
      ctx.fillText(String(text ?? ''), x, y)
    }
    const sectorColor = (cod) => {
      const f = String(cod ?? '').trim()[0]
      if (f === '1') return '#2563eb'  // INDI blue-600
      if (f === '2') return '#9333ea'  // HILA purple-600
      if (f === '3') return '#15803d'  // TEJE green-700
      if (f === '4') return '#ea580c'  // ACAB orange-600
      return '#94a3b8'
    }

    // ── Encabezado (una sola línea) ─────────────────────────
    drawRect(0, 0, W, HEADER_H, '#e2e8f0')
    const midY = HEADER_H / 2
    // Segmento 1: "Pts/100m²" en bold
    ctx.font = FONT_BOLD; ctx.textBaseline = 'middle'
    const w1 = ctx.measureText('Pts/100m²').width
    ctx.fillStyle = '#1e293b'; ctx.textAlign = 'left'
    ctx.fillText('Pts/100m²', PAD, midY)
    // Segmento 2: " · <subtitle>" en normal
    const sep = ' · '
    ctx.font = FONT
    const w2 = ctx.measureText(sep + subtitle).width
    ctx.fillStyle = '#64748b'
    ctx.fillText(sep + subtitle, PAD + w1, midY)
    // Segmento 3: " · <metros>" en normal gris claro (alineado a la derecha)
    const metrosText = total?.metros_lin
      ? Number(total.metros_lin).toLocaleString('es-AR', { maximumFractionDigits: 0 }) + ' m'
      : ''
    if (metrosText) {
      const wM = ctx.measureText(sep + metrosText).width
      ctx.fillStyle = '#94a3b8'
      ctx.textAlign = 'left'
      ctx.fillText(sep + metrosText, PAD + w1 + w2, midY)
    }

    // ── Encabezados de columna ───────────────────────────────
    let cx = 0
    const colY = HEADER_H
    drawRect(0, colY, W, COL_HDR_H, '#f8fafc')
    cols.forEach(col => {
      drawBorder(cx, colY, col.width, COL_HDR_H)
      const tx = col.align === 'right' ? cx + col.width - PAD
               : col.align === 'center' ? cx + col.width / 2
               : cx + PAD
      textAt(col.label, tx, colY + COL_HDR_H / 2, col.align, FONT_BOLD.replace('11px', '10px'), '#475569')
      cx += col.width
    })

    // ── Filas de datos ───────────────────────────────────────
    allRows.forEach((row, i) => {
      const ry = HEADER_H + COL_HDR_H + i * ROW_H
      const isOtros = row.cod_def === '—' || String(row.desc_defeito ?? '').startsWith('Otros')
      const rowBg = isOtros ? '#fffbeb'
                 : i % 2 === 0 ? '#ffffff' : '#f8fafc'
      drawRect(0, ry, W, ROW_H, rowBg)

      const sec    = defectoSector(row.cod_def)
      const secClr = sectorColor(row.cod_def)
      const textClr = isOtros ? '#92400e' : '#1e293b'
      const italicPrefix = isOtros ? 'italic ' : ''

      const cells = [
        { v: row.cod_def,  align: 'center', font: FONT_MONO,                                       color: isOtros ? '#d97706' : '#1e293b' },
        { v: sec,          align: 'center', font: italicPrefix + FONT_BOLD.replace('11px','10px'), color: isOtros ? '#d97706' : secClr },
        { v: row.desc_defeito, align: 'left', font: italicPrefix + FONT,                  color: textClr },
        { v: Number(row.pts_100m2).toFixed(2),                                align: 'right', font: FONT, color: textClr },
        { v: Number(row.pts_totales).toLocaleString('es-AR'),                 align: 'right', font: FONT, color: textClr },
        { v: Number(row.porcentaje).toFixed(2) + '%',                         align: 'right', font: FONT, color: isOtros ? '#b45309' : '#475569' },
      ]

      cx = 0
      cells.forEach((cell, ci) => {
        const col = cols[ci]
        drawBorder(cx, ry, col.width, ROW_H)
        const tx = cell.align === 'right'  ? cx + col.width - PAD
                 : cell.align === 'center' ? cx + col.width / 2
                 : cx + PAD
        textAt(cell.v, tx, ry + ROW_H / 2, cell.align, cell.font, cell.color)
        cx += col.width
      })
    })

    // ── Footer total ─────────────────────────────────────────
    const fy = HEADER_H + COL_HDR_H + allRows.length * ROW_H
    drawRect(0, fy, W, ROW_H, '#f1f5f9')
    const footerCells = [
      { v: '',            align: 'center' },
      { v: '',            align: 'center' },
      { v: 'Total',       align: 'left'   },
      { v: Number(total?.pts_100m2 ?? 0).toFixed(2),                       align: 'right' },
      { v: Number(total?.pts_totales ?? 0).toLocaleString('es-AR'),        align: 'right' },
      { v: '100.00%',     align: 'right' },
    ]
    cx = 0
    footerCells.forEach((cell, ci) => {
      const col = cols[ci]
      drawBorder(cx, fy, col.width, ROW_H)
      const tx = cell.align === 'right'  ? cx + col.width - PAD
               : cell.align === 'center' ? cx + col.width / 2
               : cx + PAD
      textAt(cell.v, tx, fy + ROW_H / 2, cell.align, FONT_BOLD, '#1e293b')
      cx += col.width
    })

    // ── Copiar ───────────────────────────────────────────────
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => b ? resolve(b) : reject(new Error('Error creando blob')), 'image/png', 1.0)
    })
    if (navigator.clipboard && navigator.clipboard.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      Toast.fire({ icon: 'success', title: '¡Imagen copiada!', text: 'Pega con Ctrl+V donde quieras' })
    } else {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${label}-${fecha}.png`
      document.body.appendChild(a); a.click()
      document.body.removeChild(a); URL.revokeObjectURL(url)
      Toast.fire({ icon: 'info', title: 'Imagen descargada', text: 'Portapapeles no disponible' })
    }
  } catch (err) {
    console.error('❌ Error copiando defectos:', err)
    Toast.fire({ icon: 'error', title: 'Error al copiar imagen', text: err.message })
  }
}
