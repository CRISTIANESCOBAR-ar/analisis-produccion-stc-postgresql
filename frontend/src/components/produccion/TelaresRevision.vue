<template>
  <section class="revision-page">
    <header class="page-header">
      <div><span class="eyebrow">TEJEDURÍA · CONTROL PREVENTIVO</span><h1>Telares a revisar</h1><p>Prioridades explicadas a partir de eficiencia y segunda calidad.</p></div>
      <form class="filters" @submit.prevent="load">
        <label>Fecha de corte<input v-model="end" type="date" :max="today" required /></label>
        <button :disabled="loading">{{ loading ? 'Consultando…' : 'Actualizar análisis' }}</button>
        <button type="button" class="pdf-button" :disabled="loading || exporting || dirty || !visibleRows.length" @click="downloadReport">{{ exporting ? 'Generando PDF…' : 'Descargar informe PDF' }}</button>
        <button type="button" :disabled="loading || exporting || dirty || !executiveRows.length" @click="downloadReport('executive')">Informe de prioridades PDF</button>
        <button type="button" :disabled="loading || exporting || copying || dirty || !executiveRows.length" @click="copyWhatsApp">{{ copying ? 'Copiando…' : 'Copiar resumen WhatsApp' }}</button>
      </form>
    </header>

    <details class="method">
      <summary>Criterios y umbrales del análisis</summary>
      <p>Compara los últimos 7 días hasta el corte con los 28 anteriores. Los umbrales iniciales son orientativos y se pueden ajustar. Todos los telares son del mismo modelo.</p>
      <div class="thresholds">
        <label>Umbral eficiencia (%)<input v-model.number="efficiencyTarget" type="number" min="0.1" max="100" step="0.1" /></label>
        <label>Límite segunda tejeduría (%)<input v-model.number="secondLimit" type="number" min="0.1" max="100" step="0.1" /></label>
        <label>Metros mínimos por indicador<input v-model.number="minMeters" type="number" min="1" max="1000000" /></label>
        <label>Días mínimos de eficiencia<input v-model.number="minDays" type="number" min="1" max="7" /></label>
      </div>
      <p>La eficiencia se calcula con la suma de puntos leídos / puntos teóricos. La referencia de otros telares usa el mismo artículo, trama y base de urdimbre, excluye el propio telar y exige al menos 50% de cobertura para alertar. El cambio histórico puede incluir cambios de artículo.</p>
      <p>Segunda = metros de segunda / metros revisados de primera y segunda. Para priorizar calidad se utiliza solamente la segunda asignada a tejeduría en el registro; si falta el sector, se consulta el catálogo de códigos. Se exigen metros suficientes para calidad, y además días medidos para eficiencia. La calidad se ubica en la fecha de fin de tejido, con revisión registrada hasta el corte; no se reemplaza esa fecha por la de revisión. La muestra de calidad puede estar incompleta y no representa cobertura de toda la producción.</p>
      <p>Puntaje: eficiencia baja +25; caída de 5 puntos +15; desvío de 5 puntos frente a comparables +15; segunda de tejeduría elevada +30; aumento de 2 puntos +15; repetición de eficiencia baja en los días mínimos +10. Alta desde 55, media desde 25. A igual puntaje, se priorizan los metros de segunda de tejeduría. Una alerta orienta la revisión; no determina una causa mecánica.</p>
    </details>

    <p v-if="error" role="alert" class="error">{{ error }} <button @click="load">Reintentar</button></p>
    <p v-if="exportError" role="alert" class="error">{{ exportError }}</p>
    <p v-if="copyStatus" role="status" class="copy-status">{{ copyStatus }}</p>
    <div v-if="copyError" role="alert" class="error copy-fallback">
      <p>{{ copyError }}</p>
      <textarea :value="manualCopyText" readonly rows="10" aria-label="Resumen de WhatsApp para copiar manualmente" @focus="$event.target.select()" />
    </div>
    <p v-if="exporting" role="status">Generando el informe con el filtro y los criterios aplicados…</p>
    <p v-if="loading" role="status" class="empty">Calculando tendencias de los 35 días…</p>
    <template v-if="report">
      <div class="period">Últimos 7 días: <strong>{{ date(report.options.start) }} — {{ date(report.options.end) }}</strong><span>Referencia: {{ date(report.options.baselineStart) }} — {{ date(report.options.baselineEnd) }}</span></div>
      <p v-if="dirty" class="notice">Cambiaste los criterios. Pulsa “Actualizar análisis” para aplicarlos.</p>
      <div class="cards">
        <article><span>Telares analizados</span><strong>{{ report.counts.total }}</strong></article>
        <article class="urgent"><span>Prioridad alta</span><strong>{{ report.counts.high }}</strong></article>
        <article><span>Con recomendación</span><strong>{{ report.counts.review }}</strong></article>
        <article><span>Con algún indicador insuficiente</span><strong>{{ report.counts.insufficient }}</strong></article>
      </div>
      <p v-if="hasWarnings" class="notice">Datos excluidos: {{ number(report.warnings.undatedQualityMeters, 0) }} m revisados sin fecha de fin de tejido; {{ number(report.warnings.unmappedQuality, 0) }} m de calidad sin telar reconocido; {{ report.warnings.unmappedProduction }} grupos de producción sin telar reconocido.</p>
      <div class="table-toolbar"><label>Mostrar<select v-model="filter"><option value="all">Todos los telares</option><option value="review">Con recomendación</option><option value="high">Prioridad alta</option><option value="insufficient">Datos insuficientes en algún indicador</option></select></label><span>{{ visibleRows.length }} resultados · ordenados por prioridad e impacto</span></div>
      <div class="table-scroll">
        <table>
          <thead><tr><th>Telar / prioridad</th><th>Eficiencia 7 días</th><th>Cambio vs. 28 días</th><th>Referencia comparable</th><th>Segunda total</th><th>Segunda tejeduría</th><th>Motivo de revisión</th></tr></thead>
          <tbody>
            <template v-for="row in visibleRows" :key="row.id">
              <tr :class="{ selected: selected === row.id }">
                <td><button class="loom-button" :aria-expanded="selected === row.id" @click="selected = selected === row.id ? null : row.id">{{ row.label }} <span aria-hidden="true">{{ selected === row.id ? '−' : '+' }}</span></button><span class="badge" :class="priorityClass(row.priority)">{{ row.priority }}</span><small>{{ row.score }} puntos</small></td>
                <td class="numeric"><strong>{{ percent(row.current.efficiency) }}</strong><small>{{ number(row.current.meters, 0) }} m · {{ row.current.efficiencyDays }} días medidos</small><small v-if="!row.sufficientEfficiency" class="muted-alert">Muestra insuficiente</small></td>
                <td class="numeric">{{ points(row.efficiencyDelta) }}<small>Antes: {{ percent(row.baseline.efficiency) }}</small></td>
                <td class="numeric">{{ percent(row.peer.reference) }}<small>{{ row.peer.peers }} otros telares · {{ percent(row.peer.coverage) }} comparable</small><small>Propia comparable: {{ percent(row.peer.efficiency) }}</small></td>
                <td class="numeric">{{ percent(row.current.secondPercent) }}<small>{{ number(row.current.secondMeters, 0) }} / {{ number(row.current.reviewed, 0) }} m revisados</small><small>{{ row.current.qualityDays }} {{ row.current.qualityDays === 1 ? 'fecha' : 'fechas' }} de fin de tejido</small></td>
                <td class="numeric"><strong>{{ percent(row.current.weavingSecondPercent) }}</strong><small>{{ number(row.current.weavingSecondMeters, 0) }} m · {{ points(row.qualityDelta) }}</small><small v-if="!row.sufficientQuality" class="muted-alert">Muestra insuficiente</small></td>
                <td class="reasons"><ul v-if="row.reasons.length"><li v-for="reason in row.reasons" :key="reason">{{ reason }}</li></ul><span v-else>{{ row.priority === 'Sin alerta' ? 'Sin desvíos según los criterios aplicados.' : 'Faltan días o metros para evaluar ambos indicadores.' }}</span></td>
              </tr>
              <tr v-if="selected === row.id" class="detail-row"><td colspan="7">
                <section class="detail">
                  <div class="detail-title"><h2>{{ row.label }} · evolución diaria</h2><router-link v-if="row.machines.length" :to="{ path: '/partidas-por-telar', query: { machine: row.machines[0], start: report.options.baselineStart, end: report.options.end } }">Ver partidas y turnos →</router-link></div>
                  <div class="charts">
                    <div v-for="metric in metrics" :key="metric.key" class="chart">
                      <h3>{{ metric.label }}</h3>
                      <svg viewBox="0 0 640 156" role="img" :aria-label="metric.label + ' diaria de ' + row.label">
                        <rect x="509" y="10" width="111" height="112" fill="#e8f3ef" />
                        <path d="M40 10V122H620" fill="none" stroke="#ccd6df" />
                        <text x="0" y="18">{{ ceiling(row, metric.key) }}%</text><text x="12" y="124">0%</text>
                        <path v-for="(path, index) in chartPaths(row, metric.key)" :key="index" :d="path" fill="none" :stroke="metric.color" stroke-width="2" />
                        <circle v-for="point in chartPoints(row, metric.key)" :key="point.day" :cx="point.x" :cy="point.y" r="3" :fill="metric.color"><title>{{ date(point.day) }}: {{ percent(point.value) }}</title></circle>
                        <text x="40" y="145">{{ date(report.options.baselineStart) }}</text><text x="500" y="145">Últimos 7 días</text>
                      </svg>
                      <small>Los días sin datos quedan vacíos.</small>
                    </div>
                  </div>
                  <div class="detail-columns">
                    <div><h3>Defectos de segunda · últimos 7 días</h3><ul v-if="row.defects.length"><li v-for="defect in row.defects" :key="defect.code + defect.sector">{{ defect.code || 'Sin código' }} · {{ defect.description }} · {{ number(defect.meters, 0) }} m <small>{{ defect.sector }}</small></li></ul><p v-else>Sin defectos de segunda registrados en la muestra.</p></div>
                    <div><h3>Datos para interpretar la alerta</h3><p>{{ row.current.days }} días con producción y {{ row.current.qualityDays }} con calidad vinculada. La calidad puede llegar después de la producción.</p><p v-if="row.current.missingEfficiency">{{ row.current.missingEfficiency }} registros sin puntos válidos excluidos de eficiencia.</p><p v-if="row.current.unknownSecondMeters">{{ number(row.current.unknownSecondMeters, 0) }} m de segunda con sector desconocido, excluidos de la alerta de tejeduría.</p><p>Paradas registradas: trama {{ number(row.current.weftStops, 0) }} · urdimbre {{ number(row.current.warpStops, 0) }}.</p><p>Partidas del período: {{ row.partidas.join(', ') || 'Sin producción registrada' }}.</p><p>Revisar el defecto predominante y los turnos afectados antes de atribuir una causa al telar.</p></div>
                  </div>
                </section>
              </td></tr>
            </template>
            <tr v-if="!visibleRows.length"><td colspan="7" class="empty">No hay telares para este período y filtro.</td></tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { downloadTelaresRevisionPdf, selectRevisionRows } from '../../utils/telaresRevisionPdf.js'
