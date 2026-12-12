import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import TitleBarCommandPalette from './TitleBarCommandPalette.vue'
import { buildViewCatalog, searchViews, readRecentViews, RECENT_VIEWS_KEY } from '../utils/viewSearch.js'

const routes = [
  { path: '/', redirect: '/resumen' },
  { path: '/resumen', component: { template: '<div />' }, meta: { title: 'Resumen Ensayos' } },
  { path: '/import-control', component: { template: '<div />' }, meta: { title: 'Control de Importaciones' } },
  { path: '/analisis-calidad-fibra', component: { template: '<div />' }, meta: { title: 'Análisis Calidad Fibra' } },
  { path: '/calibracion-revisores', component: { template: '<div />' }, meta: { title: 'Calibración Revisores' } },
  { path: '/oculta', component: { template: '<div />' }, meta: { title: 'Oculta', searchable: false } },
  { path: '/lote/:id', component: { template: '<div />' }, meta: { title: 'Lote' } }
]
let wrapper
beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('requestAnimationFrame', callback => { queueMicrotask(callback); return 1 })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
})
afterEach(() => { wrapper?.unmount(); wrapper = null; document.body.innerHTML = ''; delete navigator.windowControlsOverlay; vi.unstubAllGlobals() })
async function setup() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/resumen'); await router.isReady()
  wrapper = mount(TitleBarCommandPalette, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return router
}

