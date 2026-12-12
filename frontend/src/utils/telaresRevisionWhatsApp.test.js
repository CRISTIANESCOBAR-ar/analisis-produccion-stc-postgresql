import { expect, it } from 'vitest'
import { formatTelaresRevisionWhatsApp, TELARES_WHATSAPP_TITLE } from './telaresRevisionWhatsApp.js'
import { selectExecutiveRows } from './telaresRevisionExecutivePdf.js'

const row = (id, extra = {}) => ({ id: String(id), label: `Telar ${id}`, score: 80, priority: 'Alta', lowDays: 5, sufficientEfficiency: true, sufficientQuality: true, efficiencyDelta: -0.6, qualityDelta: 3.4, current: { efficiency: 84.55, weavingSecondPercent: 8.575, weavingSecondMeters: 290 }, peer: { coverage: 100, efficiency: 84.55, reference: 86 }, ...extra })
const source = rows => ({ options: { end: '2026-12-09', efficiencyTarget: 85, secondLimit: 3, minDays: 3 }, rows })
it('keeps a stable title, the applied report date and WhatsApp emphasis with actual numeric reasons', () => {
  const report = source([row(58)]), before = JSON.stringify(report)
  const message = formatTelaresRevisionWhatsApp(report)
  expect(message).toContain(`📋 *${TELARES_WHATSAPP_TITLE}*`)
  expect(message).toContain('📅 *Corte: 09/12/2026*')
  expect(message).toContain('🔴 *Telar 58*: baja eficiencia (*84,6%*) y *8,6% de segunda de tejeduría*.')
  expect(message).not.toContain('**'); expect(JSON.stringify(report)).toBe(before)
})
it('uses the identical top-five selection, order and filter as the executive PDF', () => {
  const report = source([row(12, { score: 0 }), ...Array.from({ length: 8 }, (_, index) => row(index + 1, { score: 60 + index, impactMeters: index })), row(33, { score: 200, sufficientQuality: false })])
  const message = formatTelaresRevisionWhatsApp(report)
  const labels = Array.from(message.matchAll(/\*Telar (\d+)\*/g), match => match[1])
  expect(labels).toEqual(selectExecutiveRows(report).map(row => row.id))
  const filtered = formatTelaresRevisionWhatsApp(report, { filter: 'insufficient' })
  expect(filtered).toContain('*Telar 33*'); expect(filtered).not.toContain('*Telar 8*')
  expect(filtered).toContain('Filtro: *Datos insuficientes en algún indicador*.')
  expect(filtered).toContain('Muestra de calidad insuficiente.')
})
it('highlights efficiency deterioration and quality increase without claiming low efficiency on a healthy metric', () => {
  const report = source([
    row(33, { efficiencyDelta: -11.7, qualityDelta: 0.1, current: { efficiency: 78.3, weavingSecondPercent: 2.6, weavingSecondMeters: 50 } }),
    row(41, { efficiencyDelta: 0.8, qualityDelta: 3.1, current: { efficiency: 87.1, weavingSecondPercent: 3.5, weavingSecondMeters: 140 } }),
  ])
  const message = formatTelaresRevisionWhatsApp(report)
  expect(message).toContain('eficiencia de *78,3%*, con una *caída de 11,7 puntos*')
  expect(message).toContain('*3,5% de segunda de tejeduría*, con un *aumento de 3,1 puntos*')
  expect(message.split('\n').find(line => line.includes('*Telar 41*'))).not.toContain('baja eficiencia')
})
it('describes a rise below the threshold and a peer gap with the same sample gates as the PDF', () => {
  const report = source([
    row(1, { qualityDelta: 2.1, current: { efficiency: 90, weavingSecondPercent: 2.9 } }),
    row(2, { qualityDelta: 0, current: { efficiency: 90, weavingSecondPercent: 0 }, peer: { coverage: 100, efficiency: 90, reference: 96 } }),
  ])
  const message = formatTelaresRevisionWhatsApp(report)
  expect(message).toContain('aumentó *2,1 puntos* y llegó a *2,9%*')
  expect(message).toContain('*6 puntos por debajo de telares comparables*')
})
it('does not copy a fabricated shortlist when there are no recommendations', () => {
  expect(() => formatTelaresRevisionWhatsApp(source([row(1, { score: 0 })]))).toThrow('No hay telares')
})
