<template>
  <header ref="barRef" class="titlebar-container" :class="{ 'overlay-active': overlayVisible, 'palette-open': isOpen }" :style="barStyle" aria-label="Navegación de vistas">
    <div class="titlebar-left">
      <div class="nav-buttons">
        <button type="button" aria-label="Atrás" title="Atrás" @click="router.back()">‹</button>
        <button type="button" aria-label="Adelante" title="Adelante" @click="router.forward()">›</button>
      </div>
      <span class="titlebar-brand">Santana STC</span>
    </div>
    <div ref="searchContainerRef" class="search-container" @click="openPalette">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
      <input ref="searchInput" v-model="searchQuery" class="palette-input" type="text" placeholder="Buscar una vista…" aria-label="Buscar una vista" role="combobox" aria-autocomplete="list" :aria-expanded="isOpen" aria-controls="view-search-results" :aria-activedescendant="isOpen && filteredResults.length ? `view-result-${selectedIndex}` : undefined" autocomplete="off" spellcheck="false" @focus="openPalette" @blur="handleSearchBlur" @keydown.down.prevent="navigateResults(1)" @keydown.up.prevent="navigateResults(-1)" @keydown.enter.prevent="selectResult" @keydown.esc.stop.prevent="closePalette" @keydown.tab="closePalette(false)" />
      <kbd>Ctrl K</kbd>
    </div>
    <div class="titlebar-spacer">
      <button v-if="showOverlayGuide" type="button" class="overlay-guide-button" @click="showGuide = !showGuide" :aria-expanded="showGuide">Integrar barra de título</button>
    </div>
  </header>
  <div v-if="showGuide && showOverlayGuide" class="overlay-guide" role="status">
    Para integrar el buscador, pulsa la flecha hacia arriba junto a los controles de la ventana (a la izquierda del icono de extensiones).
    Esa opción oculta el título nativo y habilita la barra de la app. Recargar la página no cambia esa preferencia del navegador.
    <button type="button" @click="showGuide = false" aria-label="Cerrar indicación">Cerrar</button>
  </div>
  <Teleport to="body">
    <div v-if="isOpen" ref="dropdownRef" class="view-search-dropdown" :style="dropdownStyle">
      <div class="results-heading">{{ searchQuery.trim() ? 'Vistas encontradas' : recentViews.length ? 'Recientes y otras vistas' : 'Ir a una vista' }}</div>
      <ul id="view-search-results" role="listbox" aria-label="Vistas" class="results-list">
        <li v-for="(result, index) in filteredResults" :id="`view-result-${index}`" :key="result.path" role="option" :aria-selected="selectedIndex === index" :class="{ selected: selectedIndex === index }" @pointerdown.prevent="goToRoute(result.path)" @mouseenter="selectedIndex = index">
          <span class="result-title">{{ result.title }}</span><span class="result-group">{{ result.group }}</span>
        </li>
      </ul>
      <p v-if="!filteredResults.length" class="no-results">No hay vistas para “{{ searchQuery }}”.</p>
      <div class="results-footer">↑ ↓ para elegir · Enter para abrir · Esc para cerrar</div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { buildViewCatalog, searchViews, readRecentViews, RECENT_VIEWS_KEY } from '../utils/viewSearch.js'

