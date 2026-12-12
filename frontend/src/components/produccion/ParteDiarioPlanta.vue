<template>
  <div class="plant-report">
    <header class="report-header">
      <div><p class="eyebrow">OPERACIÓN · DE LA FIBRA A LA TELA</p><h1>Parte diario de planta</h1><p>Una lectura conjunta, con los datos y sus pendientes a la vista.</p></div>
      <RouterLink to="/informe-planta">Abrir informe de fibra →</RouterLink>
    </header>
    <form class="toolbar" @submit.prevent="load">
      <label>Día operativo<input v-model="day" type="date" required :disabled="loading" /></label>
      <button class="primary" :disabled="loading">{{ loading ? 'Reuniendo datos…' : report ? 'Actualizar datos' : 'Consultar planta' }}</button>
      <span v-if="report">Consulta: {{ dateTime(report.generatedAt) }}</span>
    </form>
    <div v-if="report && newerData" class="fresh-data" role="status">Hay actualizaciones en las fuentes. Se conserva tu consulta y borrador hasta que decidas actualizar. <button :disabled="loading" @click="load">Actualizar este parte</button></div>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <p v-if="loading" class="loading" role="status">Consultando fibra, hilandería, producción, paradas y calidad…</p>
    <template v-if="report">
      <section class="coverage" aria-label="Cobertura de información">
        <div><span class="eyebrow">ANTES DE INTERPRETAR</span><h2>{{ pending.length ? `${pending.length} ${pending.length === 1 ? 'bloque requiere' : 'bloques requieren'} confirmar información` : 'Hay registros; falta revisar la carga completa' }}</h2><p>Un registro no confirma todos los turnos. La falta de datos no equivale a producción cero.</p></div>
        <div class="counts"><strong>{{ report.sectors.filter(s=>s.rows.length).length }}<small>con registros</small></strong><strong>{{ reviewedCount }}/{{ report.sectors.length }}<small>revisados por vos</small></strong></div>
      </section>
      <section class="blendomat-section">
        <div class="blendomat-scroll"><BlendomatParteTable ref="blendomatTable" :rows="blendomatRows" :standards="report.hviStandards || {}" /></div>
        <div class="blendomat-actions"><label class="sector-review"><input type="checkbox" :checked="!!checks.fibra" @change="setChecked('fibra',$event.target.checked)" /> Revisé la carga de Blendomat.</label><button :disabled="!checks.fibra || copyingBlendomat || !blendomatRows.length" @click="copyBlendomat">{{ copyingBlendomat ? 'Generando imagen…' : 'Copiar tabla como imagen' }}</button><span role="status">{{ blendomatStatus }}</span></div>
      </section>
      <CardasParteMatrix :data="report.cardas || null" :reviewed="!!checks.cardas" @changed="setChecked('cardas',false)" @review="setChecked('cardas',$event)" />
      <div class="report-workspace">
        <section class="draft-panel">
          <div class="panel-heading"><div><p class="eyebrow">BORRADOR EDITABLE</p><h2>Relato de la planta</h2></div><span class="tag">Lectura local</span></div>
          <p class="explanation">Síntesis calculada con reglas; todavía no es un análisis generado por IA. Podés corregir el relato y agregar contexto operativo.</p>
          <textarea v-model="draft" aria-label="Relato del parte de planta" @input="invalidateReview" />
          <label class="notes-label">Observaciones de la revisión<textarea v-model="notes" class="notes" placeholder="Cargas pendientes, paradas previstas, cambios de artículo o hechos que explican el día…" @input="invalidateReview" /></label>
          <div class="review-box">
            <label><input v-model="approved" type="checkbox" :disabled="reviewedCount !== report.sectors.length || !draft.trim()" /> Revisé todos los bloques y este texto está listo para compartir.</label>
            <p v-if="reviewedCount !== report.sectors.length">Marcá la revisión en cada sector, incluidos los que tienen datos pendientes.</p>
            <button class="primary" :disabled="!approved || copying" @click="copyReport">{{ copying ? 'Copiando…' : 'Copiar parte revisado' }}</button>
            <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
          </div>
          <details class="ai-preview">
            <summary>Preparación del análisis de IA</summary>
            <p>Destino previsto: Google Gemini. Envío externo pendiente de autorización; no se transmiten datos desde esta pantalla.</p>
            <p>La evidencia reúne fecha, indicadores por sector, etiquetas de máquinas y lotes, ensayos, cobertura, motivos de paradas y desempeño por revisor anonimizado. No incluye nombres de revisores ni la clave API.</p>
            <button :disabled="preparing" @click="prepareAi">{{ preparing ? 'Preparando…' : 'Ver contenido propuesto' }}</button>
            <p v-if="aiError" role="alert">{{ aiError }}</p>
            <pre v-if="aiPayload">{{ JSON.stringify(aiPayload, null, 2) }}</pre>
          </details>
        </section>
        <aside class="evidence-panel" aria-label="Evidencia por sector">
          <div class="panel-heading"><div><p class="eyebrow">FUENTES Y CÁLCULOS</p><h2>Revisión por sector</h2></div></div>
          <article v-for="sector in report.sectors" :key="sector.id" class="sector" :class="{ pending: sector.state !== 'por_revisar' }">
            <div class="sector-heading"><h3>{{ sector.title }}</h3><span class="tag">{{ stateLabel(sector) }}</span></div>
            <p class="sector-note">{{ sector.note }}</p>
            <p v-for="message in sector.errors" :key="message" class="alert">{{ message }}</p>
            <details v-if="sector.rows.length">
              <summary>Ver {{ sector.rows.length }} registros agrupados y sus valores</summary>
              <div class="evidence-rows"><div v-for="(row,index) in sector.rows" :key="index" class="evidence-row">
                <strong>{{ row.label }}</strong><p v-if="row.shifts?.length">Turnos con registros: {{ row.shifts.join(', ') }}</p>
                <dl><div v-for="(metric,i) in row.metrics" :key="i"><dt>{{ metric.label }}</dt><dd>{{ number(metric.value,metric.unit==='kg/h'?0:2) }} {{ metric.unit }}</dd></div></dl>
                <p v-if="row.detail">{{ row.detail }}</p>
                <p v-if="row.coverage">Cobertura HVI: {{ Object.entries(row.coverage).map(([key,value])=>`${key} ${number(value*100)}%`).join(' · ') }}</p>
              </div></div>
            </details>
            <p v-else class="missing">Sin registros para esta consulta. Confirmar si falta carga o si no hubo actividad.</p>
            <p class="imports">{{ sector.imports.length ? sector.imports.map(i=>`${i.fuente}: ${dateTime(i.last_import_date)}`).join(' · ') : 'Última importación no disponible para esta fuente.' }}</p>
            <label class="sector-review"><input type="checkbox" :checked="!!checks[sector.id]" @change="setChecked(sector.id,$event.target.checked)" /> Revisé los datos y las limitaciones de este bloque.</label>
          </article>
        </aside>
      </div>
      <footer><p v-for="item in report.limitations" :key="item">{{ item }}</p><p>La revisión se conserva solamente mientras esta consulta está abierta. Cambiar la fecha o actualizar requiere una nueva revisión.</p></footer>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, onActivated, onDeactivated, onUnmounted, nextTick, ref, watch } from 'vue'