import { downloadTelaresExecutivePdf, selectExecutiveRows } from '../../utils/telaresRevisionExecutivePdf.js'
import { formatTelaresRevisionWhatsApp } from '../../utils/telaresRevisionWhatsApp.js'
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const yesterday = new Date(today + 'T12:00:00Z'); yesterday.setUTCDate(yesterday.getUTCDate() - 1)
const end = ref(yesterday.toISOString().slice(0, 10)), efficiencyTarget = ref(85), secondLimit = ref(3), minMeters = ref(500), minDays = ref(3)
const report = ref(null), loading = ref(false), error = ref(''), selected = ref(null), filter = ref('all')
const exporting = ref(false), exportError = ref('')
const copying = ref(false), copyStatus = ref(''), copyError = ref(''), manualCopyText = ref('')
let copyRequest = 0
let controller, request = 0
const params = () => ({ end: end.value, efficiencyTarget: efficiencyTarget.value, secondLimit: secondLimit.value, minMeters: minMeters.value, minDays: minDays.value })
const dirty = computed(() => report.value && Object.entries(params()).some(([key, value]) => value !== report.value.options[key]))
const hasWarnings = computed(() => report.value && Object.values(report.value.warnings).some(value => value > 0))
const visibleRows = computed(() => selectRevisionRows(report.value, filter.value))
const executiveRows = computed(() => selectExecutiveRows(report.value, filter.value))
watch([end, efficiencyTarget, secondLimit, minMeters, minDays, filter, report], () => {
  copyRequest++; copying.value = false; copyStatus.value = ''; copyError.value = ''; manualCopyText.value = ''
})
async function copyWhatsApp() {
  if (loading.value || exporting.value || copying.value || dirty.value || !executiveRows.value.length) return
  const current = ++copyRequest
  copying.value = true; copyStatus.value = ''; copyError.value = ''; manualCopyText.value = ''
  const message = formatTelaresRevisionWhatsApp(report.value, { filter: filter.value })
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
    await navigator.clipboard.writeText(message)
    if (current === copyRequest) copyStatus.value = 'Resumen copiado. Listo para pegar en WhatsApp junto con el PDF ejecutivo.'
  } catch {
    if (current === copyRequest) {
      copyError.value = 'No se pudo copiar automáticamente. Selecciona el texto y cópialo manualmente para pegarlo en WhatsApp.'
      manualCopyText.value = message
    }
  } finally { if (current === copyRequest) copying.value = false }
}
async function downloadReport(version = 'detailed') {
  const executive = version === 'executive'
  if (loading.value || exporting.value || dirty.value || !(executive ? executiveRows.value.length : visibleRows.value.length)) return
  exporting.value = true; exportError.value = ''
  const snapshot = JSON.parse(JSON.stringify(report.value)), appliedFilter = filter.value
  try { await (executive ? downloadTelaresExecutivePdf : downloadTelaresRevisionPdf)(snapshot, { filter: appliedFilter }) }
  catch { exportError.value = 'No se pudo generar el PDF. Vuelve a presionar ' + (executive ? 'Informe de prioridades PDF.' : 'Descargar informe PDF.') }
  finally { exporting.value = false }
}
const metrics = [{ key: 'efficiency', label: 'Eficiencia', color: '#21675f' }, { key: 'weavingSecondPercent', label: 'Segunda atribuida a tejeduría', color: '#b85f26' }]
const number = (value, decimals = 1) => value == null ? '—' : Number(value).toLocaleString('es-AR', { maximumFractionDigits: decimals })
const percent = value => value == null ? 'Sin datos' : number(value) + '%'
const points = value => value == null ? 'Sin referencia' : (Math.round(value * 10) > 0 ? '+' : '') + number(Math.round(value * 10) / 10 || 0) + ' pp'
const date = value => value ? value.slice(8, 10) + '/' + value.slice(5, 7) + '/' + value.slice(0, 4) : ''
const priorityClass = priority => ({ Alta: 'high', Media: 'medium', Seguimiento: 'follow', 'Sin alerta': 'normal' }[priority] || 'insufficient')
function ceiling(row, key) { return Math.ceil(Math.max(key === 'efficiency' ? 100 : 10, ...row.daily.map(d => d[key] ?? 0)) / 10) * 10 }
function chartPoints(row, key) {
  const max = ceiling(row, key)
  return row.daily.flatMap((d, index) => d[key] == null ? [] : [{ day: d.day, value: d[key], index, x: 40 + index / 34 * 580, y: 122 - d[key] / max * 112 }])
}
function chartPaths(row, key) {
  const paths = []; let previous = -2
  for (const point of chartPoints(row, key)) {
    const coordinate = `${point.x},${point.y}`
    if (point.index === previous + 1) paths[paths.length - 1] += ' L' + coordinate
    else paths.push('M' + coordinate)
    previous = point.index
  }
  return paths
}
watch([end, efficiencyTarget, secondLimit, minMeters, minDays], () => {
  controller?.abort(); request++; loading.value = false; error.value = ''
})
async function load() {
  controller?.abort()
  if (!end.value || end.value > today || !Number.isFinite(Date.parse(end.value)) || !(efficiencyTarget.value > 0 && efficiencyTarget.value <= 100) || !(secondLimit.value > 0 && secondLimit.value <= 100) || !(minMeters.value >= 1 && minMeters.value <= 1000000) || !Number.isInteger(minDays.value) || minDays.value < 1 || minDays.value > 7) { error.value = 'Revisa la fecha de corte y los umbrales del análisis.'; return }
  controller = new AbortController(); const current = ++request
  loading.value = true; error.value = ''; report.value = null; selected.value = null
  try {
    const response = await fetch('/api/produccion/telares-revision?' + new URLSearchParams(params()), { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(100000)]) })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'No se pudo consultar el análisis.')
    if (current === request) report.value = data
  } catch (e) { if (current === request) error.value = e.message }
  finally { if (current === request) loading.value = false }
}
onMounted(load)
onBeforeUnmount(() => { request++; copyRequest++; controller?.abort() })
</script>