const router = useRouter()
const barRef = ref(null), searchInput = ref(null), searchContainerRef = ref(null), dropdownRef = ref(null)
const searchQuery = ref(''), isOpen = ref(false), selectedIndex = ref(0), recentViews = ref([])
const overlayVisible = ref(false), overlayRect = ref(null)
const installedMode = ref(false), overlaySupported = ref(false), showGuide = ref(false)
const showOverlayGuide = computed(() => installedMode.value && overlaySupported.value && !overlayVisible.value)
const dropdownPos = ref({ top: 52, left: 8, width: 400 })
let overlay, observer, frame
const searchableRoutes = computed(() => buildViewCatalog(router.getRoutes()))
const filteredResults = computed(() => searchViews(searchableRoutes.value, searchQuery.value, recentViews.value))
const dropdownStyle = computed(() => ({ top: `${dropdownPos.value.top}px`, left: `${dropdownPos.value.left}px`, width: `${dropdownPos.value.width}px` }))
const barStyle = computed(() => {
  if (!overlayVisible.value || !overlayRect.value) return {}
  const rect = overlayRect.value
  return { paddingLeft: `${Math.max(12, rect.x)}px`, paddingRight: `${Math.max(12, window.innerWidth - rect.x - rect.width)}px`, height: `${Math.max(52, rect.y + rect.height)}px` }
})
function updateDropdownPos() {
  if (!searchContainerRef.value) return
  const rect = searchContainerRef.value.getBoundingClientRect()
  const width = Math.min(Math.max(rect.width, 300), Math.max(0, window.innerWidth - 16))
  dropdownPos.value = { top: rect.bottom + 6, left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)), width }
}
function scheduleLayout() {
  if (frame) cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    frame = null
    overlayVisible.value = !!overlay?.visible
    installedMode.value = ['standalone', 'window-controls-overlay'].some(mode => window.matchMedia?.(`(display-mode: ${mode})`).matches)
    overlayRect.value = overlayVisible.value ? overlay.getTitlebarAreaRect() : null
    if (overlayVisible.value) showGuide.value = false
    nextTick(updateDropdownPos)
  })
}
function remember(path) {
  if (!searchableRoutes.value.some(view => view.path === path)) return
  recentViews.value = [path, ...recentViews.value.filter(item => item !== path)].slice(0, 8)
  try { localStorage.setItem(RECENT_VIEWS_KEY, JSON.stringify(recentViews.value)) } catch { /* Navegación disponible sin almacenamiento. */ }
}
function openPalette() {
  if (!isOpen.value) { isOpen.value = true; selectedIndex.value = 0 }
  nextTick(() => {
    if (!isOpen.value) return
    updateDropdownPos(); searchInput.value?.focus()
  })
}
function closePalette(blur = true) {
  isOpen.value = false
  if (blur) searchInput.value?.blur()
}
function navigateResults(direction) {
  if (!isOpen.value) { openPalette(); return }
  const total = filteredResults.value.length
  if (total) selectedIndex.value = (selectedIndex.value + direction + total) % total
}
async function goToRoute(path) {
  const failure = await router.push(path)
  if (!failure || router.currentRoute.value.path === path) remember(path)
  closePalette(); searchQuery.value = ''; selectedIndex.value = 0
}
function selectResult() {
  const result = filteredResults.value[selectedIndex.value]
  if (isOpen.value && result) goToRoute(result.path)
}
function handleGlobalKeydown(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !event.isComposing) {
    event.preventDefault(); openPalette()
  }
}
function handleOutside(event) {
  const path = event.composedPath?.() || []
  const inside = element => element && (path.includes(element) || element.contains(event.target))
  if (!inside(searchContainerRef.value) && !inside(dropdownRef.value)) closePalette()
}
function handleWindowBlur() { closePalette() }
function handleSearchBlur(event) {
  // La barra nativa puede quitar foco sin emitir pointerdown dentro del DOM.
  if (!dropdownRef.value?.contains(event.relatedTarget)) closePalette(false)
}
watch(searchQuery, () => { selectedIndex.value = 0 })
watch(filteredResults, () => { selectedIndex.value = Math.min(selectedIndex.value, Math.max(0, filteredResults.value.length - 1)) })
watch(selectedIndex, () => nextTick(() => dropdownRef.value?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })))
watch(() => router.currentRoute.value.path, path => { remember(path); closePalette(false) })
onMounted(() => {
  try { recentViews.value = readRecentViews(window.localStorage) } catch { recentViews.value = [] }
  remember(router.currentRoute.value.path)
  overlay = navigator.windowControlsOverlay
  overlaySupported.value = !!overlay
  overlay?.addEventListener('geometrychange', scheduleLayout)
  window.addEventListener('keydown', handleGlobalKeydown)
  window.addEventListener('resize', scheduleLayout)
  document.addEventListener('pointerdown', handleOutside, true)
  document.addEventListener('click', handleOutside, true)
  window.addEventListener('blur', handleWindowBlur)
  if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(updateDropdownPos); observer.observe(searchContainerRef.value) }
  scheduleLayout()
})
onUnmounted(() => {
  overlay?.removeEventListener('geometrychange', scheduleLayout)
  window.removeEventListener('keydown', handleGlobalKeydown)
  window.removeEventListener('resize', scheduleLayout)
  document.removeEventListener('pointerdown', handleOutside, true)
  document.removeEventListener('click', handleOutside, true)
  window.removeEventListener('blur', handleWindowBlur)
  observer?.disconnect()
  if (frame) cancelAnimationFrame(frame)
})
</script>

