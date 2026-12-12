<template>
  <div class="spot-check-page">
    <header class="workspace-bar screen-only">
      <div class="view-title"><span>CONTROL DE CALIDAD</span><h1>Spot Check</h1></div>
      <form class="part-search" @submit.prevent="consult"><label for="sc-partida">Partida</label><input id="sc-partida" v-model="partida" placeholder="0565513" maxlength="12" autocomplete="off"><button type="submit" :disabled="loading || saving">{{ loading ? 'Consultando…' : 'Consultar' }}</button></form>
      <div class="workspace-actions"><button v-if="snapshot && !auditId" class="primary" :disabled="loading" @click="create">Iniciar auditoría</button><button v-if="auditId" class="primary" :disabled="loading || saving || !dirty" @click="save">{{ saving ? 'Guardando…' : 'Guardar cambios' }}</button><button v-if="snapshot" @click="print">Imprimir</button></div>
    </header>
    <p v-if="error" role="alert" class="message error screen-only">{{ error }}</p>
    <div v-if="history.length" class="history screen-only"><span>Auditorías guardadas de esta partida</span><button v-for="h in history" :key="h.id" :class="{active:h.id===auditId}" :disabled="loading || saving" @click="resume(h.id)">{{ h.auditor || 'Sin auditor asignado' }} · {{ dateTime(h.updated_at) }}</button></div>
    <div v-if="!snapshot && !loading" class="empty-state"><div class="sheet-icon" aria-hidden="true">▤</div><h2>Tarjetas de Spot Check</h2><p>Consultá una partida para ver las penalizaciones del revisor<br>y preparar la carga de los hallazgos del auditor.</p><p class="empty-note">Ingresá la partida de 7 dígitos o el código de stock de 8 dígitos.</p></div>
    <div v-if="loading && !snapshot" class="loading-state" role="status">Preparando tarjetas…</div>
    <template v-if="snapshot && draft">
      <div class="progress-bar screen-only"><span>{{ snapshot.pieces.length }} piezas · {{ fmt(snapshot.totals.meters) }} m · {{ snapshot.reviewers.join(', ') }}</span><span>{{ completed }} de {{ snapshot.pieces.length }} completas</span><span :class="{unsaved:dirty}" role="status">{{ auditId ? dirty ? 'Cambios sin guardar' : 'Guardado en la base' : 'Vista previa · Iniciá la auditoría para ingresar hallazgos' }}</span></div>
      <div class="paper">
        <header class="report-header">
          <div class="company-logo"><img :src="'/LogoSantana.jpg'" alt="Santana Textiles"></div>
          <div class="company-name"><strong>SANTANA TEXTIL CHACO S.A. - UNIDAD V</strong><span>AUDITORÍA SPOT CHECK - DETALLE DE DEFECTOS POR PIEZA</span></div>
          <div class="report-date"><span>Fecha</span><strong>{{ dateTime(snapshot.capturedAt) }}</strong></div>
        </header>
        <div class="report-details"><div><span>Partida:</span><strong>{{ snapshot.displayPartida }}</strong></div><div class="report-quality"><span>Calidad %:</span><strong>{{ fmt(snapshot.totals.firstQualityPercent, 1) }}</strong></div><div class="article-title"><span>Artículo:</span><strong>{{ articleTitle }}</strong></div><div class="report-density"><span>Pts/100 m²:</span><strong>{{ fmt(snapshot.totals.density, 2) }}</strong></div></div>
        <div class="auditor-name"><label for="sc-auditor">Auditor:</label><input id="sc-auditor" v-model="draft.auditor" maxlength="150" :disabled="!auditId || loading" placeholder="Nombre y apellido" @input="auditorChanged"></div>
        <nav class="piece-navigation screen-only" aria-label="Ir a una pieza"><span>Pieza</span><a v-for="p in snapshot.pieces" :key="p.seq" :href="'#pieza-' + p.seq" :class="{done:draft.pieces[p.seq].status==='Completa'}">{{ Number(p.seq) }}</a><span class="order-note" title="Se utiliza el orden inverso de los registros capturados, bajo la hipótesis acordada de carga secuencial del revisor.">Orden inverso del revisor</span></nav>
        <div class="cards"><SpotCheckCard v-for="p in snapshot.pieces" :key="p.seq" :piece="p" :audit="draft.pieces[p.seq]" :auditor="draft.auditor" :catalog="catalog" :readonly="!auditId || loading" @changed="markDirty" /></div>
        <footer class="report-summary screen-only"><span>{{ completed }} piezas completas de {{ snapshot.pieces.length }}</span><span>Metros auditados: <strong>{{ fmt(auditMeters) }}</strong></span><span>Puntos auditor: <strong>{{ completed ? fmt(auditPoints) : '—' }}</strong></span></footer>
      </div>
      <p class="screen-only footnote">Desvío provisorio: puntos auditor − puntos revisor. El porcentaje se calcula sobre los puntos originales, como en la tarjeta de Excel.</p>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import SpotCheckCard from './SpotCheckCard.vue'
