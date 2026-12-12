<template>
  <section class="stock-summary" aria-label="Lectura rápida del stock de fibra">
    <div class="mode-actions"><button @click="legacy = !legacy">{{ legacy ? 'Volver al resumen' : 'Vista anterior' }}</button></div>
    <StockFibraProjection v-if="legacy" />
    <template v-else>
      <header><div><p class="kicker">ALGODÓN · DISPONIBILIDAD Y PERFIL DE LA MEZCLA</p><h2>Stock y continuidad de la mezcla</h2></div><button class="update" @click="load" :disabled="loading">↻ Actualizar</button></header>
      <p v-if="loading && !data" role="status">Preparando la lectura del stock…</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="data?.pendingImport">Importa rptMistPadr.csv para consultar la mezcla vigente.</p>
      <article v-for="plant in data?.plants || []" :key="plant.filial">
        <div class="overview-layout">
          <div class="interpretation">
            <p class="context">MEZCLA {{ plant.mixture }} · LOTE DE HILANDERÍA {{ plant.yarnLot }}</p>
            <p class="lead" v-if="scenario(plant).loads !== null">La mezcla vigente <strong>{{ plant.mixture }}</strong> permite preparar <strong>{{ fmt(scenario(plant).loads) }} cargas completas</strong>, con un consumo previsto de <strong>{{ fmt(scenario(plant).consumedKg) }} kg</strong>. Sobre un stock físico total de <strong>{{ fmt(plant.stockKg) }} kg</strong>, quedarían <strong>{{ fmt(scenario(plant).remainingKg) }} kg</strong>.</p>
            <p class="lead" v-else>No se puede determinar la cantidad de cargas completas hasta identificar el stock de todos los componentes de la mezcla {{ plant.mixture }}.</p>
            <p class="limiting" v-if="scenario(plant).limiting">Limita la continuidad <strong>{{ scenario(plant).limiting.producer }} · lote {{ scenario(plant).limiting.lot }}</strong>: {{ fmt(scenario(plant).limiting.stock) }} fardos en stock y {{ fmt(scenario(plant).limiting.requirement) }} por carga.</p>
            <p class="quality-reading">{{ qualityReading(plant) }} <button class="help" aria-label="Base de cálculo y actualización" v-tippy="{ content: helpText, maxWidth: 440, placement: 'top', trigger: 'mouseenter focus click' }"><InformationCircleIcon aria-hidden="true" /></button></p>
            <p class="related" v-if="plant.otherMixtures?.length">Otras mezclas del lote: {{ plant.otherMixtures.join(', ') }}.</p>
            <p v-if="plant.sequence" class="sequence-reading">{{ sequenceReading(plant) }}</p>
          </div>
          <div class="hvi-panel">
            <div class="hvi-heading"><h3>Perfil HVI de la mezcla</h3><span>Ponderado por kg · {{ data.standards?.version || 'Sin configuración disponible' }}</span></div>
            <table class="hvi-table"><thead><tr><th>Variable</th><th>Mezcla</th><th>Objetivo de promedio</th><th>Evaluación</th></tr></thead><tbody><tr v-for="(metric,index) in metrics" :key="metric.key" :class="{ selected: selectedMetric === metric.key }" @mouseenter="selectMetric(metric.key)"><th><button class="metric-select" :aria-pressed="selectedMetric === metric.key" :aria-label="`Comparar ${metric.key}`" @click="selectMetric(metric.key)" @focus="selectMetric(metric.key)" @keydown="metricKey($event,index)">{{ metric.key }} <small>{{ metric.unit }}</small></button></th><td>{{ fmt(plant.hvi?.[metric.key]?.value, 2) }}<small v-if="plant.hvi?.[metric.key]?.coverage < .999999">Parcial · {{ fmt(plant.hvi[metric.key].coverage * 100) }}%</small></td><td v-tippy="{ content: ruleTooltip(metric.key), maxWidth: 360 }">{{ target(metric.key) }}</td><td><span class="evaluation" :class="assessment(plant,metric.key).kind">{{ assessment(plant,metric.key).text }}</span></td></tr></tbody></table>
          </div>
          <FibraHviComparison :metric="selectedMetric" :unit="metrics.find(m => m.key === selectedMetric)?.unit" :comparison="plant.comparison" :rule="rule(selectedMetric)" />
        </div>
        <nav class="detail-actions" aria-label="Detalle del stock de fibra">
          <button :aria-expanded="detail === 'coverage'" @click="toggle('coverage')">{{ detail === 'coverage' ? '−' : '+' }} Stock y cobertura</button>
          <button :aria-expanded="detail === 'composition'" @click="toggle('composition')">{{ detail === 'composition' ? '−' : '+' }} Composición de la mezcla</button>
          <button :aria-expanded="detail === 'remaining'" @click="toggle('remaining')">{{ detail === 'remaining' ? '−' : '+' }} Stock remanente</button>
          <button :aria-expanded="detail === 'sequence'" @click="toggle('sequence')">{{ detail === 'sequence' ? '−' : '+' }} Proyección del remanente</button>
        </nav>
        <section v-if="detail === 'sequence' && plant.sequence" class="detail-panel" aria-label="Análisis del remanente">
          <h3>Después de consumir {{ fmt(plant.sequence.currentLoads) }} cargas de la mezcla {{ plant.mixture }}</h3>
          <p class="detail-note">{{ sequenceReading(plant) }}</p>
          <p v-if="!plant.sequence.blocked" class="detail-note">Reservas sin vínculo con las cargas: el saldo libre posterior estaría entre {{ fmt(plant.sequence.freeMinKg) }} y {{ fmt(plant.sequence.freeMaxKg) }} kg. El extremo inferior conserva todas las reservas; el superior supone que el consumo puede atender reservas existentes. Es un rango condicionado, no stock libre confirmado.</p>
          <ul v-if="plant.sequence.projection?.constraints?.length" class="constraint-list"><li v-for="constraint in plant.sequence.projection.constraints" :key="constraint.parameter">{{ constraint.message }}</li></ul>
          <div class="table-scroll"><table><thead><tr><th>Proveedor</th><th>Lote</th><th>Stock inicial</th><th>Consumo vigente</th><th>Remanente</th><th>Saldo libre informado</th><th>Libre posterior mín.</th><th>Libre posterior máx.</th></tr></thead><tbody><tr v-for="row in plant.sequence.rows || []" :key="row.key"><td>{{ row.producer }}</td><td>{{ row.lot }}</td><td>{{ fmt(row.before) }}</td><td>{{ fmt(row.consumed) }}</td><td>{{ fmt(row.after) }}</td><td>{{ fmt(row.reportedAvailable) }}</td><td>{{ fmt(row.freeMin) }}</td><td>{{ fmt(row.freeMax) }}</td></tr></tbody></table></div>
          <p class="detail-note">Cantidades por lote en fardos. Los restos se mantienen separados. La proyección principal usa el remanente físico; no se descuentan reservas sin identificar a qué carga corresponden.</p>
        </section>
        <div v-if="detail === 'coverage'" class="detail-panel"><StockFibraProjection :key="revision" /></div>
        <section v-if="detail === 'composition'" class="detail-panel" aria-label="Composición de la mezcla vigente"><h3>Composición de la mezcla {{ plant.mixture }}</h3><div class="table-scroll"><table><thead><tr><th>Proveedor</th><th>Lote</th><th>Grado</th><th>Fardos</th><th>kg</th><th>Participación</th><th v-for="metric in metrics" :key="metric.key">{{ metric.key }}</th></tr></thead><tbody><tr v-for="component in plant.composition" :key="component.id"><td>{{ component.producer }}</td><td>{{ component.lot }}</td><td>{{ component.grade }}</td><td>{{ fmt(component.bales) }}</td><td>{{ fmt(component.kg) }}</td><td>{{ plant.recipeKg > 0 && component.kg != null ? `${fmt(component.kg / plant.recipeKg * 100,1)}%` : '—' }}</td><td v-for="metric in metrics" :key="metric.key">{{ fmt(component.values[metric.key],2) }}</td></tr></tbody></table></div><p class="detail-note">{{ fmt(plant.recipeKg) }} kg por carga. Promedios de componentes registrados; no describen la dispersión entre fardos.</p></section>
        <section v-if="detail === 'remaining'" class="detail-panel" aria-label="Stock remanente"><h3>Stock después de {{ fmt(scenario(plant).loads) }} cargas de la mezcla {{ plant.mixture }}</h3><p class="detail-note">Base física, sin descontar reservas. El algodón remanente requiere otra composición cuando se agota un componente de la receta.</p><div class="table-scroll"><table><thead><tr><th>Proveedor</th><th>Lote</th><th>Stock físico · fardos</th><th>Consumo · fardos</th><th>Remanente · fardos</th></tr></thead><tbody><tr v-for="row in plant.rows" :key="row.key"><td>{{ row.producer }}</td><td>{{ row.lot }}</td><td>{{ fmt(row.stock) }}</td><td>{{ scenario(plant).loads == null ? '—' : fmt(row.requirement * scenario(plant).loads) }}</td><td>{{ row.stock == null || scenario(plant).loads == null ? '—' : fmt(row.stock-row.requirement*scenario(plant).loads) }}</td></tr></tbody></table></div></section>
      </article>
    </template>
  </section>
