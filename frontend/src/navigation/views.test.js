import { describe, expect, it } from 'vitest'
import { navigationGroups, menuEntries } from './views.js'
import { buildViewCatalog, searchViews } from '../utils/viewSearch.js'

const flatten = entries => entries.flatMap(entry => entry.children || [entry])

describe('navegación de Calidad', () => {
  it('mantiene las rutas de Calidad en ocho entradas, sin duplicaciones', () => {
    const group = navigationGroups.find(item => item.id === 'calidad')
    const menu = menuEntries(group)
    expect(menu.map(item => item.label)).toEqual([
      'Revisión', 'Auditoría', 'Mesa de Test', 'Calidad por sector',
      'Partidas', 'Defectos', 'Análisis de Tejeduría', 'Stock',
    ])
    const paths = flatten(menu).map(item => item.to)
    expect(paths).toHaveLength(19)
    expect(new Set(paths).size).toBe(19)
    expect(paths).toContain('/informe-gerencial-revision')
    expect(paths).toContain('/revision-cq')
    expect(paths.slice().sort()).toEqual(group.links.map(item => item.to).sort())
  })

  it('incluye Caída dentro de Telares y conserva ambas rutas en Producción', () => {
    const group = navigationGroups.find(item => item.id === 'produccion')
    const menu = menuEntries(group)
    const telares = menu.find(item => item.label === 'Telares a revisar')
    expect(telares.children.map(item => item.to)).toEqual(['/telares-a-revisar', '/caida-telares'])
    expect(flatten(menu).map(item => item.to).sort()).toEqual(group.links.map(item => item.to).sort())
  })

  it('conserva la búsqueda y el grupo de cada vista trasladada', () => {
    const groups = navigationGroups.filter(item => ['calidad', 'produccion'].includes(item.id))
    const routes = groups.flatMap(group => group.links.map(link => ({ path: link.to, meta: { title: link.label } })))
    const catalog = buildViewCatalog(routes)
    expect(catalog.find(item => item.path === '/performance-revisores').group).toBe('Control de Calidad')
    expect(catalog.find(item => item.path === '/caida-telares').group).toBe('Producción')
    expect(searchViews(catalog, 'caida telares').some(item => item.path === '/caida-telares')).toBe(true)
  })
})
