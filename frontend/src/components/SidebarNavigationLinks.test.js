// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import SidebarNavigationLinks from './SidebarNavigationLinks.vue'
import { menuEntries, navigationGroups } from '../navigation/views.js'

describe('enlaces agrupados del menú', () => {
  it('abre la sección de la ruta activa y permite acceder a otra vista', async () => {
    const group = navigationGroups.find(item => item.id === 'calidad')
    const entries = menuEntries(group)
    const links = entries.flatMap(entry => entry.children)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: links.map(link => ({ path: link.to, component: { template: '<div />' } })),
    })
    await router.push('/desempeno-revisores')
    await router.isReady()
    const wrapper = mount(SidebarNavigationLinks, { props: { entries }, global: { plugins: [router] } })
    const sections = wrapper.findAll('details')
    expect(sections).toHaveLength(8)
    expect(sections[0].element.open).toBe(true)
    expect(wrapper.find('[aria-current="page"]').attributes('href')).toBe('/desempeno-revisores')
    await sections[5].find('summary').trigger('click')
    expect(sections[5].element.open).toBe(true)
    await wrapper.find('a[href="/defecto-tejeduria"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/defecto-tejeduria')
    wrapper.unmount()
  })
})
