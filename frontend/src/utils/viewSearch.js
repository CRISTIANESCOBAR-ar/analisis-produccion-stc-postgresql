import { navigationGroups } from '../navigation/views.js'

export const RECENT_VIEWS_KEY = 'stc.navigation.recent.v1'
export const normalizeViewText = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const aliases = {
  '/import-control': ['csv', 'importar', 'importaciones', 'cargar datos', 'sincronizar'],
  '/database-explorer': ['base de datos', 'tablas', 'consultas'],
  '/hvi': ['algodón', 'fardos', 'fibra'],
  '/analisis-calidad-fibra': ['algodón', 'fardos', 'hvi'],
  '/calibracion-revisores': ['revisores', 'inspección', 'calibración']
}

export function buildViewCatalog(routes) {
  const seen = new Set()
  return routes.filter(route => {
    if (!route.meta?.title || route.redirect || route.aliasOf || route.meta.searchable === false || /[:*]/.test(route.path) || seen.has(route.path)) return false
    seen.add(route.path)
    return true
  }).map(route => {
    const group = navigationGroups.find(group => group.links?.some(link => link.to === route.path))
    const link = group?.links.find(link => link.to === route.path)
    return {
      path: route.path, title: route.meta.title, group: group?.label || route.meta.group || 'Otras vistas',
      keywords: [...(Array.isArray(route.meta.keywords) ? route.meta.keywords : []), ...(aliases[route.path] || []), link?.label || '']
    }
  })
}

export function searchViews(catalog, query, recent = []) {
  const terms = normalizeViewText(query).split(/\s+/).filter(Boolean)
  if (!terms.length) {
    const recentViews = recent.map(path => catalog.find(view => view.path === path)).filter(Boolean)
    const recentPaths = new Set(recentViews.map(view => view.path))
    return [...recentViews, ...catalog.filter(view => !recentPaths.has(view.path))].slice(0, 8)
  }
  return catalog.map(view => {
    const title = normalizeViewText(view.title)
    const haystack = normalizeViewText([view.title, view.group, view.path, ...view.keywords].join(' '))
    return { view, score: terms.every(term => haystack.includes(term)) ? terms.reduce((score, term) => score + (title.startsWith(term) ? 4 : title.includes(term) ? 2 : 1), 0) : 0 }
  }).filter(result => result.score).sort((a, b) => b.score - a.score || a.view.title.localeCompare(b.view.title, 'es')).slice(0, 10).map(result => result.view)
}

export function readRecentViews(storage) {
  try {
    const value = JSON.parse(storage.getItem(RECENT_VIEWS_KEY) || '[]')
    return Array.isArray(value) ? [...new Set(value.filter(path => typeof path === 'string'))].slice(0, 8) : []
  } catch { return [] }
}