import { emptySpotDraft, normalizeSpotPartida, spotPieceMetrics, validateSpotDraft, scNumber } from '@shared/spotCheck.js'
const route = useRoute(), router = useRouter()
const API = '/api/produccion/spot-check'
const partida = ref(String(route.query.partida || '')), snapshot = ref(null), draft = ref(null), auditId = ref(''), version = ref(0)
const loading = ref(false), saving = ref(false), dirty = ref(false), error = ref(''), history = ref([]), catalog = ref([])
const fmt = (n, digits = 0) => new Intl.NumberFormat('es-AR', { minimumFractionDigits: digits, maximumFractionDigits: digits || 2 }).format(n)
const dateTime = d => new Date(d).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
const articleTitle = computed(() => [snapshot.value.article.slice(0, 10), snapshot.value.color, '-', snapshot.value.name, snapshot.value.trama ? '- ' + snapshot.value.trama : ''].filter(Boolean).join(' '))
const completeMetrics = computed(() => snapshot.value?.pieces.map(p => ({ audit:draft.value.pieces[p.seq], metrics:spotPieceMetrics(p, draft.value.pieces[p.seq], draft.value.auditor) })).filter(p => p.metrics.ready) || [])
const completed = computed(() => completeMetrics.value.length)
const auditMeters = computed(() => completeMetrics.value.reduce((s, p) => s + scNumber(p.audit.meters), 0))
const auditPoints = computed(() => completeMetrics.value.reduce((s, p) => s + p.metrics.points, 0))
async function api(url, options) {
  const r = await fetch(API + url, options ? { ...options, headers:{'Content-Type':'application/json'}, body:JSON.stringify(options.body) } : undefined)
  const body = await r.json()
  if (!r.ok) throw new Error(body.error || 'No se pudo completar la operación.')
  return body
}
function mayDiscard() { return !dirty.value || window.confirm('Hay cambios sin guardar. ¿Querés descartarlos y continuar?') }
function assignAudit(a) { snapshot.value = a.snapshot; draft.value = a.draft; auditId.value = a.id; version.value = a.version; dirty.value = false; partida.value = a.partida }
async function refreshHistory(part) { history.value = await api('/auditorias?partida=' + encodeURIComponent(part)) }
async function consult() {
  if (saving.value || loading.value || !mayDiscard()) return
  error.value = ''
  let part
  try { part = normalizeSpotPartida(partida.value) } catch (e) { error.value = e.message; return }
  loading.value = true
  try {
    const next = await api('/partidas/' + part)
    // Replace only after a successful query: failed searches cannot discard current work.
    snapshot.value = next; draft.value = emptySpotDraft(next); auditId.value = ''; version.value = 0; dirty.value = false; partida.value = part; history.value = []
    await router.replace({ query:{ ...route.query, partida:part, auditoria:undefined } })
    await refreshHistory(part)
  } catch (e) { error.value = e.message }
  finally { loading.value = false }
}
async function create() {
  if (loading.value) return
  loading.value = true; error.value = ''
  try { const a = await api('/auditorias', { method:'POST', body:{ partida:snapshot.value.partida } }); assignAudit(a); await router.replace({ query:{ ...route.query, partida:a.partida, auditoria:a.id } }); await refreshHistory(a.partida) }
  catch (e) { error.value = e.message }
  finally { loading.value = false }
}
async function resume(id, initial = false) {
  if ((!initial && !mayDiscard()) || saving.value || loading.value) return
  loading.value = true; error.value = ''
  try { const a = await api('/auditorias/' + encodeURIComponent(id)); assignAudit(a); await router.replace({ query:{ ...route.query, partida:a.partida, auditoria:a.id } }); await refreshHistory(a.partida) }
  catch (e) { error.value = e.message }
  finally { loading.value = false }
}
function markDirty() { dirty.value = true }
function auditorChanged() { for (const p of Object.values(draft.value.pieces)) p.status = 'Pendiente'; markDirty() }
async function save() {
  if (saving.value || !auditId.value || !dirty.value) return
  error.value = ''
  let payload
  try { payload = validateSpotDraft(snapshot.value, draft.value) } catch (e) { error.value = e.message; return }
  saving.value = true
  const sent = JSON.stringify(payload)
  try {
    const result = await api('/auditorias/' + auditId.value, { method:'PUT', body:{version:version.value, draft:payload} })
    version.value = result.version
    const saved = history.value.find(a => a.id === auditId.value)
    if (saved) { saved.auditor = payload.auditor; saved.updated_at = result.updated_at; saved.version = result.version }
    dirty.value = JSON.stringify(validateSpotDraft(snapshot.value, draft.value)) !== sent
  } catch (e) { error.value = e.message }
  finally { saving.value = false }
}
function beforeUnload(e) { if (dirty.value || saving.value) { e.preventDefault(); e.returnValue = '' } }
function print() { window.print() }
onBeforeRouteLeave(() => !saving.value && mayDiscard())
onMounted(async () => {
  window.addEventListener('beforeunload', beforeUnload)
  api('/catalogo').then(r => { catalog.value = r }).catch(() => { /* Manual code/description entry remains available. */ })
  if (route.query.auditoria) await resume(String(route.query.auditoria), true)
  else if (partida.value) await consult()
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
</script>

<style scoped>
.spot-check-page{min-height:100%;padding:14px 22px 28px;background:#eef0f3;color:#1f2937;font-family:'Segoe UI',sans-serif}.workspace-bar{display:flex;align-items:center;gap:24px;flex-wrap:wrap;max-width:1160px;margin:0 auto 14px}.view-title span{font-size:9px;font-weight:700;letter-spacing:1.1px;color:#6b7280}.view-title h1{font-size:22px;font-weight:700;line-height:1.15;margin:0}.part-search{display:flex;align-items:center;gap:8px;margin-left:10px}.part-search label{font-size:12px;color:#6b7280}.part-search input{width:125px;background:white;border:1px solid #cbd0d8;border-radius:4px;padding:6px 9px;font-size:13px}.workspace-actions{display:flex;gap:7px;margin-left:auto}button{font:inherit;font-size:12px;border:1px solid #cbd0d8;border-radius:4px;padding:6px 12px;background:white;cursor:pointer}button:hover{background:#f7f8fa}button.primary,.part-search button{background:#283d65;color:white;border-color:#283d65}button:disabled{opacity:.45;cursor:default}.message{max-width:1160px;margin:8px auto;padding:9px 12px;font-size:13px;border:1px solid}.error{background:#fef2f2;color:#991b1b;border-color:#fecaca}.history{max-width:1160px;margin:0 auto 10px;display:flex;gap:7px;align-items:center;flex-wrap:wrap;font-size:11px;color:#6b7280}.history button{font-size:11px;padding:4px 8px}.history button.active{background:#e4eaf3;border-color:#8297b8;color:#283d65}.progress-bar{max-width:1160px;margin:0 auto 7px;display:flex;justify-content:space-between;gap:12px;font-size:11px;color:#6b7280}.progress-bar .unsaved{color:#92400e;font-weight:600}.paper{max-width:1160px;margin:0 auto;background:#fff;padding:22px 24px 24px;box-shadow:0 1px 6px #1f29370f}.report-header{display:grid;grid-template-columns:112px 1fr 190px;border:1px solid #d1d5db;min-height:72px}.company-logo{display:flex;justify-content:center;align-items:center;border-right:1px solid #d1d5db}.company-logo img{width:60px;max-height:65px;object-fit:contain}.company-name{display:flex;flex-direction:column;text-align:center;justify-content:center;color:#757171}.company-name strong{font-size:15px;font-weight:700;padding:7px}.company-name span{border-top:1px solid #d1d5db;padding:7px;font-size:12px}.report-date{display:flex;flex-direction:column;text-align:center;border-left:1px solid #d1d5db;font-size:13px}.report-date span{padding:6px;border-bottom:1px solid #d1d5db}.report-date strong{padding:8px 4px;color:#757171}.report-details{display:grid;grid-template-columns:1fr auto;gap:6px 18px;padding:15px 8px 8px;border-bottom:1px solid #e5e7eb}.report-details>div{display:flex;align-items:center;gap:8px}.report-details span{color:#6b7280;font-size:13px}.report-details strong{font-size:18px;font-weight:700}.report-quality,.report-density{justify-content:flex-end}.article-title strong{font-size:17px}.auditor-name{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin:10px 8px 16px;font-size:13px}.auditor-name label{color:#6b7280}.auditor-name input{width:38%;background:#fff9e6;border:0;border-bottom:1px solid #d1d5db;padding:6px 9px;font-weight:600;color:#1f2937}.auditor-name input:disabled{opacity:1}.piece-navigation{display:flex;align-items:center;flex-wrap:wrap;gap:5px;font-size:11px;margin:0 0 14px;color:#6b7280}.piece-navigation>a{display:inline-flex;align-items:center;justify-content:center;border:1px solid #d1d5db;width:25px;height:23px;background:#fff;color:#4b5563;text-decoration:none;border-radius:3px}.piece-navigation>a.done{background:#f0fdf4;border-color:#86b79a;color:#166534}.order-note{margin-left:auto;font-size:10px;color:#9ca3af}.cards{display:grid;gap:20px}.report-summary{display:flex;gap:18px;flex-wrap:wrap;justify-content:space-between;color:#6b7280;font-size:12px;padding:16px 0 0}.report-summary strong{color:#1f2937}.footnote{max-width:1160px;margin:10px auto;color:#6b7280;font-size:10px}.empty-state,.loading-state{text-align:center;margin:90px auto;color:#6b7280}.empty-state h2{font-size:20px;color:#374151;font-weight:600;margin:8px 0}.empty-state p{font-size:13px;line-height:1.8}.empty-note{color:#9ca3af;font-size:11px!important}.sheet-icon{font-size:45px;color:#8090aa}
@media(max-width:1000px){.spot-check-page{padding:12px}.paper{padding:15px}.workspace-bar{gap:15px}.report-header{grid-template-columns:80px 1fr 145px}.company-name strong{font-size:12px}.company-name span{font-size:10px}.report-date{font-size:11px}}
@media(max-width:680px){.spot-check-page{padding:10px 6px}.paper{padding:10px}.workspace-bar{gap:10px;padding:0 5px}.part-search{margin-left:0}.workspace-actions{margin-left:0}.report-header{grid-template-columns:57px 1fr}.company-logo img{width:43px}.company-name strong{font-size:10px}.company-name span{font-size:9px}.report-date{grid-column:1/-1;flex-direction:row;justify-content:center;gap:12px;border-left:0;border-top:1px solid #d1d5db;align-items:center}.report-date span{border:0;padding:4px}.report-date strong{padding:4px}.report-details{grid-template-columns:1fr;gap:5px;padding:10px 0}.article-title{grid-row:2}.article-title strong{font-size:13px}.report-details strong{font-size:15px}.report-details span{font-size:11px}.report-quality,.report-density{justify-content:flex-start}.report-details>div{align-items:baseline}.auditor-name{justify-content:flex-start;margin:10px 0}.auditor-name input{width:100%}.progress-bar{flex-wrap:wrap;padding:0 5px;gap:4px}.order-note{margin-left:0;width:100%}.cards{gap:14px}}
@media print{.screen-only{display:none!important}.spot-check-page{padding:0;background:#fff}.paper{max-width:none;padding:0;box-shadow:none}.report-header{min-height:55px;grid-template-columns:75px 1fr 135px}.company-logo img{width:44px;height:50px}.company-name strong{font-size:11px}.company-name span{font-size:9px}.report-date{font-size:10px}.report-details{padding:8px 4px}.report-details strong,.article-title strong{font-size:13px}.report-details span{font-size:10px}.auditor-name{margin:6px 0 10px}.auditor-name input{font-size:11px}.cards{display:block}.spot-check-page{print-color-adjust:exact;-webkit-print-color-adjust:exact}:global(body:has(.spot-check-page)){overflow:visible!important}:global(body:has(.spot-check-page) #app){height:auto!important}:global(body:has(.spot-check-page) #app>div){height:auto!important;overflow:visible!important}:global(body:has(.spot-check-page) #app>div>div){overflow:visible!important}:global(body:has(.spot-check-page) main.main-scroll){overflow:visible!important}:global(body:has(.spot-check-page) aside),:global(body:has(.spot-check-page) .titlebar-container){display:none!important}}
</style>
