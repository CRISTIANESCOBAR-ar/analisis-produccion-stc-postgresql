<template>
  <section class="panorama-page">
    <header class="page-toolbar"><div><h1>Hilandería a revisar</h1><p>Open End · Ensayos de hilo · Cardas y manuares</p></div><form @submit.prevent="load"><label>Día evaluado<input v-model="end" type="date" :max="yesterday" :disabled="exporting" required /></label><button :disabled="loading||exporting">{{ loading ? 'Consultando…' : 'Actualizar' }}</button><button type="button" :disabled="loading||exporting||!report||end!==report.options.end||(!report.detail.length&&!report.cardas.trialCount)" @click="exportPdf">{{ exporting?'Generando PDF…':'Generar PDF (2 páginas)' }}</button></form></header>
    <p v-if="error" class="error" role="alert">{{ error }} <button @click="load">Reintentar</button></p>
    <p v-if="loading" class="status" role="status">Consultando producción y ensayos…</p>
    <p v-if="exporting" class="status" role="status">Generando dos páginas: panorama OE y trazabilidad; matriz de Cardas y Manuares.</p>
    <p v-if="exportError" class="error" role="alert">{{ exportError }}</p>
    <p v-if="report && end !== report.options.end" class="notice">Fecha pendiente de aplicar. Los resultados corresponden al {{ date(report.options.end) }}.</p>
    <template v-if="report">
      <p class="period"><strong>Evolución OE: {{ date(report.options.start) }} al {{ date(report.options.end) }} · Día evaluado: {{ date(report.options.end) }}</strong></p>
      <ul v-if="report.warnings.length" class="notice" role="status"><li v-for="w in report.warnings" :key="w">{{ w }}</li></ul>
      <div class="overview-grid">
        <div class="oe-column">
        <section class="oe-matrix panel" aria-label="Open End · Cortes naturales por kilogramo">
          <header><h2>Open End · Cortes naturales/kg</h2><span>Últimos 7 días cerrados</span></header>
          <div class="table-scroll"><table class="weekly"><thead><tr><th>Maq</th><th v-for="day in report.matrix.fechas" :key="day" :class="{evaluated:day===report.options.end}">{{ date(day).slice(0,5) }}</th></tr></thead><tbody><tr v-for="row in report.matrix.filas" :key="row.key"><th :title="row.lectura">{{ row.etiqueta }}</th><td v-for="cell in row.celdas" :key="cell.fecha" :class="{evaluated:cell.fecha===report.options.end}"><span :class="zone(cell.dato)" :title="cellTitle(row,cell)">{{ cell.dato ? fmt(cell.dato.cortesKg) : '—' }}</span></td></tr><tr v-if="!report.matrix.filas.length"><td colspan="8" class="empty">Sin producción válida informada en los siete días.</td></tr></tbody></table></div>
          <footer class="legend"><span><i class="green"></i>Hasta 0,38</span><span><i class="yellow"></i>0,39–0,49</span><span><i class="red"></i>Desde 0,50</span><span>— Sin datos</span></footer>
        </section>
        <div class="evolution panel"><EvolucionOeChart v-if="report.matrix.filas.length" :matriz="report.matrix" mostrar-tooltip /><template v-else><header><h2>Evolución · Cortes naturales/kg</h2></header><p class="empty">Sin datos para graficar.</p></template></div>
        </div>
        <CompactOeTrace class="lab-summary" :rows="report.detail" :day="report.options.end" :disabled="loading||exporting||end!==report.options.end" @evidence="selected=$event" />
      </div>
      <ProcessObservations :columns="oeObservations" title="Observaciones del día" :day="report.options.end" />
      <details class="oe-detail panel"><summary>Ver detalle OE del día <span>{{ report.detail.length }} grupos · {{ date(report.options.end) }}</span></summary><p class="lab-note">Eficiencia y RPM ponderadas por tiempo registrado. Cortes/kg usa únicamente pares válidos de cortes y producción. La ruta por pasador proviene de los ensayos vinculados.</p><div class="table-scroll"><table><thead><tr><th>OE</th><th>Lote</th><th>Ne / tipo</th><th>Turnos</th><th>Producción kg</th><th>Eficiencia %</th><th>RPM</th><th>Cortes/kg</th><th>Ruta</th><th>Respaldo</th></tr></thead><tbody><tr v-for="row in report.detail" :key="row.key"><td>{{ row.label }}</td><td>{{ row.lot || 'Sin informar' }}</td><td>{{ row.title ?? '—' }} · {{ row.kind }}</td><td>{{ row.shifts.join(' · ') || '—' }}</td><td>{{ fmt(row.kg) }}</td><td>{{ fmt(row.efficiency) }}</td><td>{{ fmt(row.rpm,0) }}</td><td><span :class="cutZone(row.cutsKg)">{{ fmt(row.cutsKg) }}</span></td><td>{{ row.route }}</td><td><button class="evidence-button" @click="selected=row">{{ row.scope }}</button></td></tr><tr v-if="!report.detail.length"><td colspan="10" class="empty">Sin registros OE del día.</td></tr></tbody></table></div></details>
      <CardasParteMatrix ref="cardasMatrix" standalone :data="report.cardas" :require-review="false" concise-observations />
      <div v-if="selected" class="dialog-backdrop" @click.self="selected=null"><section class="assay-dialog" role="dialog" aria-modal="true" aria-labelledby="assay-heading" @keydown.esc="selected=null"><header><div><h2 id="assay-heading">{{ selected.label }} · Lote {{ selected.lot || '?' }} · Ne {{ selected.title ?? '?' }}</h2><p>{{ selected.kind }} · {{ selected.scope }} · {{ selected.route }}</p></div><button ref="closeButton" @click="selected=null">Cerrar</button></header>
        <p>Producción: {{ date(report.options.end) }} · Tensorápido esperado: {{ date(report.options.expectedTensorDay) }}.</p>
        <h3>Uster · {{ selected.usterStatus }}</h3><table><thead><tr><th>Ensayo</th><th>Fecha real</th><th>Lado</th><th>CVm %</th><th>Neps +200/km</th></tr></thead><tbody><tr v-for="r in selected.usterEvidence" :key="r.testnr"><td>{{ r.testnr }}</td><td>{{ date(r.day) }}</td><td>{{ r.side || 'Sin lado identificado' }}</td><td>{{ fmt(r.cvm) }}</td><td>{{ fmt(r.neps,0) }}</td></tr></tbody></table>
        <h3>Tensorápido · {{ selected.tensorStatus }}</h3><table><thead><tr><th>Ensayo</th><th>Uster vinculado</th><th>Fecha real</th><th>Tenacidad</th><th>Elongación %</th></tr></thead><tbody><tr v-for="r in selected.tensorEvidence" :key="r.testnr"><td>{{ r.testnr }}</td><td>{{ r.usterTestnr }}</td><td>{{ date(r.day) }}</td><td>{{ fmt(r.tenacity) }}</td><td>{{ fmt(r.elongation) }}</td></tr></tbody></table>
        <p v-if="selected.scope==='OE sin lado identificado'" class="notice">El ensayo corresponde a esta OE, lote y título; no permite atribuir el resultado a un lado específico.</p>
        <template v-if="selected.preparationEvidence?.length"><h3>Preparación · Contexto del día y turnos</h3><p>Coincidencia de familia y turno según la ruta registrada; no confirma genealogía material.</p><table><thead><tr><th>Ensayo</th><th>Familia / equipo</th><th>Turno</th><th>CVm cinta %</th></tr></thead><tbody><tr v-for="r in selected.preparationEvidence" :key="r.testnr"><td>{{ r.testnr }}</td><td>{{ r.family }} · {{ r.machine }}</td><td>{{ r.shift }}</td><td>{{ fmt(r.cvm) }}</td></tr></tbody></table></template>
      </section></div>
    </template>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick, toRaw } from 'vue'
