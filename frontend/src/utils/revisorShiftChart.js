import { Chart, registerables } from 'chart.js'
import { formatRevisorSpeed, layoutRevisorShiftLabels } from './revisorShiftLabels.js'
import { detectarGapsLargos, formatHora, formatPartida, formatSecuencia, formatMinutos } from './revisorData.js'

Chart.register(...registerables)

export function createRevisorShiftChart({ canvas, piezas, start, end, hourMode = false, exportMode = false }) {
  if (!piezas.length || !canvas) return null
  const BREAK_INI = 690
  const BREAK_FIN = 720

  // Detectar cambio de partida para el gráfico cronológico
  const cambioPart = piezas.map((p, i) => i > 0 && String(p.Partida) !== String(piezas[i - 1].Partida))
  const { esGapLargo: esGapLargoCrono, umbral: gapUmbralCrono, mediana: gapMedianaCrono } = detectarGapsLargos(piezas)

  const pointColors = piezas.map((p) => {
    // El fill siempre refleja la calidad de la pieza: VERDE=PRIMEIRA, NARANJA=SEGUNDA.
    // La pausa larga se comunica por el borde, la zona sombreada y el tooltip; no cambia el fill.
    const isFirst = String(p.Qualidade || '').toUpperCase().includes('PRIMEIRA')
    return isFirst ? 'rgba(34,197,94,0.9)' : 'rgba(249,115,22,0.9)'
  })
  const pointBorders = piezas.map((p, i) => {
    if (cambioPart[i]) return 'rgba(168,85,247,0.9)'  // violeta = cambio de partida
    if (esGapLargoCrono[i]) return 'rgb(217,119,6)'   // ámbar = viene después de pausa larga
    const isFirst = String(p.Qualidade || '').toUpperCase().includes('PRIMEIRA')
    const hasPts = p.Pontuacao != null && Number(p.Pontuacao) !== 0
    if (isFirst && !hasPts) return 'rgba(249,115,22,0.85)'  // naranja = PRIMEIRA sin puntos informados
    return isFirst ? 'rgb(22,163,74)' : 'rgb(234,88,12)'
  })
  const pointRadii = piezas.map((p, i) => {
    if (esGapLargoCrono[i] || cambioPart[i]) return 9
    const isFirst = String(p.Qualidade || '').toUpperCase().includes('PRIMEIRA')
    const hasPts = p.Pontuacao != null && Number(p.Pontuacao) !== 0
    return isFirst && !hasPts ? 9 : 6
  })
  const pointBorderWidths = piezas.map((p, i) => {
    if (esGapLargoCrono[i] || cambioPart[i]) return 3
    const isFirst = String(p.Qualidade || '').toUpperCase().includes('PRIMEIRA')
    const hasPts = p.Pontuacao != null && Number(p.Pontuacao) !== 0
    return isFirst && !hasPts ? 3.5 : 1.5
  })
  const pointStyles = piezas.map((p, i) => cambioPart[i] ? 'rectRot' : 'circle')

  const ctx = canvas.getContext('2d')

  const breakZonePlugin = {
    id: 'cronBreakZone',
    beforeDraw(chart) {
      const { ctx: c, scales } = chart
      const xScale = scales.xTime
      const yScale = scales.yMetros
      if (!xScale || !yScale) return
      // Zona descanso (almuerzo)
      const x1 = xScale.getPixelForValue(BREAK_INI)
      const x2 = xScale.getPixelForValue(BREAK_FIN)
      if (x2 >= xScale.left && x1 <= xScale.right) {
        const y1 = yScale.top ; const y2 = yScale.bottom
        c.save()
        c.fillStyle = 'rgba(148,163,184,0.18)'
        c.fillRect(Math.max(x1, xScale.left), y1, Math.min(x2, xScale.right) - Math.max(x1, xScale.left), y2 - y1)
        if (x1 >= xScale.left) {
          c.fillStyle = 'rgba(100,116,139,0.6)'
          c.font = '9px sans-serif'
          c.fillText(exportMode ? 'Descanso' : '⏸', x1 + 3, y1 + 12)
        }
        c.restore()
      }
      // Zonas de pausa larga
      c.save()
      for (let i = 1; i < piezas.length; i++) {
        if (!esGapLargoCrono[i]) continue
        const prev = piezas[i - 1]._effectiveMins
        const curr = piezas[i]._effectiveMins
        if (curr < start || prev > end) continue
        const gx1 = xScale.getPixelForValue(Math.max(prev, start))
        const gx2 = xScale.getPixelForValue(Math.min(curr, end))
        if (gx2 <= gx1) continue
        const gy1 = yScale.top ; const gy2 = yScale.bottom
        c.fillStyle = 'rgba(245,158,11,0.10)'
        c.fillRect(gx1, gy1, gx2 - gx1, gy2 - gy1)
        // Franja izquierda del gap
        c.fillStyle = 'rgba(245,158,11,0.50)'
        c.fillRect(gx1, gy1, 2, gy2 - gy1)
        // Label de duración
        const durGap = piezas[i]._durNeta
        c.fillStyle = 'rgba(180,83,9,0.85)'
        c.font = 'bold 9px Verdana, sans-serif'
        c.textAlign = 'center'
        c.fillText(exportMode ? `${durGap} min` : `⏱ ${durGap}'`, (gx1 + gx2) / 2, gy1 + 13)
      }
      c.restore()
    }
  }

  const pointLabelsPlugin = {
    id: 'cronPointLabels',
    afterDatasetsDraw(chart) {
      const { ctx: c, scales } = chart
      const xScale = scales.xTime
      const yScale = scales.yMetros
      if (!xScale || !yScale) return

      if (!hourMode) {
        c.save()
        c.font = exportMode ? '600 13px Verdana, Ubuntu, sans-serif' : '600 11px Verdana, Ubuntu, sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        const points = piezas.flatMap((p, index) => {
          if (p._effectiveMins < start || p._effectiveMins > end) return []
          const text = formatRevisorSpeed(p._mmin)
          const isFirst = String(p.Qualidade || '').toUpperCase().includes('PRIMEIRA')
          const highlighted = esGapLargoCrono[index] || cambioPart[index] || !isFirst ||
            p.Pontuacao == null || Number(p.Pontuacao) === 0
          return [{
            index, text, x: xScale.getPixelForValue(p._effectiveMins),
            y: yScale.getPixelForValue(Number(p.Metragem) || 0),
            radius: pointRadii[index] + pointBorderWidths[index] / 2,
            width: Math.ceil(c.measureText(text).width) + 12,
            priority: highlighted ? 1 : 0
          }]
        })
        const labels = layoutRevisorShiftLabels(points, {
          left: xScale.left, right: xScale.right, top: yScale.top, bottom: yScale.bottom
        })
        // Draw leaders first so label backgrounds always keep the text clear.
        c.strokeStyle = 'rgba(100,116,139,0.55)'
        c.lineWidth = 1
        for (const label of labels) {
          const centerX = label.x + label.width / 2
          const anchorY = label.y > label.pointY ? label.y : label.y + label.height
          const dx = centerX - label.pointX
          const dy = anchorY - label.pointY
          const distance = Math.hypot(dx, dy)
          c.beginPath()
          c.moveTo(label.pointX + dx / distance * label.radius, label.pointY + dy / distance * label.radius)
          c.lineTo(centerX, anchorY)
          c.stroke()
        }
        for (const label of labels) {
          c.fillStyle = 'rgba(255,255,255,0.96)'
          c.fillRect(label.x, label.y, label.width, label.height)
          c.fillStyle = '#334155'
          c.fillText(label.text, label.x + label.width / 2, label.y + label.height / 2)
        }
        c.restore()
        return
      }

      c.save()
      c.font = '600 9px Verdana, Ubuntu, sans-serif'
      c.textAlign = 'center'

      piezas.forEach(p => {
        if (p._effectiveMins < start || p._effectiveMins > end) return
        const px = xScale.getPixelForValue(p._effectiveMins)
        const py = yScale.getPixelForValue(Number(p.Metragem) || 0)
        const metros = `${Number(p.Metragem) || 0} m`
        const tiempo = `${p._durNeta}'`
        const vel = p._mmin != null ? `${p._mmin} m/m` : ''

        const lineH = 11
        // Offset: arriba del punto si hay espacio, abajo si está muy cerca del tope
        const offset = py - yScale.top < 36 ? 22 : -28

        // Fondo semitransparente para legibilidad
        const line1 = metros
        const line2 = vel ? `${tiempo} · ${vel}` : tiempo
        const boxY = py + offset - lineH

        const isFirst = String(p.Qualidade || '').toUpperCase().includes('PRIMEIRA')
        c.fillStyle = isFirst ? '#15803d' : '#c2410c'
        c.fillText(line1, px, boxY + lineH - 1)
        c.fillStyle = '#475569'
        c.fillText(line2, px, boxY + lineH * 2 - 1)
      })

      c.restore()
    }
  }

  // Calcular rotación óptima según el gap mínimo entre piezas visibles
  const visiblePiezas = piezas.filter(p => p._effectiveMins >= start && p._effectiveMins <= end)
  let minGapMins = Infinity
  for (let i = 1; i < visiblePiezas.length; i++) {
    minGapMins = Math.min(minGapMins, visiblePiezas[i]._effectiveMins - visiblePiezas[i - 1]._effectiveMins)
  }
  const labelRotation = !hourMode ? 0 : minGapMins >= 5 ? 0 : minGapMins >= 3 ? 45 : 90

  return new Chart(ctx, {
    type: 'line',
    plugins: [breakZonePlugin, pointLabelsPlugin],
    data: {
      datasets: [
        {
          label: 'Metros / pieza',
          data: piezas.map(p => ({ x: p._effectiveMins, y: Number(p.Metragem) || 0 })),
          xAxisID: 'xTime',
          yAxisID: 'yMetros',
          borderColor: 'rgba(99,102,241,0.35)',
          borderWidth: 1.5,
          borderDash: [5, 4],
          pointBackgroundColor: pointColors,
          pointBorderColor: pointBorders,
          pointBorderWidth: pointBorderWidths,
          pointRadius: pointRadii,
          pointStyle: pointStyles,
          pointHoverRadius: 10,
          fill: false,
          tension: 0
        }
      ]
    },
    options: {
      responsive: !exportMode,
      animation: exportMode ? false : undefined,
      devicePixelRatio: exportMode ? 2 : undefined,
      maintainAspectRatio: false,
      parsing: false,
      interaction: { mode: 'nearest', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(248,250,252,0.97)',
          borderColor: 'rgba(203,213,225,0.8)',
          borderWidth: 1,
          titleColor: '#1e293b',
          bodyColor: '#475569',
          titleFont: { size: 12, weight: '600', family: 'Verdana, Ubuntu, sans-serif' },
          bodyFont: { size: 11, family: 'Verdana, Ubuntu, sans-serif' },
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            title(items) {
              const idx = items[0].dataIndex
              const p = piezas[idx]
              return [`${p.NombreArticulo || '-'}`, `${formatHora(p.Hora)}  |  ${p.Qualidade}  |  ${formatPartida(p.Partida)} (${formatSecuencia(p)})`]
            },
            label(item) {
              return `  Metros: ${item.parsed.y} m`
            },
            afterBody(items) {
              const idx = items[0].dataIndex
              const p = piezas[idx]
              const lines = ['  ─────────────────────────']
              if (p.Pts100m2 != null) {
                lines.push(`  Pts/100m²:    ${p.Pts100m2}`)
              } else {
                lines.push('  Pts/100m²:    s/d')
              }
              if (p.Pontuacao == null || Number(p.Pontuacao) === 0) {
                lines.push('  Sin puntos en la pieza')
              }
              if (p.EficienciaPct != null) lines.push(`  Efic. telar:  ${p.EficienciaPct}%`)
              if (p.RT105 != null)         lines.push(`  RT/105:        ${p.RT105}`)
              if (p.RU105 != null)         lines.push(`  RU/105:        ${p.RU105}`)
              if (p.Telar)                 lines.push(`  Nro telar:     ${p.Telar}`)
              lines.push(`  Duración: ${p._durNeta} min  |  ${p._mmin ?? '-'} m/min`)
              if (cambioPart[idx]) {
                lines.push(`  ◆ Nueva partida: ${formatPartida(p.Partida)}`)
              }
              if (esGapLargoCrono[idx]) {
                const veces = gapMedianaCrono > 0 ? ` (${(p._durNeta / gapMedianaCrono).toFixed(1)}× la mediana)` : ''
                lines.push(`  ⏱ Pausa previa larga: ${p._durNeta} min${veces}`)
              }
              return lines
            }
          }
        }
      },
      scales: {
        xTime: {
          type: 'linear',
          min: start,
          max: end,
          title: { display: true, text: 'Hora del día', font: { size: 11 } },
          ticks: {
            stepSize: hourMode ? undefined : 30,
            font: { size: exportMode ? 11 : 9 },
            maxRotation: labelRotation,
            minRotation: labelRotation,
            autoSkip: false,
            callback(val) { return formatMinutos(val) }
          },
          afterBuildTicks(scale) {
            if (hourMode) {
              const vals = piezas
                .filter(p => p._effectiveMins >= start && p._effectiveMins <= end)
                .map(p => p._effectiveMins)
              if (vals.length) scale.ticks = vals.map(v => ({ value: v }))
            }
          },
          grid: { color: 'rgba(0,0,0,0.05)' }
        },
        yMetros: {
          type: 'linear',
          position: 'left',
          title: { display: true, text: 'Metros / pieza', font: { size: 11 } },
          beginAtZero: true,
          grid: { color: 'rgba(0,0,0,0.05)' },
          ticks: { font: { size: exportMode ? 11 : 10 } }
        }
      }
    }
  })
}
