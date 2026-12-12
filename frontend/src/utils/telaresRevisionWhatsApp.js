import { executiveSignals, selectExecutiveRows } from './telaresRevisionExecutivePdf.js'
import { REVISION_FILTERS } from './telaresRevisionPdf.js'

export const TELARES_WHATSAPP_TITLE = 'PRIORIDADES DE REVISIÓN DE TELARES'
const number = value => Number(value).toLocaleString('es-AR', { maximumFractionDigits: 1 })
const percent = value => number(value) + '%'
const bold = value => `*${String(value).replace(/[*_~`\r\n]/g, '')}*`

function reason(row, options) {
  const signals = executiveSignals(row, options)
  const efficiency = bold(percent(row.current.efficiency))
  const quality = bold(percent(row.current.weavingSecondPercent) + ' de segunda de tejeduría')
  let emoji, message
  if (signals.efficiencyLow && signals.qualityHigh) {
    emoji = '🔴'; message = `baja eficiencia (${efficiency}) y ${quality}`
  } else if (signals.efficiencyDrop) {
    emoji = '📉'; message = `eficiencia de ${efficiency}, con una ${bold('caída de ' + number(Math.abs(row.efficiencyDelta)) + ' puntos')}`
  } else if (signals.qualityHigh && signals.qualityRise) {
    emoji = '⚠️'; message = `${quality}, con un ${bold('aumento de ' + number(row.qualityDelta) + ' puntos')}`
  } else if (signals.qualityHigh) {
    emoji = '⚠️'; message = `segunda de tejeduría elevada: ${bold(percent(row.current.weavingSecondPercent))}`
  } else if (signals.qualityRise) {
    emoji = '⚠️'; message = `la segunda de tejeduría aumentó ${bold(number(row.qualityDelta) + ' puntos')} y llegó a ${bold(percent(row.current.weavingSecondPercent))}`
  } else if (signals.peerGap) {
    emoji = '📉'; message = `eficiencia de ${efficiency}, ${bold(number(row.peer.reference - row.peer.efficiency) + ' puntos por debajo de telares comparables')}`
  } else if (signals.efficiencyLow) {
    emoji = '📉'; message = `${bold('baja eficiencia de ' + percent(row.current.efficiency))}${row.lowDays >= options.minDays ? ', persistente en varios días' : ''}`
  } else {
    emoji = '🔎'; message = 'desvíos detectados; revisar el detalle del informe'
  }
  const missing = [!row.sufficientEfficiency && 'eficiencia', !row.sufficientQuality && 'calidad'].filter(Boolean)
  return `${emoji} ${bold(row.label)}: ${message}.${missing.length ? ' Muestra de ' + missing.join(' y ') + ' insuficiente.' : ''}`
}

export function formatTelaresRevisionWhatsApp(report, { filter = 'all' } = {}) {
  const rows = selectExecutiveRows(report, filter)
  if (!report?.options?.end || !rows.length) throw new Error('No hay telares con recomendación para copiar el resumen ejecutivo.')
  const date = report.options.end.split('-').reverse().join('/')
  const heading = rows.length === 1 ? 'el telar a revisar primero' : `los ${rows.length} telares a revisar primero`
  return [
    `📋 ${bold(TELARES_WHATSAPP_TITLE)}`,
    `📅 ${bold('Corte: ' + date)}`,
    '',
    `El informe prioriza ${bold(heading)}, entre ${report.rows.length} analizados:${filter !== 'all' ? '\nFiltro: ' + bold(REVISION_FILTERS[filter]) + '.' : ''}`,
    '',
    ...rows.map(row => reason(row, report.options)),
    '',
    '📎 El PDF incluye *gráficos y la primera revisión sugerida* para orientar las intervenciones.',
  ].join('\n')
}
