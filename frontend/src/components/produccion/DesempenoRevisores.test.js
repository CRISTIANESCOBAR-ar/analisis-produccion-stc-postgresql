// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import DesempenoRevisores from './DesempenoRevisores.vue'
import { downloadRevisoresPdf } from '@/utils/revisoresPdf'

const { charts } = vi.hoisted(() => ({ charts: [] }))
vi.mock('/LogoSantana.jpg', () => ({ default: '/LogoSantana.jpg' }))
vi.mock('@/utils/revisoresPdf', () => ({ downloadRevisoresPdf: vi.fn(async () => 1) }))
vi.mock('vue-router', () => ({ useRoute: () => ({ query: { embed: '1' } }) }))
vi.mock('@/composables/useDatabase', () => ({ useDatabase: () => ({
  getRevisionCQ: async () => [{ Revisor: 'TEST', Mts_Total: 254 }],
  getDesempenoPiezas: async () => [
    { Hora: '0610', Metragem: 127, Qualidade: 'PRIMEIRA', Pontuacao: 1, Partida: '123' },
    { Hora: '0616', Metragem: 127, Qualidade: 'PRIMEIRA', Pontuacao: 1, Partida: '123' }
  ]
}) }))
vi.mock('chart.js', () => ({
  registerables: [],
  Chart: class {
    static register() {}
    constructor(ctx, config) { charts.push(config) }
    destroy() {}
    setActiveElements() {}
    update() {}
  }
}))

let wrapper
afterEach(() => { wrapper?.unmount(); vi.restoreAllMocks(); vi.unstubAllGlobals(); charts.length = 0 })
const latest = () => charts.at(-1)
const button = text => wrapper.findAll('button').find(b => b.text().includes(text))
const settle = async () => { await flushPromises(); await flushPromises() }

it('uses speed-only labels in Turno, preserves Hora labels and keeps all roll details in tooltips', async () => {
  window.history.replaceState({}, '', '/desempeno-revisores?fecha=2026-12-10&revisor=TEST&mode=cronologico&hour=1')
  const ctx = {
    save: vi.fn(), restore: vi.fn(), measureText: text => ({ width: text.length * 6 }),
    beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), fillRect: vi.fn(), fillText: vi.fn()
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
  wrapper = mount(DesempenoRevisores, { global: { stubs: { RouterLink: true } } })
  await settle()
  const drawLabels = () => {
    ctx.fillText.mockClear()
    latest().plugins.find(p => p.id === 'cronPointLabels').afterDatasetsDraw({ ctx, scales: {
      xTime: { left: 50, right: 800, getPixelForValue: value => 100 + (value - 360) * 12 },
      yMetros: { top: 20, bottom: 500, getPixelForValue: value => 500 - value * 2 }
    } })
    return ctx.fillText.mock.calls.map(call => call[0])
  }
  // The modal opens in Hora; switching to Turno enables the new presentation.
  expect(drawLabels()).toContain('127 m')
  await button('Turno').trigger('click'); await settle()
  expect(drawLabels()).toEqual(['12,7 m/min', '21,2 m/min'])
  expect(wrapper.text()).toContain('Etiquetas: m/min')
  expect(latest().data.datasets[0].data).toEqual([{ x: 370, y: 127 }, { x: 376, y: 127 }])
  const tooltip = latest().options.plugins.tooltip.callbacks
  expect(tooltip.label({ parsed: { y: 127 } })).toContain('127 m')
  expect(tooltip.afterBody([{ dataIndex: 1 }]).join(' ')).toContain('Duración: 6 min')
  expect(tooltip.afterBody([{ dataIndex: 1 }]).join(' ')).toContain('21.17 m/min')
  await button('Hora').trigger('click'); await settle()
  expect(drawLabels()).toContain('127 m')
  expect(wrapper.text()).not.toContain('Etiquetas: m/min')
  await button('Velocidad').trigger('click'); await settle()
  expect(latest().plugins?.some(p => p.id === 'cronPointLabels') ?? false).toBe(false)
})

async function startCopyTest() {
  window.history.replaceState({}, '', '/desempeno-revisores?fecha=2026-12-10&revisor=TEST&mode=cronologico&hour=1')
  const ctx = {
    scale: vi.fn(), fillRect: vi.fn(), fillText: vi.fn(), drawImage: vi.fn(),
    measureText: text => ({ width: text.length * 7 })
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['PNG'], { type: 'image/png' })))
  const write = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { write } })
  vi.stubGlobal('ClipboardItem', class { constructor(data) { this.data = data } })
  wrapper = mount(DesempenoRevisores, { global: { stubs: { RouterLink: true } } })
  await settle()
  return { ctx, write, copy: () => wrapper.get('[aria-label="Copiar imagen del revisor"]') }
}

