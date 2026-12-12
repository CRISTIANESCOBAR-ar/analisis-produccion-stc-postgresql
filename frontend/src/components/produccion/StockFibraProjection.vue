<template>
  <section class="stock-report" aria-label="Stock y proyección de fibra">
    <header class="stock-head"><div class="stock-heading"><p class="kicker">SALDO DE FARDOS · RECETA VIGENTE SIN SUSTITUCIONES</p><h2>Stock y continuidad de la mezcla</h2></div><div class="header-tools"><div v-for="plant in data?.plants || []" :key="plant.filial" class="controls"><label>Base <select v-model="basis"><option value="stock">Stock físico</option><option value="available">Saldo disponible</option></select></label><label>Cargas/día <input v-model.number="rate" type="number" min="1" max="20" step="1" /></label><div class="date-control"><span>Desde</span><CustomDatepicker v-model="start" compact :show-buttons="false" /></div></div><button class="refresh" @click="load" :disabled="loading">↻ Actualizar</button></div></header>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="loading && !data">Consultando stock y mezcla vigente…</p>
    <p v-if="data?.pendingImport">Importa rptMistPadr.csv desde el Control de Importaciones para consultar la receta vigente.</p>
    <template v-for="plant in data?.plants || []" :key="plant.filial">

      <p class="reading">{{ narrative(plant) }} <span class="mixture-context">Mezcla {{ plant.mixture }} · Lote de hilandería {{ plant.yarnLot }}<template v-if="plant.otherMixtures?.length"> · Otras mezclas del lote: {{ plant.otherMixtures.join(', ') }}</template>.</span> <button class="scenario-help" type="button" aria-label="Supuestos y actualización de los datos" v-tippy="{ content: scenarioNote, placement: 'top', maxWidth: 420, theme: 'stock-help', trigger: 'mouseenter focus click' }"><InformationCircleIcon aria-hidden="true" /></button></p>
      <div class="matrix"><table><colgroup><col class="col-producer" /><col class="col-pile" /><col class="col-grade" /><col class="col-color" /><col class="col-class" /><col class="col-lot" /><col class="col-size" /><col class="col-stock" /><col class="col-recipe" /><col v-for="day in days" :key="day.index" class="col-day" /></colgroup><thead><tr><th>Proveedor</th><th>Pila</th><th>Grado</th><th>Color</th><th>Cls</th><th>Lote</th><th>Tam</th><th>{{ basis === 'stock' ? 'Stock' : 'Disp.' }}</th><th>M {{ plant.mixture }}</th><th v-for="day in days" :key="day.index" :class="{ sunday: day.rest }" v-tippy="{ content: day.rest ? 'Domingo · sin consumo (descanso de hilandería)' : 'Día de producción' }">{{ day.label }}<small v-if="day.rest" class="rest-label">Dom</small></th></tr></thead><tbody><tr v-for="row in plant.rows" :key="row.key" :class="{ unused: !row.requirement }"><td>{{ row.producer }}</td><td>{{ row.pile || '' }}</td><td>{{ row.grade || '—' }}</td><td>{{ row.color || '—' }}</td><td>{{ row.classification || '—' }}</td><td>{{ row.lot }}</td><td>{{ row.size || '—' }}</td><td>{{ fmt(row[basis]) }}</td><td class="recipe">{{ fmt(row.requirement) }}</td><td v-for="day in days" :key="day.index" :class="{ sunday: day.rest, negative: !day.rest && balance(row, day.index) < 0, depleted: !day.rest && balance(row, day.index) === 0 && row.requirement > 0 }" :aria-label="day.rest ? 'Domingo, sin consumo' : undefined">{{ day.rest ? '' : fmt(balance(row, day.index)) }}</td></tr></tbody></table></div>
      <details v-if="plant.issues.length"><summary>Revisar {{ plant.issues.length }} componente(s) sin stock identificado</summary><p v-for="issue in plant.issues" :key="issue">{{ issue }}</p></details>
    </template>
  </section>
