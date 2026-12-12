import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import PartidaTejeduria from './PartidaTejeduria.vue'

describe('PartidaTejeduria - Mensaje y Rango de Roladas (TDD)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn((url) => {
      if (url.includes('/rango-roladas')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            roladaMinima: '4875',
            roladaMaxima: '5649',
            totalRoladas: 774,
            fechasMinima: { inicio: '08/01/2024', fin: '10/01/2024' },
            fechasMaxima: { inicio: '16/10/2026', fin: '17/10/2026' }
          })
        })
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ encontrada: false })
      })
    }))
  })

  it('debe renderizar el contenedor con la fuente Segoe UI o Ubuntu', () => {
    const wrapper = mount(PartidaTejeduria)
    const card = wrapper.find('[data-testid="estado-inicial-card"]')
    expect(card.exists()).toBe(true)

    const fontStyle = card.attributes('style') || ''
    expect(fontStyle.toLowerCase()).toMatch(/segoe ui|ubuntu/)
  })

  it('debe informar la rolada más antigua y más nueva y sus fechas de producción ÍNDIGO', async () => {
    const wrapper = mount(PartidaTejeduria)
    // Esperar a que se resuelva onMounted
    await new Promise(r => setTimeout(r, 20))
    await wrapper.vm.$nextTick()

    const text = wrapper.text()
    expect(text).toContain('4875')
    expect(text).toContain('5649')
    expect(text).toContain('08/01/2024')
    expect(text).toContain('17/10/2026')
    expect(text.toLowerCase()).toContain('índigo')
  })

  it('debe permitir hacer clic en un ejemplo de partida para cargarla en el buscador', async () => {
    const wrapper = mount(PartidaTejeduria)
    await wrapper.vm.$nextTick()

    const chipEjemplo = wrapper.find('[data-testid="chip-ejemplo-5352"]')
    expect(chipEjemplo.exists()).toBe(true)

    await chipEjemplo.trigger('click')
    expect(wrapper.find('input[type="text"]').element.value).toBe('1-5352.16')
  })

  it('debe mostrar mensaje estilizado con Segoe UI / Ubuntu cuando una partida no es encontrada', async () => {
    const wrapper = mount(PartidaTejeduria)
    wrapper.vm.datos = { encontrada: false }
    wrapper.vm.inputPartidaBuscada = '9999999'
    await wrapper.vm.$nextTick()

    const notFound = wrapper.find('[data-testid="mensaje-no-encontrada"]')
    expect(notFound.exists()).toBe(true)
    const style = notFound.attributes('style') || ''
    expect(style.toLowerCase()).toMatch(/segoe ui|ubuntu/)
    expect(notFound.text()).toContain('9999999')
  })
})