<style scoped>
.revision-page{height:100%;overflow:auto;padding:16px;background:#f5f7f9;color:#23394a;font-size:13px}.page-header{display:flex;align-items:center;justify-content:space-between;gap:20px;background:white;border:1px solid #dce5eb;border-radius:10px;padding:16px}.eyebrow{color:#327569;font-size:10px;font-weight:700;letter-spacing:.12em}h1{font-size:23px;font-weight:650;margin:4px 0}p{line-height:1.6;margin:7px 0;color:#607285}.filters,.thresholds{display:flex;align-items:end;gap:12px;flex-wrap:wrap}label{display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:600}input,select,button{font:inherit;border:1px solid #c9d6df;border-radius:6px;padding:7px 10px;background:white}button{cursor:pointer;background:#21675f;color:white;font-weight:600;border-color:#21675f}button:disabled{opacity:.6;cursor:wait}.thresholds input{width:150px}.method{margin:12px 0;padding:10px 12px;border:1px solid #dce5eb;border-radius:8px;background:white;font-size:12px}.method summary{cursor:pointer;font-weight:600}.method p{max-width:1200px}.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:12px 0}.cards article{background:white;border:1px solid #dce5eb;border-radius:8px;padding:12px 16px}.cards span{display:block;font-size:11px;color:#607285}.cards strong{font-size:28px;font-weight:650;display:block;margin-top:5px}.urgent strong{color:#ae3e32}.period{display:flex;align-items:center;flex-wrap:wrap;gap:5px;font-size:12px}.period>span{margin-left:auto;color:#607285}.table-toolbar{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:14px 0 9px}.table-toolbar label{flex-direction:row;align-items:center}.table-toolbar>span{font-size:11px;color:#607285}.table-scroll{overflow:auto;border:1px solid #dce5eb;border-radius:9px;background:white}table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:12px}th{text-align:left;background:#eaf0f4;font-size:11px;color:#4c6377}th,td{padding:12px;border-bottom:1px solid #e2e9ee;vertical-align:top}.numeric{text-align:right;font-variant-numeric:tabular-nums}small{display:block;color:#728494;font-size:10px;line-height:1.5;margin-top:5px}.loom-button{display:flex;gap:15px;background:transparent;border:0;color:#21675f;padding:0;font-size:14px}.badge{display:inline-block;border-radius:5px;padding:3px 7px;font-size:10px;margin-top:8px;background:#eef1f4;color:#607285}.high{background:#fde8e4;color:#a8372c}.medium{background:#fff0d9;color:#995a16}.follow{background:#eaf0fc;color:#436a9b}.normal{background:#e7f4ed;color:#317958}.reasons{min-width:240px;max-width:380px;white-space:normal;line-height:1.6}.reasons ul{padding-left:14px;margin:0}.selected{background:#f0f6f4}.detail-row>td{padding:0;background:#eef4f5}.detail{padding:18px;white-space:normal;min-width:700px}.detail-title{display:flex;justify-content:space-between;gap:16px;align-items:center}h2{font-size:15px;margin:0}h3{font-size:12px;font-weight:650;margin:8px 0}a{color:#21675f;text-decoration:underline}.charts,.detail-columns{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:12px}.chart{padding:12px;background:white;border-radius:8px;border:1px solid #dce5eb}.chart svg{width:100%;max-height:200px}.chart text{font-size:10px;fill:#728494}.detail-columns ul{padding-left:15px;line-height:1.8}.detail-columns li small{display:inline;margin-left:8px}.notice{background:#fff6e6;color:#805c29;padding:9px 12px;border-radius:7px;font-size:12px}.muted-alert{color:#99651f}.error{padding:12px;background:#fdeeea;color:#9e392e;border-radius:8px}.error button{margin-left:12px}.empty{text-align:center;padding:35px;color:#728494}button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid #2c8a7a;outline-offset:3px}@media(max-width:800px){.revision-page{padding:10px}.page-header{align-items:start;flex-direction:column}.cards{grid-template-columns:repeat(2,1fr)}.period>span{margin-left:0}.table-toolbar{align-items:start;flex-direction:column}.detail-columns{grid-template-columns:1fr}.charts{gap:8px}}
</style>
<style scoped>
.copy-status{margin:0;padding:9px 12px;border:1px solid #b9d9ca;border-radius:7px;background:#edf7f1;color:#21675f;font-size:12px}.copy-fallback textarea{display:block;width:100%;box-sizing:border-box;padding:10px;border:1px solid #c9d6df;border-radius:6px;background:#fff;color:#23394a;font:inherit;font-size:12px;line-height:1.6;resize:vertical;white-space:pre-wrap}.copy-fallback p{color:inherit}.filters{justify-content:flex-end}
</style>
