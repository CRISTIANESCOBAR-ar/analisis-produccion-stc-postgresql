import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import TelaresRevision from './TelaresRevision.vue'
import { buildRevision, revisionOptions } from '../../../../backend/services/telaresRevision.mjs'
import { downloadTelaresRevisionPdf } from '../../utils/telaresRevisionPdf.js'
import { downloadTelaresExecutivePdf } from '../../utils/telaresRevisionExecutivePdf.js'
import { formatTelaresRevisionWhatsApp } from '../../utils/telaresRevisionWhatsApp.js'
vi.mock('../../utils/telaresRevisionPdf.js', async importOriginal => ({ ...await importOriginal(), downloadTelaresRevisionPdf: vi.fn() }))
vi.mock('../../utils/telaresRevisionExecutivePdf.js', async importOriginal => ({ ...await importOriginal(), downloadTelaresExecutivePdf: vi.fn() }))

let wrapper
const options = revisionOptions({ end: '2026-11-30' })
const days = ['2026-11-28', '2026-11-29', '2026-11-30']
const fixture = () => buildRevision(days.map(day => ({ machine: '035074', day, meters: 600, picks: 70, theoretical: 100, partidas: ['P1'] })), days.map(day => ({ machine: '5074', day, quality: 'SEGUNDA', meters: 200, code: '309', description: 'FALTA DE FIO' })), options)
const stubs = { RouterLink: { props: ['to'], template: '<a :href="to.path"><slot /></a>' } }
afterEach(() => { wrapper?.unmount(); vi.unstubAllGlobals(); vi.useRealTimers(); vi.clearAllMocks() })
async function start(fetcher = async () => ({ ok: true, json: async () => fixture() })) {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-01T12:00:00Z'))
  vi.stubGlobal('fetch', vi.fn(fetcher)); wrapper = mount(TelaresRevision, { global: { stubs } }); await flushPromises()
}
it('shows priorities and evidence and drills into daily trends and the selected loom', async () => {
  await start()
  expect(fetch.mock.calls[0][0]).toContain('end=2026-11-30')
  expect(wrapper.text()).toContain('Prioridad alta'); expect(wrapper.text()).toContain('Telar 74')
  expect(wrapper.text()).toContain('Segunda atribuida a tejeduría por encima del umbral.')
  await wrapper.get('.loom-button').trigger('click')
  expect(wrapper.findAll('svg')).toHaveLength(2); expect(wrapper.text()).toContain('FALTA DE FIO')
  expect(wrapper.findAll('svg')[1].text()).toContain('100%')
  const link = wrapper.findComponent(stubs.RouterLink)
  expect(link.props('to').query).toEqual({ machine: '035074', start: '2026-10-27', end: '2026-11-30' })
})
it('filters results and shows a useful empty state', async () => {
  await start(); await wrapper.get('select').setValue('insufficient')
  expect(wrapper.text()).toContain('No hay telares para este período y filtro.')
})
it('marks changed criteria and rejects invalid thresholds without another request', async () => {
  await start(); await wrapper.get('input[type=number]').setValue('0')
  expect(wrapper.text()).toContain('Cambiaste los criterios.')
  await wrapper.get('form').trigger('submit')
  expect(fetch).toHaveBeenCalledTimes(1); expect(wrapper.get('[role=alert]').text()).toContain('Revisa la fecha')
})
it('displays recoverable API errors without leaving old results', async () => {
  await start(async () => ({ ok: false, json: async () => ({ error: 'Base no disponible' }) }))
  expect(wrapper.get('[role=alert]').text()).toContain('Base no disponible'); expect(wrapper.find('table').exists()).toBe(false)
})
it('ignores stale responses after changing the cutoff', async () => {
  let resolve
  await start(() => new Promise(done => { resolve = done }))
  await wrapper.get('input[type=date]').setValue('2026-11-29')
  resolve({ ok: true, json: async () => fixture() }); await flushPromises()
  expect(wrapper.find('table').exists()).toBe(false)
})
it('exports the applied snapshot and selected filter without querying again', async () => {
  await start()
  await wrapper.get('select').setValue('high')
  await wrapper.findAll('button').find(button => button.text() === 'Descargar informe PDF').trigger('click')
  await flushPromises()
  expect(downloadTelaresRevisionPdf).toHaveBeenCalledTimes(1)
  expect(downloadTelaresRevisionPdf.mock.calls[0][0].options.end).toBe('2026-11-30')
  expect(downloadTelaresRevisionPdf.mock.calls[0][1]).toEqual({ filter: 'high' })
  expect(fetch).toHaveBeenCalledTimes(1)
})
it('disables export with unapplied criteria or no visible results', async () => {
  await start()
  const button = () => wrapper.findAll('button').find(b => b.text() === 'Descargar informe PDF')
  await wrapper.get('select').setValue('insufficient'); expect(button().attributes('disabled')).toBeDefined()
  await wrapper.get('select').setValue('all'); expect(button().attributes('disabled')).toBeUndefined()
  await wrapper.get('input[type=number]').setValue('86'); expect(button().attributes('disabled')).toBeDefined()
})
it('shows an export error and allows retry without clearing the ranking', async () => {
  downloadTelaresRevisionPdf.mockRejectedValueOnce(new Error('save failed'))
  await start()
  await wrapper.findAll('button').find(button => button.text() === 'Descargar informe PDF').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('No se pudo generar el PDF')
  expect(wrapper.find('table').exists()).toBe(true)
})
it('offers a separate executive download using the same snapshot and filter while preserving the detailed export', async () => {
  await start(); await wrapper.get('select').setValue('high')
  await wrapper.findAll('button').find(button => button.text() === 'Informe de prioridades PDF').trigger('click')
  await flushPromises()
  expect(downloadTelaresExecutivePdf).toHaveBeenCalledTimes(1)
  expect(downloadTelaresExecutivePdf.mock.calls[0][0].options.end).toBe('2026-11-30')
  expect(downloadTelaresExecutivePdf.mock.calls[0][1]).toEqual({ filter: 'high' })
  expect(downloadTelaresRevisionPdf).not.toHaveBeenCalled()
  expect(wrapper.findAll('button').some(button => button.text() === 'Descargar informe PDF')).toBe(true)
  expect(fetch).toHaveBeenCalledTimes(1)
})
it('disables the executive export when there are no recommended looms even if the detailed report is available', async () => {
  const healthy = fixture(); healthy.rows.forEach(row => { row.score = 0; row.priority = 'Sin alerta' })
  await start(async () => ({ ok: true, json: async () => healthy }))
  expect(wrapper.findAll('button').find(button => button.text() === 'Informe de prioridades PDF').attributes('disabled')).toBeDefined()
  expect(wrapper.findAll('button').find(button => button.text() === 'Descargar informe PDF').attributes('disabled')).toBeUndefined()
})
it('copies the executive message with its applied cutoff and filter, without generating a PDF or querying again', async () => {
  const writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await start(); await wrapper.get('select').setValue('high')
  await wrapper.findAll('button').find(button => button.text() === 'Copiar resumen WhatsApp').trigger('click')
  await flushPromises()
  expect(writeText).toHaveBeenCalledExactlyOnceWith(formatTelaresRevisionWhatsApp(fixture(), { filter: 'high' }))
  expect(wrapper.get('.copy-status').text()).toContain('Resumen copiado')
  expect(fetch).toHaveBeenCalledTimes(1); expect(downloadTelaresExecutivePdf).not.toHaveBeenCalled()
})
it('disables WhatsApp copying when the report is loading, criteria are pending or the filter has no recommendations', async () => {
  await start()
  const button = () => wrapper.findAll('button').find(button => button.text() === 'Copiar resumen WhatsApp')
  expect(button().attributes('disabled')).toBeUndefined()
  await wrapper.get('select').setValue('insufficient'); expect(button().attributes('disabled')).toBeDefined()
  await wrapper.get('select').setValue('all'); await wrapper.get('input[type=number]').setValue('86')
  expect(button().attributes('disabled')).toBeDefined()
})
it('provides the identical selectable message when clipboard access is rejected', async () => {
  vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn(async () => { throw new Error('denied') }) } })
  await start()
  await wrapper.findAll('button').find(button => button.text() === 'Copiar resumen WhatsApp').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('No se pudo copiar automáticamente')
  expect(wrapper.get('textarea').element.value).toBe(formatTelaresRevisionWhatsApp(fixture()))
  expect(wrapper.find('.copy-status').exists()).toBe(false); expect(wrapper.find('table').exists()).toBe(true)
})
it('offers manual copying when the clipboard API is absent', async () => {
  vi.stubGlobal('navigator', {})
  await start()
  await wrapper.findAll('button').find(button => button.text() === 'Copiar resumen WhatsApp').trigger('click')
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toContain('*PRIORIDADES DE REVISIÓN DE TELARES*')
})
it('clears copy feedback when filters change and prevents duplicate in-flight clipboard writes', async () => {
  let resolve
  const writeText = vi.fn(() => new Promise(done => { resolve = done }))
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await start()
  await wrapper.findAll('button').find(button => button.text() === 'Copiar resumen WhatsApp').trigger('click')
  expect(wrapper.findAll('button').find(button => button.text() === 'Copiando…').attributes('disabled')).toBeDefined()
  expect(writeText).toHaveBeenCalledTimes(1)
  await wrapper.get('select').setValue('high'); resolve(); await flushPromises()
  expect(wrapper.find('.copy-status').exists()).toBe(false)
})