<style scoped>
.titlebar-container { height: 52px; min-height: 52px; box-sizing: border-box; display: grid; grid-template-columns: minmax(64px, 1fr) minmax(160px, 640px) minmax(0, 1fr); align-items: center; gap: 12px; padding: 0 12px; flex: none; width: 100%; background: #0f172a; color: #e2e8f0; border-bottom: 1px solid #29384e; font: 14px 'Segoe UI', system-ui, sans-serif; position: relative; z-index: 40; user-select: none; }
.overlay-active { app-region: drag; -webkit-app-region: drag; }
/* Mientras está abierta la lista, el fondo de la barra debe entregar el clic
   al DOM: una región nativa de arrastre lo consume antes de handleOutside. */
.titlebar-container.palette-open { app-region: no-drag; -webkit-app-region: no-drag; }
.titlebar-left { min-width: 0; display: flex; align-items: center; gap: 12px; overflow: hidden; }
.titlebar-brand { font-size: 12px; font-weight: 600; white-space: nowrap; color: #cbd5e1; }
.nav-buttons { display: flex; gap: 2px; flex: none; }
.nav-buttons button { width: 28px; height: 28px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: #cbd5e1; font: 24px/24px 'Segoe UI', sans-serif; cursor: pointer; }
.nav-buttons button:hover { background: #334155; color: white; }
.search-container { width: 100%; min-width: 0; height: 34px; box-sizing: border-box; display: flex; gap: 8px; align-items: center; padding: 0 10px; border: 1px solid #475569; border-radius: 6px; background: #243247; cursor: text; }
.search-container:focus-within { border-color: #93c5fd; box-shadow: 0 0 0 1px #93c5fd; background: #1e293b; }
.search-container svg { flex: none; color: #cbd5e1; }
.search-container .palette-input { appearance: none; -webkit-appearance: none; box-sizing: border-box; flex: 1; min-width: 0; width: 100%; height: 20px; min-height: 0 !important; padding: 0 !important; margin: 0 !important; border: 0 !important; outline: none; box-shadow: none; background: transparent; color: #f1f5f9; font: 14px/20px 'Segoe UI', system-ui, sans-serif; }
.palette-input::placeholder { color: #cbd5e1; opacity: 1; }
.search-container kbd { flex: none; padding: 1px 5px; border: 1px solid #64748b; border-radius: 3px; color: #cbd5e1; font: 11px/16px 'Segoe UI', system-ui, sans-serif; }
.search-container, .nav-buttons, .view-search-dropdown { app-region: no-drag; -webkit-app-region: no-drag; }
.nav-buttons button:focus-visible { outline: 2px solid #93c5fd; outline-offset: 1px; }
.view-search-dropdown { position: fixed; z-index: 9999; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 8px; background: white; color: #1e293b; box-shadow: 0 12px 32px #0f172a30; overflow: hidden; font: 14px/20px 'Segoe UI', system-ui, sans-serif; }
.results-heading, .results-footer { padding: 8px 12px; font-size: 12px; color: #64748b; background: #f8fafc; }
.results-footer { border-top: 1px solid #e2e8f0; }
.results-list { list-style: none; margin: 0; padding: 4px; max-height: min(55vh, 420px); overflow-y: auto; }
.results-list li { display: flex; align-items: center; gap: 12px; justify-content: space-between; padding: 10px; border-radius: 4px; cursor: pointer; }
.results-list li.selected { background: #eff6ff; color: #1d4ed8; }
.result-title { min-width: 0; font-weight: 500; }
.result-group { flex: none; color: #64748b; font-size: 11px; }
.no-results { padding: 12px; margin: 0; }
.titlebar-spacer { min-width: 0; text-align: right; }
.overlay-guide-button { app-region: no-drag; -webkit-app-region: no-drag; background: transparent; color: #cbd5e1; border: 1px solid #475569; border-radius: 4px; padding: 4px 7px; font-size: 11px; cursor: pointer; }
.overlay-guide { position: fixed; top: 58px; right: 12px; max-width: min(460px, calc(100vw - 24px)); padding: 12px; border: 1px solid #94a3b8; border-radius: 6px; background: #f8fafc; color: #0f172a; z-index: 10000; box-shadow: 0 6px 18px #0f172a20; font: 13px/20px 'Segoe UI', system-ui, sans-serif; }
.overlay-guide button { display: block; margin-top: 8px; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 8px; cursor: pointer; }
@media (max-width: 1200px) { .titlebar-brand { display: none; } }
@media (max-width: 600px) { .titlebar-container { grid-template-columns: 58px minmax(0, 1fr); gap: 6px; } .titlebar-spacer, .search-container kbd { display: none; } .result-group { max-width: 100px; white-space: normal; text-align: right; } }
@media (display-mode: window-controls-overlay) { .titlebar-container { min-height: max(52px, env(titlebar-area-height, 0px)); padding-left: max(12px, env(titlebar-area-x, 0px)); padding-right: max(12px, calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100vw))); app-region: drag; -webkit-app-region: drag; } }
</style>