</template>
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import CustomDatepicker from '../CustomDatepicker.vue'
import { InformationCircleIcon } from '@heroicons/vue/24/solid'
const data = ref(null), error = ref(''), loading = ref(false), basis = ref('stock'), rate = ref(1)
const start = ref(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }))
const validRate = computed(() => Math.max(1, Math.min(20, Math.floor(Number(rate.value) || 1))))
const scenarioNote = computed(() => {
  const assumptions = `Simulación: ${validRate.value} carga(s) por día de producción, de lunes a sábado. Los domingos son descanso de hilandería y mantienen el saldo sin descontar cargas. ${basis.value === 'stock' ? 'Stock físico sin descontar reservas.' : 'Saldo disponible informado por el sistema; conserva reservas y saldos negativos.'} La repetición conserva el perfil HVI promedio de la receta; la calidad industrial aún no está validada.`
  const updates = (data.value?.metadata || []).map(m => `${m.table_name === 'tb_est_mp' ? 'Stock' : 'Mezclas'}: archivo ${stamp(m.file_mtime)} · importado ${stamp(m.last_import_date)}`)
  return [assumptions, updates.length ? 'Actualización de los datos' : '', ...updates].filter(Boolean).join('\n\n')
})
const days = computed(() => {
  let productionDays = 0
  return Array.from({ length: 31 }, (_, index) => {
    const date = new Date(`${start.value || new Date().toISOString().slice(0,10)}T12:00:00`)
    date.setDate(date.getDate() + index)
    const rest = date.getDay() === 0
    if (!rest) productionDays++
    return { index, rest, productionDays, label: date.toLocaleDateString('es-AR', { day:'numeric',month:'2-digit' }) }
  })
})
const balance = (row,index) => row[basis.value] == null ? null : row[basis.value] - row.requirement * days.value[index].productionDays * validRate.value
const fmt = value => value == null ? '—' : value.toLocaleString('es-AR', { maximumFractionDigits:0 })
const stamp = value => value ? new Date(value).toLocaleString('es-AR') : 'sin fecha'
function narrative(plant) {
  const used = plant.rows.filter(r => r.requirement > 0)
  if (!used.length || used.some(r => r.unmatched)) return 'No se puede determinar la autonomía completa hasta identificar el stock de todos los componentes de la receta.'
  const limiting = used.reduce((a,b) => a[basis.value]/a.requirement <= b[basis.value]/b.requirement ? a : b)
  const loads = Math.max(0, Math.floor(limiting[basis.value]/limiting.requirement))
  const stockWeight = plant.stockKg == null ? 'El peso total del stock físico no está completo.' : `El stock físico total suma ${fmt(plant.stockKg)} kg.`
  const consumption = plant.recipeKg == null ? 'Falta el peso completo de la receta para calcular el consumo en kg.' : `Estas ${loads} cargas consumirían ${fmt(loads * plant.recipeKg)} kg, según los ${fmt(plant.recipeKg)} kg por carga de la mezcla vigente.`
  return `La mezcla ${plant.mixture} permite ${loads} cargas completas con esta base de stock. El componente limitante es ${limiting.producer}, lote ${limiting.lot}: ${fmt(limiting[basis.value])} fardos y ${fmt(limiting.requirement)} por carga. ${stockWeight} ${consumption}`
}
let controller
async function load() { controller?.abort(); controller = new AbortController(); loading.value = true; error.value = ''; try { const response = await fetch('/api/produccion/fibra-overview/stock', { cache:'no-store', signal:controller.signal }); const result = await response.json(); if (!response.ok) throw new Error(result.error); data.value = result } catch(e) { if(e.name !== 'AbortError') error.value = `${e.message || 'No se pudo consultar el stock.'} Reintenta actualizar.` } finally { loading.value = false } }
onMounted(load); onUnmounted(() => controller?.abort())
</script>
<style scoped>
.stock-report{background:white;padding:15px 18px;margin-bottom:12px;color:#263e34;border-radius:4px;min-width:0}header,.controls{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}h2{font-size:25px;letter-spacing:-.6px;margin:0;font-weight:600}header p,.assumption,.freshness{font-size:11px;color:#758276;margin:5px 0}.controls{justify-content:flex-end;margin:0;font-size:11px;gap:10px}.controls strong{font-size:10px;font-weight:700;letter-spacing:.3px;color:#688073;white-space:nowrap;flex-basis:100%;text-align:right}label{display:flex;align-items:center;gap:5px}input,select,button{border:1px solid #d4dfd7;border-radius:4px;padding:4px 6px;background:white;font:inherit}input[type=number]{width:50px}.reading{font-size:13px;line-height:1.6;margin:8px 0}.matrix{overflow:auto;max-height:410px;margin-top:12px;border:1px solid #dce5df}table{border-collapse:separate;border-spacing:0;white-space:nowrap;font-family:"Bahnschrift SemiCondensed","Bahnschrift","Aptos Narrow","Arial Narrow",sans-serif;font-stretch:condensed;font-size:12px;font-variant-numeric:tabular-nums;table-layout:fixed;width:1552px}td,th{padding:4px 3px;line-height:1.3;text-align:center;border-right:1px solid #e2e8e2;border-bottom:1px solid #e2e8e2}th{background:#eef4ee;font-weight:600;position:sticky;top:0;z-index:2}.col-producer{width:100px}.col-pile{width:28px}.col-grade{width:44px}.col-color{width:36px}.col-class{width:25px}.col-lot{width:48px}.col-size{width:28px}.col-stock{width:52px}.col-recipe{width:44px}.col-day{width:37px}td:first-child,th:first-child{text-align:left;position:sticky;left:0;z-index:1;background:white;overflow:hidden;text-overflow:ellipsis}th:first-child{z-index:3;background:#eef4ee}td:nth-child(3),th:nth-child(3),td:nth-child(4),th:nth-child(4){text-align:left}.recipe{background:#edf3ee;font-weight:700}.negative{background:#fce8e5;color:#a33328;font-weight:650}.depleted{background:#fff0c8;color:#866018}.unused{color:#879387}details{font-size:11px;margin-top:8px}.freshness{margin-top:10px}
.stock-head{margin-bottom:10px;align-items:center;gap:16px}.stock-heading{flex:0 1 auto}.stock-heading .kicker{font-size:10px;letter-spacing:1.6px;color:#688073;font-weight:700;margin:0 0 6px;line-height:1.3}.header-tools{display:flex;align-items:flex-end;gap:12px;margin-left:auto}.refresh{border:0;padding:4px 0;background:transparent;color:#285d4c;font-size:10px;white-space:nowrap}.controls label{white-space:nowrap}.controls input,.controls select{padding:3px 5px}.stock-report{color:#243b34;padding:14px 22px}.stock-head{font-family:inherit}@media(max-width:1100px){.stock-head{align-items:flex-start}.header-tools{margin-left:0;flex-wrap:wrap}.controls{justify-content:flex-start}.controls strong{text-align:left}}
.date-control{display:flex;align-items:center;gap:5px;white-space:nowrap}.date-control :deep(.datepicker-input){font-size:11px;padding-top:3px;padding-bottom:3px;width:104px}.matrix{scrollbar-width:thin;scrollbar-color:#b7c5bd transparent}.matrix::-webkit-scrollbar{width:6px;height:6px}.matrix::-webkit-scrollbar-track{background:transparent}.matrix::-webkit-scrollbar-thumb{background:#b7c5bd;border-radius:10px}.matrix::-webkit-scrollbar-thumb:hover{background:#8fa397}.matrix::-webkit-scrollbar-corner{background:transparent}td:first-child,th:first-child,td:nth-child(3),th:nth-child(3),td:nth-child(4),th:nth-child(4){padding-left:.25rem}
.scenario-help{display:inline-flex;vertical-align:middle;align-items:center;justify-content:center;padding:0;margin-left:3px;border:0;background:transparent;color:#698475;cursor:help;opacity:.8}.scenario-help svg{width:17px;height:17px}.scenario-help:hover{color:#285d4c;opacity:1}.scenario-help:focus-visible{outline:2px solid #527961;outline-offset:2px;border-radius:50%}
:global(.tippy-box[data-theme~="stock-help"]){background:#fff;color:#31483b;border:1px solid #d6e2da;border-radius:8px;box-shadow:0 5px 18px #183d2521;font-size:12px;line-height:1.55}:global(.tippy-box[data-theme~="stock-help"] .tippy-content){padding:12px 14px;white-space:pre-line}:global(.tippy-box[data-theme~="stock-help"] .tippy-arrow){color:#fff}
.mixture-context{font-weight:600;color:#456653;margin-left:4px}
.matrix th.sunday{background:#e7eaf0;color:#647083}.matrix td.sunday{box-shadow:inset 2px 0 #c9d0da;background-image:linear-gradient(#8492a312,#8492a312)}.rest-label{display:block;font-size:8px;font-weight:500;line-height:1;color:#7c8797}
</style>