import { useRoute } from 'vue-router'
import EvolucionOeChart from './EvolucionOeChart.vue'
import CardasParteMatrix from './CardasParteMatrix.vue'
import CompactOeTrace from './CompactOeTrace.vue'
import ProcessObservations from './ProcessObservations.vue'
import {hilanderiaPdfObservations} from '../../utils/hilanderiaPdfObservations.js'
import {downloadHilanderiaPdf} from '../../utils/hilanderiaPanoramaPdf.js'
const route=useRoute()
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const previous=new Date(`${today}T12:00:00Z`);previous.setUTCDate(previous.getUTCDate()-1)
const yesterday=previous.toISOString().slice(0,10)
const queryDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v<=yesterday?v:null
const end=ref(queryDate(route.query.date)||yesterday),loading=ref(false),error=ref(''),report=ref(null),selected=ref(null),closeButton=ref(null)
const cardasMatrix=ref(null),exporting=ref(false),exportError=ref('')
const oeObservations=computed(()=>report.value?hilanderiaPdfObservations(report.value):[])
let controller,returnFocus
watch(selected,async value=>{if(value){returnFocus=document.activeElement;await nextTick();closeButton.value?.focus()}else{returnFocus?.focus?.()}})
async function load(){
  if(exporting.value)return
  controller?.abort();const active=new AbortController();controller=active;loading.value=true;error.value='';selected.value=null
  const day=end.value
  if(!queryDate(day)){error.value='Selecciona un día cerrado, hasta ayer.';loading.value=false;return}
  try{
    const response=await fetch('/api/produccion/hilanderia-revision/panorama?'+new URLSearchParams({end:day}),{cache:'no-store',signal:AbortSignal.any([active.signal,AbortSignal.timeout(180000)])})
    const body=await response.json();if(!response.ok)throw new Error(body.error||'No se pudo consultar el panorama.')
    if(active!==controller)return
    report.value=body
  }catch(e){if(active===controller&&!active.signal.aborted)error.value=(e.message||'No se pudo consultar el panorama.')+(report.value?' Se conserva la última consulta válida.':'')}
  finally{if(active===controller)loading.value=false}
}
async function exportPdf(){
  if(loading.value||exporting.value||!report.value||end.value!==report.value.options.end)return
  exporting.value=true;exportError.value=''
  try{
    const snapshot=structuredClone(toRaw(report.value))
    const selection=cardasMatrix.value?.getExportState?.()||{metric:'cvm',limit:report.value.cardas.defaultCvmLimit||4}
    await downloadHilanderiaPdf(snapshot,selection)
  }catch(e){exportError.value=`PDF del ${date(report.value.options.end)}: ${e.message||'No se pudo generar el PDF. Intentá nuevamente.'}`}
  finally{exporting.value=false}
}
const fmt=(v,d=2)=>v==null?'—':Number(v).toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d})
const date=v=>v?.split('-').reverse().join('/')||'Sin fecha'
const zone=d=>!d?'missing':d.zona==='roja'?'red':d.zona==='amarilla'?'yellow':'green'
const cutZone=v=>v==null?'missing':Math.round(v*100)/100>=.5?'red':Math.round(v*100)/100>=.39?'yellow':'green'
const cellTitle=(row,cell)=>cell.dato?`OE ${row.etiqueta} · ${date(cell.fecha)} · Lote ${cell.dato.lote || '?'} · ${fmt(cell.dato.cortesNat,0)} cortes / ${fmt(cell.dato.produccionKg)} kg = ${fmt(cell.dato.cortesKg,4)} cortes/kg. ${row.lectura}`:`OE ${row.etiqueta} · ${date(cell.fecha)}: sin producción válida informada`
watch(()=>route.query.date,v=>{const day=queryDate(v);if(day&&day!==end.value){end.value=day;load()}})
onMounted(load)
onBeforeUnmount(()=>controller?.abort())
</script>

