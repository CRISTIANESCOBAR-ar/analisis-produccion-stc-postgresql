<template>
  <main class="fiber-page">
    <StockFibraSummary />
    <header v-if="view === 'data'" class="page-head">
      <div><p class="eyebrow">INTELIGENCIA OPERATIVA / PLANTA</p><h1>Informe de Planta</h1><p>Qué compramos, qué carga está definida y qué cambió.</p></div>
      <div class="actions"><button @click="switchMode" :disabled="loading">{{ demo ? 'Consultar datos reales' : 'Ver ejemplo del TXT' }}</button><button class="primary" @click="load" :disabled="loading">{{ loading ? 'Consultando…' : 'Actualizar' }}</button></div>
    </header>

    <div v-if="demo" class="notice demo" role="status"><strong>Ejemplo para validar la vista.</strong> Datos del TXT facilitado; no representan el estado actual de la planta.</div>
    <div v-if="view === 'data'" class="notice"><strong>HVI promedio registrado.</strong> Los perfiles describen los componentes informados. No contamos con la distribución de HVI individual de los fardos ni con una predicción de proceso validada.</div>
    <div v-if="error" class="notice danger" role="alert">{{ error }} <button @click="load">Reintentar</button></div>
    <div v-if="storageError" class="notice danger" role="alert">No se pudo guardar el seguimiento en este navegador. Las lecturas no quedarán conservadas.</div>

    <template v-if="data">
      <div v-if="view === 'data'" class="freshness"><span>Consulta: {{ dateTime(data.generatedAt) }}</span><span>Última importación: {{ data.importedAt ? dateTime(data.importedAt) : 'No disponible' }}</span><span>{{ data.sourceRows.toLocaleString('es-AR') }} movimientos · {{ demo ? 'Muestra del archivo' : 'Histórico importado' }}</span></div>
      <div class="view-switch"><button :class="{ chosen: view === 'report' }" @click="view = 'report'">Informe e interpretación</button><button :class="{ chosen: view === 'data' }" @click="view = 'data'">Explorar histórico y datos</button></div>
      <FibraNarrativeReport v-if="view === 'report'" :demo="demo" :revision="data.generatedAt" />
      <div v-show="view === 'data'">
      <section class="stats" aria-label="Resumen">
        <button @click="tab = 'all'; onlyNews = true"><span>Novedades sin revisar</span><strong>{{ tracking ? newsCount : '—' }}</strong><small>{{ tracking ? 'Respecto de tu revisión local' : 'Inicia el seguimiento para comparar' }}</small></button>
        <button @click="tab = 'NFE'; onlyNews = false"><span>Compras registradas</span><strong>{{ purchases.length }}</strong><small>{{ format(sum(purchases, 'kg'), 0) }} kg en el histórico</small></button>
        <button @click="tab = 'MIST'; onlyNews = false"><span>Cargas de Blendomat</span><strong>{{ loads.length }}</strong><small>{{ loads.filter(i => i.status === 'Sin entrada registrada').length }} sin entrada registrada</small></button>
        <button @click="tab = 'all'; onlyIssues = !onlyIssues; onlyNews = false"><span>Revisar información</span><strong>{{ items.filter(i => i.issues.length).length }}</strong><small>Cobertura, identificación o entrada</small></button>
      </section>
      <div class="tracking"><div><strong>{{ tracking ? 'Seguimiento de novedades activo' : 'Primera revisión del histórico' }}</strong><p>{{ tracking ? `Referencia iniciada: ${dateTime(tracking.startedAt)}. Conservamos lo no revisado, también después del fin de semana.` : 'Puedes explorar el histórico y luego tomarlo como referencia. No presentaremos todas las compras antiguas como novedades.' }}</p><small>Prototipo: lectura guardada solo en este navegador, sin usuarios ni avisos por sector todavía.</small></div><button v-if="!tracking" @click="startTracking">Tomar histórico como referencia</button></div>

      <section class="workspace">
        <div class="list-pane">
          <div class="filters"><div class="tabs"><button v-for="t in tabs" :key="t.value" :class="{ active: tab === t.value }" @click="tab = t.value">{{ t.label }}</button></div><input v-model="search" aria-label="Buscar compra, mezcla o lote" placeholder="Buscar productor, NF, mezcla o lote…" /><div class="checks"><label><input type="checkbox" v-model="onlyNews" /> Solo novedades</label><label><input type="checkbox" v-model="onlyIssues" /> Revisar información</label></div></div>
          <p class="list-caption">{{ filtered.length }} resultados · entradas ordenadas por fecha registrada, no por número de mezcla</p>
          <div class="cards">
            <button v-for="item in visible" :key="item.key" class="record" :class="{ selected: selected?.key === item.key }" @click="selectedKey = item.key">
              <div class="record-top"><span class="type">{{ item.kind === 'NFE' ? 'COMPRA DE ALGODÓN' : 'BLENDOMAT · MEZCLA / SEQ' }}</span><span v-if="isNews(item)" class="badge new">Nueva / actualizada</span></div>
              <h2>{{ item.label }}</h2><div class="record-meta">{{ format(item.bales, 0) }} fardos · {{ format(item.kg, 2) }} kg <span v-if="item.side">· Lado {{ item.side }}</span></div>
              <div class="record-bottom"><span class="badge" :class="{ warning: item.issues.length }">{{ item.issues.length ? 'Revisar información' : item.status }}</span><span>{{ item.kind === 'NFE' ? item.movementDate : [item.entryDate, item.entryHour].filter(Boolean).join(' ') || 'Ingreso sin confirmar' }}</span></div>
            </button>
            <p v-if="!filtered.length" class="empty">{{ onlyNews && !tracking ? 'Primero toma el histórico como referencia para iniciar las novedades.' : 'No hay registros para estos filtros.' }}</p>
            <button v-if="filtered.length > limit" @click="limit += 60">Mostrar 60 más</button>
          </div>
        </div>

        <article v-if="selected" class="detail">
          <div class="detail-heading"><div><p class="eyebrow">{{ selected.kind === 'NFE' ? 'INFORME DE COMPRA' : 'PERFIL DE CARGA' }}</p><h2>{{ selected.label }}</h2></div><button v-if="isNews(selected)" @click="markReviewed(selected)">Marcar revisado</button></div>
          <div class="detail-facts"><span><small>Estado</small>{{ selected.status }}</span><span><small>{{ selected.kind === 'NFE' ? 'Fecha de movimiento' : 'Entrada registrada' }}</small>{{ selected.kind === 'NFE' ? selected.movementDate : `${selected.entryDate || 'Sin fecha'} ${selected.entryHour || ''}` }}</span><span v-if="selected.kind === 'MIST'"><small>Turno / lado</small>{{ selected.shift || '—' }} / {{ selected.side || '—' }}</span><span><small>Lote de hilandería</small>{{ selected.yarnLots.join(', ') || 'No informado' }}</span></div>
          <div v-if="selected.issues.length" class="notice warning"><strong>Antes de interpretar el perfil</strong><ul><li v-for="issue in selected.issues" :key="issue">{{ issue }}</li></ul></div>
          <div v-if="selected.correctionCount" class="notice warning">{{ selected.correctionCount }} componente(s) con correcciones locales. El perfil usa valores efectivos; una corrección puede ser una estimación, no una medición instrumental.</div>
          <h3>Perfil HVI ponderado por kilos</h3><p class="muted">Promedio de los valores registrados; no es un ensayo de la carga ni permite evaluar variabilidad entre fardos.</p>
          <div class="metric-grid"><div v-for="metric in displayedMetrics" :key="metric.key" class="metric"><span>{{ metric.label }}</span><strong>{{ format(selected.values[metric.key]?.value, metric.digits) }} <small>{{ metric.unit }}</small></strong><small :class="{ incomplete: selected.values[metric.key]?.coverage < 0.999999 }">{{ format((selected.values[metric.key]?.coverage || 0) * 100, 0) }}% del peso conocido</small></div></div>
          <section v-if="selected.kind === 'MIST'" class="comparison"><h3>Cambio frente a la carga anterior del lado {{ selected.side || 'sin informar' }}</h3><template v-if="selected.previous"><p>{{ selected.previous.label }} · {{ dateTime(selected.previous.timestamp) }}</p><div class="deltas"><span v-for="metric in comparisonMetrics" :key="metric">{{ metric }} <strong>{{ delta(metric) }}</strong></span></div><p class="muted">Diferencias descriptivas. Sin límites de producto validados no se asigna criticidad industrial.</p></template><p v-else class="muted">No hay una entrada anterior comparable confirmada para este lado.</p></section>
          <section class="reading"><h3>Qué podemos concluir</h3><p>{{ selected.kind === 'NFE' ? 'Este perfil permite evaluar la fibra adquirida y compararla con el destino previsto. Todavía no hay una especificación de producto aplicada para aprobar o rechazar esta compra.' : 'Esta composición permite seguir la continuidad del perfil de fibra entre cargas. El ingreso registrado no confirma qué material está trabajando ahora.' }}</p><p class="muted">Previsión cuantitativa de cortes, eficiencia y calidad del hilo: pendiente de modelo entrenado y validado.</p></section>
          <h3>Composición registrada</h3><div class="table-wrap"><table><thead><tr><th>Productor / lote</th><th>Fardos</th><th>kg</th><th>Participación</th><th>SCI</th><th>STR</th><th>SF</th></tr></thead><tbody><tr v-for="(component, index) in selected.components" :key="index"><td><strong>{{ component.producer }}</strong><br /><span>{{ component.lot }}</span></td><td>{{ format(component.bales, 0) }}</td><td>{{ format(component.kg, 2) }}</td><td>{{ component.share === null ? '—' : `${format(component.share * 100, 1)}%` }}</td><td>{{ format(component.values.SCI, 1) }}</td><td>{{ format(component.values.STR, 2) }}</td><td>{{ format(component.values.SF, 2) }}</td></tr></tbody></table></div>
        </article>
        <div v-else class="detail empty">Selecciona una compra o carga para ver su perfil y composición.</div>
      </section>
      </div>
    </template>
    <p v-else-if="loading" class="empty" role="status">Consultando compras y cargas…</p>
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import FibraNarrativeReport from '../ensayos/FibraNarrativeReport.vue'
import StockFibraSummary from './StockFibraSummary.vue'
const view = ref('report')
const data = ref(null), error = ref(''), loading = ref(false), demo = ref(false), selectedKey = ref(''), search = ref(''), tab = ref('all'), onlyNews = ref(false), onlyIssues = ref(false), limit = ref(60), tracking = ref(null), storageError = ref(false)
const tabs = [{ value: 'all', label: 'Todo' }, { value: 'NFE', label: 'Compras' }, { value: 'MIST', label: 'Blendomat' }]
const displayedMetrics = [{ key: 'SCI', label: 'SCI', digits: 1 }, { key: 'MIC', label: 'Micronaire', digits: 2 }, { key: 'UHML', label: 'Longitud UHML', unit: 'mm', digits: 2 }, { key: 'UI', label: 'Uniformidad', unit: '%', digits: 2 }, { key: 'SF', label: 'Fibra corta', unit: '%', digits: 2 }, { key: 'STR', label: 'Resistencia', unit: 'g/tex', digits: 2 }, { key: 'ELG', label: 'Elongación', unit: '%', digits: 2 }, { key: 'MST', label: 'Humedad', unit: '%', digits: 2 }, { key: 'RD', label: 'Reflectancia Rd', digits: 2 }, { key: '+b', label: 'Amarillez +b', digits: 2 }, { key: 'MAT', label: 'Madurez MAT', digits: 2 }, { key: 'TrAR', label: 'Área de basura TrAR', digits: 2 }]
const comparisonMetrics = ['SCI', 'MIC', 'UHML', 'SF', 'STR']
const items = computed(() => data.value?.items || []), purchases = computed(() => items.value.filter(i => i.kind === 'NFE')), loads = computed(() => items.value.filter(i => i.kind === 'MIST'))
const isNews = item => Boolean(tracking.value && tracking.value.reviewed[item.key] !== item.version)
const newsCount = computed(() => items.value.filter(isNews).length)
const filtered = computed(() => items.value.filter(i => (tab.value === 'all' || i.kind === tab.value) && (!onlyNews.value || isNews(i)) && (!onlyIssues.value || i.issues.length) && `${i.label} ${i.lots.join(' ')} ${i.yarnLots.join(' ')}`.toLowerCase().includes(search.value.toLowerCase())))
const visible = computed(() => filtered.value.slice(0, limit.value))
const selected = computed(() => filtered.value.find(i => i.key === selectedKey.value) || filtered.value[0] || null)
const format = (value, digits = 2) => value === null || value === undefined || !Number.isFinite(value) ? '—' : value.toLocaleString('es-AR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const sum = (rows, field) => rows.reduce((s, r) => s + r[field], 0)
const dateTime = value => new Date(value).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'short', timeStyle: 'short' })
const storageKey = () => `stc-fibra-review-v1-${demo.value ? 'demo' : 'live'}`
function readTracking() { try { const stored = JSON.parse(localStorage.getItem(storageKey()) || 'null'); tracking.value = stored && typeof stored.reviewed === 'object' && stored.reviewed !== null && stored.startedAt ? stored : null } catch { tracking.value = null; storageError.value = true } }
function persist() { try { localStorage.setItem(storageKey(), JSON.stringify(tracking.value)) } catch { storageError.value = true } }
function startTracking() { tracking.value = { startedAt: new Date().toISOString(), reviewed: Object.fromEntries(items.value.map(i => [i.key, i.version])) }; persist() }
function markReviewed(item) { if (!tracking.value) return; tracking.value.reviewed[item.key] = item.version; persist() }
function delta(metric) { const current = selected.value.values[metric]?.value, previous = selected.value.previous?.values[metric]?.value; return current == null || previous == null ? '—' : `${current - previous > 0 ? '+' : ''}${format(current - previous, 3)}` }
async function load() {
  if (loading.value) return
  loading.value = true; error.value = ''
  try { const response = await fetch(`/api/produccion/fibra-overview${demo.value ? '?demo=1' : ''}`, { cache: 'no-store', signal: AbortSignal.timeout(20000) }); const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Error de consulta'); data.value = result }
  catch (e) { error.value = `${e.message}. ${data.value ? 'Se conserva la última consulta visible; puede estar desactualizada.' : 'Puedes abrir el ejemplo del TXT para validar la vista.'}` }
  finally { loading.value = false }
}
async function switchMode() { demo.value = !demo.value; data.value = null; selectedKey.value = ''; readTracking(); await load() }
watch([tab, search, onlyNews, onlyIssues], () => { limit.value = 60 })
let timer
onMounted(() => { readTracking(); load(); timer = setInterval(load, 60000) })
onUnmounted(() => clearInterval(timer))
</script>

<style scoped>
.view-switch{display:flex;justify-content:flex-end;gap:6px;margin:0 0 5px}.view-switch button{font-size:10px;padding:3px 7px;border:0;background:transparent;color:#64786d}.view-switch .chosen{background:transparent!important;color:#284f3c!important}.view-switch .chosen{background:#175b4d;color:white}.fiber-page{padding:8px 16px;max-width:1920px;margin:auto;color:#172d32;background:#f4f7f6;min-height:100%;font-size:14px}.page-head,.actions,.record-top,.record-bottom,.detail-heading,.tracking{display:flex;align-items:center;justify-content:space-between;gap:14px}.page-head{margin-bottom:12px}.eyebrow{font-size:10px;font-weight:800;letter-spacing:1.8px;color:#52746c;margin:0 0 7px}h1{font-size:30px;font-weight:750;letter-spacing:-1px;margin:0}h2{font-size:19px;font-weight:700;margin:7px 0}h3{font-size:14px;font-weight:750;margin:22px 0 9px}p{line-height:1.6;margin:5px 0}button{border:1px solid #cfddd7;border-radius:8px;padding:9px 13px;background:white;text-align:left;cursor:pointer;font:inherit}button:hover{border-color:#2c7969}button:disabled{opacity:.55;cursor:wait}.primary{background:#175b4d;color:white;border-color:#175b4d}.notice{padding:12px 16px;border:1px solid #d6e5dd;background:#eaf3ee;border-radius:9px;margin:10px 0;font-size:12px;line-height:1.6}.demo{background:#e7efff;border-color:#c8d9fa}.danger{background:#fff0ef;border-color:#efc3bd;color:#8c2e24}.warning{background:#fff6df!important;color:#855a16!important;border-color:#eedda9}.freshness{display:flex;flex-wrap:wrap;gap:8px 25px;color:#687d78;font-size:11px;margin:15px 0}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:20px 0}.stats button{display:flex;flex-direction:column;padding:17px 20px}.stats span{font-size:12px;color:#59716a}.stats strong{font-size:30px;line-height:1.6}.stats small{font-size:11px;color:#74857e}.tracking{padding:16px 20px;background:white;border:1px solid #dce5df;border-radius:10px;margin-bottom:20px}.tracking p,.tracking small{font-size:11px;color:#6b7e76}.workspace{display:grid;grid-template-columns:360px minmax(0,1fr);gap:20px;align-items:start}.filters{background:white;border:1px solid #dce5df;padding:14px;border-radius:10px}.tabs{display:flex;gap:5px;margin-bottom:12px}.tabs button{flex:1;text-align:center;border:none;background:#f2f5f3;font-size:12px}.tabs .active{background:#175b4d;color:white}.filters>input{width:100%;border:1px solid #d8e1dc;border-radius:6px;padding:10px;font:inherit;font-size:12px}.checks{display:flex;gap:15px;margin-top:12px;font-size:11px}.checks input{accent-color:#175b4d}.list-caption{font-size:10px;color:#6b7e76;margin:12px 2px}.cards{display:flex;flex-direction:column;gap:9px}.record{padding:15px;background:white;width:100%;border-color:#dce5df}.record.selected{border-color:#2d7a65;box-shadow:inset 3px 0 #2d7a65}.record .type{font-size:9px;letter-spacing:1px;color:#648277;font-weight:750}.record h2{font-size:16px}.record-meta{font-size:12px;color:#5f746d;margin-bottom:15px}.record-bottom{font-size:10px;flex-wrap:wrap;gap:8px}.badge{font-size:10px;border-radius:5px;background:#eef3f0;padding:4px 7px;color:#49665b}.badge.new{background:#e3edff;color:#315ba0}.detail{padding:25px;background:white;border:1px solid #dce5df;border-radius:12px;min-width:0}.detail-heading{align-items:flex-start}.detail-heading button{font-size:11px}.detail-facts{display:flex;flex-wrap:wrap;gap:20px;border-block:1px solid #edf0ee;padding:14px 0;margin:16px 0}.detail-facts span{font-size:12px}.detail-facts small{display:block;color:#789084;font-size:10px;margin-bottom:5px}.muted{color:#728278;font-size:11px}.metric-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin-top:15px}.metric{background:#f6f8f6;border:1px solid #edf0ec;border-radius:8px;padding:12px}.metric>span{font-size:10px;color:#637d71}.metric strong{display:block;font-size:21px;margin:8px 0}.metric strong small{font-size:10px;font-weight:400}.metric>small{font-size:9px;color:#768b7d}.metric .incomplete{color:#a35b17}.comparison,.reading{border-top:1px solid #edf0ee;margin-top:20px}.deltas{display:flex;flex-wrap:wrap;gap:9px;margin:12px 0}.deltas span{background:#f2f5f3;border-radius:6px;padding:8px 12px;font-size:11px}.deltas strong{margin-left:7px}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:11px}th{text-align:right;font-weight:600;font-size:10px;color:#6d8175;background:#f6f8f5}td,th{padding:11px 9px;border-bottom:1px solid #eaf0eb}td{text-align:right}td:first-child,th:first-child{text-align:left}td span{color:#7a8c80}.empty{text-align:center;padding:45px 20px;color:#7c8d82}ul{padding-left:20px;margin:7px 0}button:focus-visible,input:focus-visible{outline:2px solid #176d5b;outline-offset:3px}@media(min-width:1200px){.cards{max-height:1050px;overflow:auto}}@media(max-width:1100px){.workspace{grid-template-columns:300px minmax(0,1fr)}.metric-grid{grid-template-columns:repeat(3,1fr)}}@media(max-width:900px){.workspace{grid-template-columns:1fr}.page-head{align-items:flex-start;flex-direction:column}.stats{grid-template-columns:repeat(2,1fr)}.fiber-page{padding:16px}.tracking{align-items:flex-start;flex-direction:column}.metric-grid{grid-template-columns:repeat(3,1fr)}}@media(max-width:500px){.metric-grid{grid-template-columns:repeat(2,1fr)}.detail{padding:16px}.stats{gap:8px}.stats button{padding:12px}}
</style>
