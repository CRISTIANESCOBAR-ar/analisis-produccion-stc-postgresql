// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import TecelagemImportValidation from './TecelagemImportValidation.vue'
import ImportControl from './ImportControl.vue'
vi.mock('sweetalert2', () => ({ default: { mixin: () => ({ fire: vi.fn() }), fire: vi.fn(async () => ({ isConfirmed: false })) } }))

const report = { ready: false, targetDate: '2026-12-09', expectedMachines: 80, completeMachines: 78, errors: [], issues: [
  { filial: '05', machine: '035001', turn: 'B', status: 'INCOMPLETE', receivedMinutes: 300, expectedMinutes: 480, missingMinutes: 180 },
  { filial: '05', machine: '035002', turn: 'C', status: 'TURN_ABSENT', receivedMinutes: 0, expectedMinutes: 480, missingMinutes: 480 },
  { filial: '05', machine: '035003', turn: 'A', status: 'MACHINE_ABSENT', receivedMinutes: 0, expectedMinutes: 480, missingMinutes: 480 }
] }

it('shows the date and identifies missing machines, turns and minutes', () => {
  const w = mount(TecelagemImportValidation, { props: { report } })
  expect(w.text()).toContain('Importación bloqueada · 2026-12-09')
  expect(w.text()).toContain('78 / 80')
  const rows = w.findAll('tbody tr')
  expect(rows[0].text()).toContain('035001BIncompleto300 / 480 min180 min')
  expect(rows[1].text()).toContain('Turno ausente')
  expect(rows[2].text()).toContain('Telar ausente')
  w.unmount()
})

it('blocks Actualizar, Forzar Todo and production Forzar, then unlocks after refreshing a complete file', async () => {
  let ready = false
  const calls = []
  vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
    calls.push({ url, method: options.method || 'GET' })
    const body = url.includes('/import-status') ? [{ table: 'tb_PRODUCCION', csv_file: 'rptProducaoMaquina.csv', status: 'OUTDATED', rows_imported: 0, productionValidation: ready ? { ...report, ready: true, issues: [], completeMachines: 80 } : report }]
      : url.includes('column-warnings') ? { warnings: [] } : { connected: true, sizeMB: 1 }
    return { ok: true, json: async () => body }
  }))
  const w = mount(ImportControl, { global: { stubs: { RouterLink: true } } })
  try {
    await flushPromises()
    const button = label => w.findAll('button').find(b => b.text().trim() === label || b.text().trim().endsWith(label))
    for (const label of ['Actualizar', 'Forzar Todo', 'Forzar']) expect(button(label).attributes('disabled')).toBeDefined()
    await button('Actualizar').trigger('click')
    expect(calls.some(call => call.method === 'POST')).toBe(false)
    ready = true
    await button('Refrescar').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Tejeduría completa')
    for (const label of ['Actualizar', 'Forzar Todo', 'Forzar']) expect(button(label).attributes('disabled')).toBeUndefined()
  } finally { w.unmount(); vi.unstubAllGlobals() }
})