</template>
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { InformationCircleIcon } from '@heroicons/vue/24/solid'
import StockFibraProjection from './StockFibraProjection.vue'
import FibraHviComparison from './FibraHviComparison.vue'
const data = ref(null), loading = ref(false), error = ref(''), legacy = ref(false), detail = ref(''), revision = ref(0)
const selectedMetric = ref('STR')
function selectMetric(key) { selectedMetric.value = key }
function metricKey(event,index) { if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return; event.preventDefault(); const next=event.key==='Home'?0:event.key==='End'?metrics.length-1:(index+(event.key==='ArrowDown'?1:-1)+metrics.length)%metrics.length; selectedMetric.value=metrics[next].key; event.currentTarget.closest('tbody').querySelectorAll('.metric-select')[next].focus() }
const metrics = [{key:'STR',unit:'g/tex'},{key:'UHML',unit:'mm'},{key:'ELG',unit:'%'},{key:'SF',unit:'%'},{key:'UI',unit:'%'}]
const fmt = (value,digits=0) => value == null || !Number.isFinite(value) ? '—' : value.toLocaleString('es-AR',{minimumFractionDigits:digits,maximumFractionDigits:digits})
const numeric = value => value == null || String(value).trim()==='' || !Number.isFinite(Number(value)) ? null : Number(value)
function scenario(plant) {
  if(plant.sequence && !plant.sequence.blocked)return {loads:plant.sequence.currentLoads,consumedKg:plant.sequence.consumedKg,remainingKg:plant.sequence.remainingKg,limiting:plant.rows.filter(r=>r.requirement>0).reduce((a,b)=>!a||b.stock/b.requirement<a.stock/a.requirement?b:a,null)}
  const used = plant.rows.filter(r=>r.requirement>0)
  if (!used.length || used.some(r=>r.unmatched || r.stock == null)) return {loads:null,consumedKg:null,remainingKg:null}
  const limiting = used.reduce((a,b)=>a.stock/a.requirement <= b.stock/b.requirement ? a : b)
  const loads = Math.max(0,Math.floor(limiting.stock/limiting.requirement))
  const consumedKg = plant.recipeKg == null ? null : loads*plant.recipeKg
  return {loads,limiting,consumedKg,remainingKg:plant.stockKg == null || consumedKg == null ? null : plant.stockKg-consumedKg}
}
const rule = key => data.value?.standards?.rules?.find(r=>r.parametro === (key==='UHML' ? 'LEN' : key))
function sequenceReading(plant) {
  const s=plant.sequence
  if(s.blocked)return s.reason
  if(s.projectedLoads==null)return 'El remanente físico está calculado; falta completar los datos o reglas para buscar mezclas futuras.'
  if(s.projectedLoads>0)return `Sobre ese remanente físico, Golden Batch Estricto encontró ${fmt(s.projectedLoads)} cargas adicionales, con ${fmt(s.projectedKg)} kg de consumo. Reservas pendientes de conciliación.`
  const reasons=s.projection?.constraints?.map(c=>c.parameter).join(', ')
  return `Sobre ese remanente físico, Golden Batch Estricto no encontró cargas adicionales que respeten la norma${reasons?`: restricciones de ${reasons}`:''}. El gráfico muestra su perfil global, sin presentarlo como una receta aprobada.`
}
function limits(key) { const r=rule(key); return {min:numeric(r?.valor_ideal_min)>0 ? numeric(r.valor_ideal_min) : null,max:numeric(r?.promedio_objetivo_max)>0 ? numeric(r.promedio_objetivo_max) : null} }
function target(key) { const {min,max}=limits(key); return min!=null && max!=null ? `${fmt(min,2)} – ${fmt(max,2)}` : min!=null ? `≥ ${fmt(min,2)}` : max!=null ? `≤ ${fmt(max,2)}` : 'Sin objetivo configurado' }
function assessment(plant,key) {
  const h=plant.hvi?.[key], {min,max}=limits(key)
  if(h?.value==null) return {kind:'muted',text:'Sin dato'}
  if(h.coverage<.999999) return {kind:'review',text:'Cobertura parcial'}
  if(min==null && max==null) return {kind:'muted',text:'Sin referencia'}
  return (min!=null && h.value<min) || (max!=null && h.value>max) ? {kind:'review',text:'Revisar'} : {kind:'within',text:'Dentro del objetivo'}
}
function qualityReading(plant) {
  const reviews=metrics.filter(m=>assessment(plant,m.key).kind==='review').map(m=>m.key)
  return reviews.length ? `El perfil requiere revisar ${reviews.join(', ')} frente a los objetivos configurados. El remanente total no asegura continuidad de esta receta.` : 'Repetir la receta mantiene su perfil HVI promedio previsto. El remanente total no asegura continuidad de esta receta.'
}
function ruleTooltip(key) {
  const r=rule(key)
  if(!r) return 'Sin parámetro del optimizador para esta variable.'
  return `Referencia: ${data.value.standards.version}. Objetivo de promedio: ${target(key)}. Límites individuales de componentes: ${r.limite_min_absoluto ?? 'sin mínimo'} a ${r.limite_max_absoluto ?? 'sin máximo'}. Zona de tolerancia de componentes: ${r.rango_tol_min ?? '—'} a ${r.rango_tol_max ?? '—'}. Los límites individuales no se usan para aprobar el promedio de la mezcla.`
}
const helpText=computed(()=>['Base: stock físico de destino D, sin descontar reservas. El consumo secuencial en kg usa el peso actual por lote y descuenta las cargas vigentes antes de optimizar el remanente. Las reservas sin vínculo se muestran como un rango separado, sin descontarlas dos veces. HVI ponderado por kg; repetir la receta no garantiza calidad industrial. La grilla de cobertura descuenta cargas de lunes a sábado y descansa los domingos.',...(data.value?.metadata||[]).map(m=>`${m.table_name==='tb_est_mp'?'Stock':'Mezclas'}: archivo ${m.file_mtime?new Date(m.file_mtime).toLocaleString('es-AR'):'sin fecha'} · importado ${m.last_import_date?new Date(m.last_import_date).toLocaleString('es-AR'):'sin fecha'}`)].join('\n\n'))
function toggle(value) {detail.value=detail.value===value?'':value}
let controller
async function load() {controller?.abort();controller=new AbortController();loading.value=true;error.value='';try{const response=await fetch('/api/produccion/fibra-overview/stock',{cache:'no-store',signal:controller.signal});const result=await response.json();if(!response.ok)throw new Error(result.error||'Error de consulta');data.value=result;revision.value++}catch(e){if(e.name!=='AbortError')error.value=`No se pudo actualizar el resumen. ${e.message}`}finally{loading.value=false}}
onMounted(load);onUnmounted(()=>controller?.abort())
</script>
<style scoped>
.stock-summary{position:relative;background:#fff;padding:16px 22px;margin-bottom:12px;color:#243b34;border-radius:4px}.mode-actions{text-align:right;margin-bottom:5px}.mode-actions button,.update{font-size:10px;border:0;background:transparent;color:#6e8176;padding:2px 5px;cursor:pointer}header{display:flex;align-items:center;justify-content:space-between;gap:16px}.kicker{font-size:10px;letter-spacing:1.6px;font-weight:700;color:#688073;margin:0 0 6px}h2{font-size:25px;letter-spacing:-.6px;font-weight:600;margin:0}h3{font-size:14px;font-weight:600;margin:0}.overview-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(480px,1fr);gap:32px;margin:18px 0 14px}.context{font-size:11px;font-weight:600;color:#6a8375;margin:0 0 10px}.lead{font-size:17px;line-height:1.65;margin:0 0 12px}.lead strong{font-weight:650;color:#245f49}.limiting,.quality-reading{font-size:12px;line-height:1.6;margin:7px 0}.related{font-size:10px;color:#7a887e;margin:8px 0}.help{display:inline-flex;vertical-align:middle;border:0;background:transparent;padding:0;margin-left:3px;color:#698475;cursor:help}.help svg{width:16px;height:16px}.hvi-heading{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:9px}.hvi-heading>span{font-size:10px;color:#7d8c81}table{border-collapse:collapse;width:100%;font-size:12px;white-space:nowrap;font-variant-numeric:tabular-nums}td,th{text-align:right;padding:7px 9px;border-bottom:1px solid #e8eee8}thead th{font-size:10px;color:#728572;font-weight:500;background:#f3f7f2}td:first-child,th:first-child{text-align:left}tbody th small{font-weight:400;color:#80907e;font-size:10px}td>small{display:block;font-size:9px;color:#9b772b}.evaluation{display:inline-block;font-size:10px;padding:3px 6px;border-radius:4px}.within{color:#3a7257;background:#eff5ee}.review{color:#906321;background:#fff2d9}.muted{color:#849083}.detail-actions{display:flex;gap:9px;border-top:1px solid #e6ece5;padding-top:11px;flex-wrap:wrap}.detail-actions button{font-size:11px;color:#526c5d;background:transparent;border:1px solid #dde7dd;border-radius:5px;padding:5px 9px;cursor:pointer}.detail-actions button[aria-expanded=true]{background:#edf4ed;border-color:#9cb49e}.detail-panel{margin-top:14px;padding-top:14px;border-top:1px solid #e7eee5}.detail-panel>h3{margin-bottom:10px}.table-scroll{overflow:auto;max-height:410px;scrollbar-width:thin;scrollbar-color:#b7c5bd transparent}.detail-note{font-size:11px;color:#7d8a7b;margin:8px 0}.detail-panel :deep(.stock-report){padding:0;margin:0}@media(max-width:1100px){.overview-layout{grid-template-columns:1fr;gap:18px}.stock-summary{padding:14px}.hvi-panel{overflow:auto}.lead{font-size:15px}}button:focus-visible{outline:2px solid #527961;outline-offset:2px}
.metric-select{font:inherit;font-weight:600;border:0;background:transparent;color:inherit;cursor:pointer;padding:0}.hvi-table tr.selected{background:#f0f5ef}.hvi-table tr.selected th{box-shadow:inset 2px 0 #6b9278}@media(min-width:1351px){.overview-layout{grid-template-columns:minmax(0,.95fr) minmax(410px,1fr) minmax(340px,1fr);gap:20px}.lead{font-size:15px}.hvi-table td,.hvi-table th{padding:7px 5px}.hvi-heading{flex-wrap:wrap}}
.sequence-reading{font-size:12px;line-height:1.6;color:#526957;margin:10px 0}.constraint-list{font-size:12px;line-height:1.6;color:#85642b;padding-left:18px}
</style>