import { RouterLink, onBeforeRouteLeave } from 'vue-router'
defineOptions({name:'ParteDiarioPlanta'})
import BlendomatParteTable from './BlendomatParteTable.vue'
import CardasParteMatrix from './CardasParteMatrix.vue'
const now = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const yesterday = new Date(`${now}T12:00:00Z`); yesterday.setUTCDate(yesterday.getUTCDate()-1)
const day=ref(yesterday.toISOString().slice(0,10)), report=ref(null), draft=ref(''), notes=ref(''), checks=ref({}), approved=ref(false), loading=ref(false), error=ref(''), copying=ref(false), copyStatus=ref(''), preparing=ref(false), aiPayload=ref(null), aiError=ref('')
const newerData=ref(false)
let freshnessTimer, savedScroll=0, checkingVersion=false
const blendomatTable=ref(null),copyingBlendomat=ref(false),blendomatStatus=ref('')
const blendomatRows=computed(()=>report.value?.sectors.find(s=>s.id==='fibra')?.rows || [])
const pending=computed(()=>report.value?.sectors.filter(s=>s.state!=='por_revisar') || [])
const reviewedCount=computed(()=>Object.values(checks.value).filter(Boolean).length)
const number=(value,digits=2)=>value===null||value===undefined?'Sin dato':Number(value).toLocaleString('es-AR',{maximumFractionDigits:digits})
const dateTime=value=>value?new Date(value).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'}):'sin fecha'
const stateLabel=sector=>sector.state==='error'?'Error de consulta':sector.state==='sin_datos'?'Sin registros':'Por revisar'
function invalidateReview(){approved.value=false;copyStatus.value=''}
function setChecked(id,value){checks.value={...checks.value,[id]:value};invalidateReview()}
function reset(){newerData.value=false;blendomatStatus.value='';report.value=null;draft.value='';notes.value='';checks.value={};aiPayload.value=null;aiError.value='';invalidateReview()}
watch(day,reset)
async function load(){
  if(loading.value)return
  reset();loading.value=true;error.value=''
  try{const response=await fetch(`/api/produccion/parte-planta?date=${encodeURIComponent(day.value)}`,{cache:'no-store',signal:AbortSignal.timeout(60000)});const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo consultar la planta.');report.value=data;draft.value=data.narrative}
  catch(e){error.value=e.message}finally{loading.value=false}
}
async function prepareAi(){
  if(!report.value||preparing.value)return
  preparing.value=true;aiError.value='';const hash=report.value.hash
  try{const response=await fetch('/api/produccion/parte-planta/preparar-ia',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:report.value.date,hash}),signal:AbortSignal.timeout(60000)});const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo preparar la evidencia.');if(report.value?.hash===hash)aiPayload.value=data}
  catch(e){aiError.value=e.message}finally{preparing.value=false}
}
async function copyReport(){
  if(!approved.value||reviewedCount.value!==report.value?.sectors.length||!draft.value.trim())return
  copying.value=true;copyStatus.value=''
  try{const text=draft.value.replace('Borrador para revisión. Lectura local basada en datos registrados.','Lectura local basada en datos registrados.');await navigator.clipboard.writeText(`${text}${notes.value.trim()?'\n\nObservaciones de la revisión\n'+notes.value.trim():''}\n\nRevisado el ${dateTime(new Date().toISOString())}.`);copyStatus.value='Parte copiado. Podés pegarlo en el grupo de WhatsApp junto con las imágenes.'}
  catch{copyStatus.value='No se pudo acceder al portapapeles. Podés seleccionar el texto y copiarlo manualmente.'}finally{copying.value=false}
}
async function copyBlendomat(){
  if(!checks.value.fibra||!blendomatRows.value.length||copyingBlendomat.value)return
  copyingBlendomat.value=true;blendomatStatus.value=''
  try{const blob=await blendomatTable.value.imageBlob();if(!blob)throw new Error('Imagen no disponible');await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);blendomatStatus.value='Tabla copiada para pegar en WhatsApp.'}
  catch{blendomatStatus.value='No se pudo copiar la imagen. Revisá el permiso del portapapeles.'}finally{copyingBlendomat.value=false}
}
async function checkFreshness(){
  if(!report.value?.version||loading.value||checkingVersion)return
  const snapshot=report.value;checkingVersion=true
  try{const response=await fetch('/api/produccion/parte-planta/version',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)return;const result=await response.json();if(report.value===snapshot&&result.version)newerData.value=result.version!==snapshot.version}catch{}finally{checkingVersion=false}
}
onBeforeRouteLeave(()=>{savedScroll=document.querySelector('main.main-scroll')?.scrollTop || 0})
onActivated(async()=>{await nextTick();const main=document.querySelector('main.main-scroll');if(main)main.scrollTop=savedScroll;checkFreshness();clearInterval(freshnessTimer);freshnessTimer=setInterval(checkFreshness,120000)})
onDeactivated(()=>clearInterval(freshnessTimer))
onUnmounted(()=>clearInterval(freshnessTimer))
onMounted(load)
</script>

