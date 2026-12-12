import { describe, expect, it } from 'vitest'
import { formatRevisorSpeed, layoutRevisorShiftLabels } from './revisorShiftLabels.js'

const bounds = { left: 50, right: 650, top: 20, bottom: 400 }
const point = (index, x, y, extra = {}) => ({ index, x, y, width: 88, radius: 10, priority: 0, ...extra })
const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x &&
  a.y < b.y + b.height && a.y + a.height > b.y

describe('shift speed labels', () => {
  it('formats speed with a decimal comma, one decimal and explicit units', () => {
    expect(formatRevisorSpeed(21.17)).toBe('21,2 m/min')
    expect(formatRevisorSpeed(0)).toBe('0,0 m/min')
    expect(formatRevisorSpeed(127)).toBe('127,0 m/min')
    for (const value of [null, undefined, NaN, Infinity]) expect(formatRevisorSpeed(value)).toBe('s/d')
  })

  it('separates labels in a dense row without covering labels or any markers', () => {
    const points = Array.from({ length: 25 }, (_, i) => point(i, 80 + i * 22, 130))
    const before = JSON.stringify(points)
    const labels = layoutRevisorShiftLabels(points, bounds)
    expect(labels.length).toBeGreaterThan(10)
    for (const [i, label] of labels.entries()) {
      expect(labels.slice(i + 1).some(other => overlaps(label, other))).toBe(false)
      for (const p of points) {
        expect(overlaps(label, { x: p.x - p.radius, y: p.y - p.radius, width: p.radius * 2, height: p.radius * 2 })).toBe(false)
      }
      expect(label.pointX).toBe(points[label.index].x)
      expect(label.pointY).toBe(points[label.index].y)
    }
    expect(JSON.stringify(points)).toBe(before)
  })

  it('keeps labels inside the chart at all edges and reserves the pause annotation strip', () => {
    const points = [point(0, 50, 20), point(1, 650, 20), point(2, 50, 400), point(3, 650, 400)]
    const labels = layoutRevisorShiftLabels(points, bounds)
    expect(labels).toHaveLength(4)
    for (const label of labels) {
      expect(label.x).toBeGreaterThanOrEqual(bounds.left)
      expect(label.x + label.width).toBeLessThanOrEqual(bounds.right)
      expect(label.y).toBeGreaterThanOrEqual(bounds.top + 22)
      expect(label.y + label.height).toBeLessThanOrEqual(bounds.bottom)
    }
  })

  it('prioritizes highlighted points and omits excess labels when no nearby space remains', () => {
    const points = Array.from({ length: 20 }, (_, i) => point(i, 150, 180, { priority: i === 19 ? 1 : 0 }))
    const labels = layoutRevisorShiftLabels(points, bounds)
    expect(labels[0].index).toBe(19)
    expect(labels.length).toBeLessThan(points.length)
    expect(labels).toEqual(layoutRevisorShiftLabels(points, bounds))
    expect(layoutRevisorShiftLabels([], bounds)).toEqual([])
  })
})