describe('Búsqueda de vistas', () => {
  it('usa secciones del menú, sinónimos y varios términos sin acentos', () => {
    const catalog = buildViewCatalog(routes)
    expect(catalog).toHaveLength(4)
    expect(searchViews(catalog, 'algodon calidad')[0].path).toBe('/analisis-calidad-fibra')
    expect(searchViews(catalog, 'csv')[0]).toMatchObject({ path: '/import-control', group: 'Configuración' })
    expect(searchViews(catalog, 'calibracion revisores')[0].path).toBe('/calibracion-revisores')
    expect(searchViews(catalog, '   ', ['/import-control'])[0].path).toBe('/import-control')
  })
  it('tolera almacenamiento inválido o bloqueado', () => {
    expect(readRecentViews({ getItem: () => '{' })).toEqual([])
    expect(readRecentViews({ getItem: () => { throw new Error('blocked') } })).toEqual([])
    expect(readRecentViews({ getItem: () => '[42,"/resumen","/resumen"]' })).toEqual(['/resumen'])
  })
  it('abre con Ctrl+K, navega con Enter y recuerda la vista', async () => {
    const router = await setup()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'K', ctrlKey: true, bubbles: true, cancelable: true }))
    await flushPromises()
    const input = wrapper.get('[role="combobox"]')
    expect(input.attributes('aria-expanded')).toBe('true')
    await input.setValue('csv')
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' }); await flushPromises()
    expect(router.currentRoute.value.path).toBe('/import-control')
    expect(input.attributes('aria-expanded')).toBe('false')
    expect(JSON.parse(localStorage.getItem(RECENT_VIEWS_KEY))[0]).toBe('/import-control')
  })
  it('reinicia selección al buscar, cierra con Escape y clic exterior', async () => {
    await setup()
    const input = wrapper.get('input')
    await input.trigger('focus'); await input.trigger('keydown', { key: 'ArrowDown' })
    await input.setValue('algodon')
    expect(input.attributes('aria-activedescendant')).toBe('view-result-0')
    await input.trigger('keydown', { key: 'Escape' })
    expect(input.attributes('aria-expanded')).toBe('false')
    await input.trigger('focus')
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); await flushPromises()
    expect(input.attributes('aria-expanded')).toBe('false')
  })
  it('respeta botones nativos y conserva 52 px de alto visual con una franja de 32 px', async () => {
    let geometry
    const overlay = {
      visible: true,
      getTitlebarAreaRect: () => ({ x: 0, y: 0, width: window.innerWidth - 140, height: 32 }),
      addEventListener: vi.fn((_event, listener) => { geometry = listener }), removeEventListener: vi.fn()
    }
    Object.defineProperty(navigator, 'windowControlsOverlay', { configurable: true, value: overlay })
    await setup()
    expect(wrapper.get('header').element.style.height).toBe('52px')
    expect(wrapper.get('header').element.style.paddingRight).toBe('140px')
    overlay.visible = false; geometry(); await flushPromises()
    expect(wrapper.get('header').classes()).not.toContain('overlay-active')
    wrapper.unmount(); wrapper = null
    expect(overlay.removeEventListener).toHaveBeenCalledWith('geometrychange', geometry)
  })
  it('cierra al hacer clic fuera aunque el contenido detenga la propagación', async () => {
    await setup()
    const input = wrapper.get('input')
    await input.trigger('focus')
    const outside = document.createElement('button')
    outside.addEventListener('click', event => event.stopPropagation())
    document.body.appendChild(outside)
    outside.click(); await flushPromises()
    expect(input.attributes('aria-expanded')).toBe('false')
    await input.trigger('focus')
    await wrapper.get('.titlebar-brand').trigger('click')
    expect(input.attributes('aria-expanded')).toBe('false')
  })
  it('conserva resultados al tocar la lista y cierra cuando la ventana pierde foco', async () => {
    await setup()
    const input = wrapper.get('input')
    await input.trigger('focus'); await flushPromises()
    document.querySelector('.results-heading').dispatchEvent(new Event('click', { bubbles: true }))
    await flushPromises()
    expect(input.attributes('aria-expanded')).toBe('true')
    window.dispatchEvent(new Event('blur')); await flushPromises()
    expect(input.attributes('aria-expanded')).toBe('false')
  })
  it('explica cómo integrar la barra solo si la app está instalada y el overlay está desactivado', async () => {
    let geometry
    const overlay = { visible: false, getTitlebarAreaRect: () => ({ x: 0, y: 0, width: 800, height: 32 }), addEventListener: (_event, listener) => { geometry = listener }, removeEventListener: vi.fn() }
    Object.defineProperty(navigator, 'windowControlsOverlay', { configurable: true, value: overlay })
    vi.stubGlobal('matchMedia', query => ({ matches: query === '(display-mode: standalone)' }))
    await setup()
    await wrapper.get('.overlay-guide-button').trigger('click')
    expect(wrapper.get('[role="status"]').text()).toContain('flecha hacia arriba')
    overlay.visible = true; geometry(); await flushPromises()
    expect(wrapper.find('.overlay-guide-button').exists()).toBe(false)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })
  it('cierra por pérdida de foco del campo sin necesitar clic DOM o blur de ventana', async () => {
    await setup()
    const input = wrapper.get('input')
    await input.trigger('focus'); await flushPromises()
    expect(input.attributes('aria-expanded')).toBe('true')
    await input.trigger('blur', { relatedTarget: null }); await flushPromises()
    expect(input.attributes('aria-expanded')).toBe('false')
  })
  it('desactiva el arrastre con lista abierta y restaura la barra al pulsar su fondo', async () => {
    const overlay = { visible: true, getTitlebarAreaRect: () => ({ x: 0, y: 0, width: 800, height: 32 }), addEventListener: vi.fn(), removeEventListener: vi.fn() }
    Object.defineProperty(navigator, 'windowControlsOverlay', { configurable: true, value: overlay })
    await setup()
    await wrapper.get('input').trigger('focus'); await flushPromises()
    expect(wrapper.get('header').classes()).toContain('palette-open')
    await wrapper.get('header').trigger('pointerdown'); await flushPromises()
    expect(wrapper.get('input').attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('header').classes()).not.toContain('palette-open')
    expect(wrapper.get('header').classes()).toContain('overlay-active')
  })
  it('permite elegir un resultado con el puntero sin que el cierre lo descarte', async () => {
    const router = await setup()
    await wrapper.get('input').trigger('focus')
    await wrapper.get('input').setValue('csv'); await flushPromises()
    document.querySelector('[role="option"]').dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }))
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/import-control')
  })
})