it('copies the visible chart as PNG in Hora and Turno, with identity, summary and current time range', async () => {
  const { ctx, write, copy } = await startCopyTest()
  const source = wrapper.get('canvas').element
  await copy().trigger('click'); await settle()
  const texts = () => ctx.fillText.mock.calls.map(call => call[0]).join(' ')
  expect(texts()).toContain('Desempeño de TEST')
  expect(texts()).toContain('10/12/2026 · Vista: Hora · Horario visible: 06:00 – 07:00')
  expect(texts()).toContain('Metros día: 254 m')
  expect(texts()).toContain('Resumen del turno A')
  expect(texts()).toContain('m/min entre piezas: 15,9')
  expect(texts()).toContain('Los indicadores del resumen corresponden al turno completo.')
  expect(ctx.drawImage.mock.calls[0][0]).toBe(source)
  expect(write.mock.calls[0][0][0].data['image/png']).toBeInstanceOf(Blob)
  expect(write.mock.calls[0][0][0].data['image/png'].type).toBe('image/png')
  expect(wrapper.get('[role="status"]').text()).toBe('Imagen del revisor copiada.')
  ctx.fillText.mockClear()
  await button('Turno').trigger('click'); await settle()
  await copy().trigger('click'); await settle()
  expect(texts()).toContain('Vista: Turno · Horario visible: 06:00 – 06:46')
  expect(write).toHaveBeenCalledTimes(2)
  await button('Velocidad').trigger('click'); await settle()
  expect(wrapper.find('[aria-label="Copiar imagen del revisor"]').exists()).toBe(false)
})

it('reports denied clipboard access without a false success and allows retry', async () => {
  const { write, copy } = await startCopyTest()
  write.mockRejectedValueOnce(Object.assign(new Error('Denied'), { name: 'NotAllowedError' }))
  await copy().trigger('click'); await settle()
  expect(wrapper.get('[role="alert"]').text()).toContain('El navegador bloqueó el portapapeles')
  expect(wrapper.text()).not.toContain('Imagen del revisor copiada.')
  expect(copy().attributes('disabled')).toBeUndefined()
  await copy().trigger('click'); await settle()
  expect(wrapper.get('[role="status"]').text()).toBe('Imagen del revisor copiada.')
})

it('does not write an empty PNG or attempt copying when the API is unavailable', async () => {
  const { write, copy } = await startCopyTest()
  HTMLCanvasElement.prototype.toBlob.mockImplementation(callback => callback(null))
  await copy().trigger('click'); await settle()
  expect(wrapper.get('[role="alert"]').text()).toContain('No se pudo generar el PNG')
  expect(write).not.toHaveBeenCalled()
  vi.stubGlobal('ClipboardItem', undefined)
  await copy().trigger('click'); await settle()
  expect(wrapper.get('[role="alert"]').text()).toContain('El navegador no permite copiar imágenes')
  expect(write).not.toHaveBeenCalled()
})

it('exports the selected date and all reviewers without switching the current Hora chart', async () => {
  await startCopyTest()
  downloadRevisoresPdf.mockClear()
  const config = latest()
  await wrapper.get('[aria-label="Descargar PDF de todos los revisores"]').trigger('click'); await settle()
  expect(downloadRevisoresPdf).toHaveBeenCalledOnce()
  const options = downloadRevisoresPdf.mock.calls[0][0]
  expect(options.fecha).toBe('2026-12-10')
  expect(options.revisores).toEqual([{ Revisor: 'TEST', Mts_Total: 254 }])
  expect(latest()).toBe(config)
  expect(config.options.scales.xTime.max - config.options.scales.xTime.min).toBe(60)
  expect(wrapper.text()).toContain('PDF descargado: 1 revisor.')
  downloadRevisoresPdf.mockRejectedValueOnce(new Error('No se pudo cargar el detalle de TEST'))
  await wrapper.get('[aria-label="Descargar PDF de todos los revisores"]').trigger('click'); await settle()
  expect(wrapper.get('[role="alert"]').text()).toContain('No se pudo cargar el detalle de TEST')
  expect(wrapper.get('[aria-label="Descargar PDF de todos los revisores"]').attributes('disabled')).toBeUndefined()
})