<style scoped>
.panorama-page{padding:12px;min-height:100%;background:#f8fafc;color:#334155}.page-toolbar{display:flex;justify-content:space-between;align-items:center;gap:18px;margin-bottom:10px}h1{font-size:21px;font-weight:700;margin:0}.page-toolbar p{font-size:11px;color:#64748b;margin:3px 0}.page-toolbar form{display:flex;align-items:end;gap:9px}label{font-size:11px;display:flex;align-items:center;gap:8px}input,button{font:inherit;border:1px solid #cbd5e1;border-radius:6px;background:white;padding:5px 9px}button{cursor:pointer}button:disabled{opacity:.5;cursor:wait}.page-toolbar button{background:#155e75;color:white;border-color:#155e75;font-size:12px}.period{font-size:12px;color:#475569;margin:10px 0 12px}.overview-grid{display:grid;grid-template-columns:minmax(310px,calc((100% - 20px)*.3)) minmax(370px,1fr);gap:10px;align-items:start;margin-bottom:12px}.oe-column{display:flex;flex-direction:column;gap:10px;min-width:0}.panel{min-width:0;background:white;border:1px solid #dce4e7;border-radius:9px;overflow:hidden}.panel>header{display:flex;justify-content:space-between;align-items:center;gap:7px;padding:8px 10px;border-bottom:1px solid #e2e8f0}.panel h2{font-size:12px;font-weight:650;margin:0}.panel>header>span{font-size:10px;color:#94a3b8;white-space:nowrap}.table-scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:11px;font-variant-numeric:tabular-nums}th,td{padding:6px;text-align:right;border-bottom:1px solid #e2e8f0;white-space:nowrap}th{background:#f8fafc;color:#64748b;font-size:10px;font-weight:600}th:first-child,td:first-child{text-align:left}th small{display:block;font-weight:400;font-size:9px}td small{display:block;color:#64748b;font-size:9px}.weekly{table-layout:fixed;text-align:center}.weekly th,.weekly td{text-align:center;padding:3px 2px}.weekly th:first-child{width:36px;text-align:left;padding-left:8px}.weekly td span{display:block;border-radius:3px;padding:5px 1px;font-weight:650}.evaluated{border-left:1px solid #cbd5e1}.weekly thead .evaluated{color:#1e293b;font-weight:750}.green{background:#ecfdf5;color:#047857}.yellow{background:#fde68a;color:#78350f}.red{background:#dc2626;color:white}.missing{background:#f8fafc;color:#cbd5e1}.legend{display:flex;flex-wrap:wrap;gap:8px;font-size:9px;padding:8px 10px}.legend span{display:flex;align-items:center;gap:4px}.legend i{width:8px;height:8px;border-radius:2px}.lab-note{font-size:10px;line-height:1.5;color:#64748b;padding:7px 10px;margin:0}.lab-row{font:inherit;padding:0;border:0;text-align:left;background:none}.lab-row strong{font-weight:650}.lab-row:hover strong{text-decoration:underline}.lab-summary footer{font-size:9px;color:#94a3b8;padding:8px 10px}.oe-detail{margin:0 0 12px}.oe-detail summary{padding:10px 12px;font-size:12px;font-weight:650;cursor:pointer}.oe-detail summary span{font-size:10px;font-weight:400;color:#94a3b8;margin-left:12px}.oe-detail td>span{border-radius:3px;padding:3px 5px}.evidence-button{font-size:10px;color:#0e7490}.empty{text-align:center!important;padding:25px!important;color:#94a3b8;font-size:11px}.notice,.error,.status{font-size:12px;padding:10px 12px;border-radius:7px;margin:10px 0}.notice{background:#fffbeb;color:#92400e;list-style-position:inside}.error{background:#fef2f2;color:#991b1b}.status{background:#eff6ff;color:#1e40af}.dialog-backdrop{position:fixed;inset:0;z-index:1000;background:#0f172a88;display:flex;align-items:center;justify-content:center;padding:15px}.assay-dialog{width:min(780px,96vw);max-height:88vh;overflow:auto;border-radius:10px;background:white;padding:20px}.assay-dialog header{display:flex;justify-content:space-between;gap:12px}.assay-dialog h2{font-size:16px;font-weight:650;margin:0}.assay-dialog h3{font-size:13px;font-weight:650;margin:18px 0 8px}.assay-dialog p{font-size:12px;color:#64748b}.assay-dialog table{font-size:12px}button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid #0891b2;outline-offset:2px}@media(min-width:1500px){.overview-grid{grid-template-columns:minmax(350px,calc((100% - 20px)*.2833333333)) minmax(430px,1fr)}}@media(max-width:1150px){.overview-grid{grid-template-columns:minmax(0,1fr)}.oe-column{width:min(100%,445px)}}@media(max-width:700px){.overview-grid{grid-template-columns:1fr}.lab-summary{grid-column:auto}.page-toolbar{flex-direction:column;align-items:stretch}.page-toolbar form{justify-content:space-between}.period{line-height:1.7}.panorama-page{padding:8px}.assay-dialog{padding:12px}.assay-dialog table{font-size:10px}}
</style>
