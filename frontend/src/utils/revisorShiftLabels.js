const speedFormat = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
})

export function formatRevisorSpeed(speed) {
  return speed != null && Number.isFinite(Number(speed))
    ? `${speedFormat.format(Number(speed))} m/min`
    : 's/d'
}

function overlaps(a, b, gap = 4) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap && a.y + a.height + gap > b.y
}

// Pixel coordinates adapt to chart size and point density. Keep every marker;
// omit only labels that have no readable nearby position.
export function layoutRevisorShiftLabels(points, bounds) {
  const markers = points.map(p => ({
    x: p.x - p.radius, y: p.y - p.radius,
    width: p.radius * 2, height: p.radius * 2
  }))
  const placed = []
  const ordered = [...points].sort((a, b) => b.priority - a.priority || a.x - b.x || a.index - b.index)
  for (const point of ordered) {
    const height = 22
    let chosen = null
    // Prefer centered labels, alternating above and below before moving sideways.
    for (const dx of [0, -28, 28]) {
      for (const distance of [14, 40, 66]) {
        for (const direction of [-1, 1]) {
          const box = {
            x: Math.max(bounds.left + 4, Math.min(point.x + dx - point.width / 2, bounds.right - point.width - 4)),
            y: direction < 0 ? point.y - point.radius - distance - height : point.y + point.radius + distance,
            width: point.width, height
          }
          if (box.x < bounds.left || box.x + box.width > bounds.right ||
              box.y < bounds.top + 22 || box.y + height > bounds.bottom - 4) continue
          if (markers.some(marker => overlaps(box, marker)) || placed.some(label => overlaps(box, label))) continue
          chosen = { ...point, ...box, pointX: point.x, pointY: point.y }
          break
        }
        if (chosen) break
      }
      if (chosen) break
    }
    if (chosen) placed.push(chosen)
  }
  return placed
}