<style scoped>
.fresh-data{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#eaf3ed;border:1px solid #c4dccb;border-radius:7px;padding:10px 14px;margin:10px 0;font-size:12px;color:#335f44}

.blendomat-section{width:fit-content;max-width:100%;background:white;border:1px solid #dce4e7;border-radius:9px;margin-bottom:20px;overflow:hidden}.blendomat-scroll{overflow-x:auto}.blendomat-actions{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:0 16px 14px}.blendomat-actions .sector-review{margin:0}.blendomat-actions span{font-size:11px;color:#426a62}

.plant-report{max-width:1680px;margin:auto;padding:24px;color:#233743;background:#f3f6f7;min-height:100%;font-family:system-ui,sans-serif}.report-header{display:flex;justify-content:space-between;align-items:center;gap:20px}.eyebrow{font-size:10px;font-weight:750;letter-spacing:1.6px;color:#58757a;margin:0 0 7px}h1{font-size:30px;font-weight:700;margin:0;letter-spacing:-.7px}h2{font-size:18px;font-weight:650;margin:0}h3{font-size:15px;font-weight:650;margin:0}p{line-height:1.6;margin:7px 0;font-size:13px}.report-header a{font-size:12px;color:#18665e}button{font:inherit;font-size:12px;border:1px solid #cad8db;border-radius:6px;background:white;padding:9px 13px;cursor:pointer}button:disabled{opacity:.45;cursor:default}.primary{background:#185c55;color:white;border-color:#185c55}.toolbar{display:flex;align-items:end;gap:12px;margin:22px 0}.toolbar label{display:flex;flex-direction:column;gap:5px;font-size:11px}.toolbar input{padding:7px 10px;background:white;border:1px solid #cad8db;border-radius:5px}.toolbar span{font-size:11px;color:#6b7b84;padding-bottom:8px}.coverage{display:flex;align-items:center;justify-content:space-between;padding:20px 24px;background:#e8f0f0;border:1px solid #ccdede;border-radius:9px;margin-bottom:20px}.counts{display:flex;gap:25px;flex-shrink:0}.counts strong{font-size:25px;text-align:center}.counts small{display:block;font-size:10px;font-weight:400}.report-workspace{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:20px;align-items:start}.draft-panel,.evidence-panel{background:white;border:1px solid #dce4e7;border-radius:9px;padding:22px;min-width:0}.panel-heading,.sector-heading{display:flex;justify-content:space-between;align-items:center;gap:10px}.tag{font-size:10px;border:1px solid #d6e2e5;border-radius:4px;padding:4px 7px;color:#56727a;white-space:nowrap}.explanation{color:#6b7b84;font-size:12px;margin:14px 0}textarea{display:block;width:100%;min-height:620px;resize:vertical;border:1px solid #d5e0e3;border-radius:6px;padding:14px;font:13px/1.8 system-ui,sans-serif;color:#233743;background:#fcfdfd;box-sizing:border-box}.notes-label{display:block;font-size:12px;font-weight:600;margin:18px 0}.notes{min-height:100px;margin-top:8px}.review-box{background:#eff5f2;padding:15px;border-radius:7px}.review-box label,.sector-review{font-size:12px;display:flex;gap:9px;align-items:start}.review-box p{font-size:11px;color:#617778}.review-box button{margin-top:12px}.sector{padding:18px 0;border-bottom:1px solid #e2e9ec}.sector.pending{border-left:3px solid #c69b54;padding-left:12px}.sector-note,.imports{font-size:11px;color:#647d86}.imports{margin:12px 0}.missing{font-size:12px;color:#886526}.sector-review{margin-top:13px;color:#365b58}input[type=checkbox]{accent-color:#185c55;margin-top:2px}summary{cursor:pointer;font-size:12px;color:#246c70;padding:8px 0}.evidence-rows{max-height:470px;overflow:auto}.evidence-row{padding:12px;background:#f5f8f9;margin:6px 0;border-radius:5px}.evidence-row>strong{font-size:12px}.evidence-row p{font-size:11px;color:#607780}dl{margin:9px 0}dl div{display:flex;justify-content:space-between;gap:14px;font-size:11px;padding:3px 0}dd{font-weight:650;text-align:right}.alert{background:#fff0e9;color:#8b482b;padding:12px;border-radius:5px}.loading{padding:35px;text-align:center}.ai-preview{margin-top:20px;border-top:1px solid #e0e7e9;padding-top:10px}.ai-preview pre{max-height:400px;overflow:auto;font-size:10px;white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f7f8;padding:12px}.ai-preview p,footer p{font-size:11px;color:#6a7f87}footer{margin-top:20px}button:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible{outline:2px solid #25867a;outline-offset:3px}@media(max-width:1000px){.report-workspace{grid-template-columns:1fr}.report-header,.coverage{align-items:flex-start;flex-direction:column}.plant-report{padding:16px}.toolbar{flex-wrap:wrap}}
</style>
