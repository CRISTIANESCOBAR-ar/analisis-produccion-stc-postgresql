<template>
 <section class="loom-page isolate">
  <header class="loom-header">
   <div class="toolbar"><div class="heading"><span class="eyebrow">TEJEDURÍA</span><h1>Partidas por telar</h1></div>
   <div class="filters">
    <label>Telar<select v-model="machine" aria-label="Telar"><option value="" disabled>Seleccionar</option><option v-for="item in machines" :key="item.machine" :value="item.machine">{{ machineLabel(item.machine,'telar') }}</option></select></label>
    <CustomDatepicker v-model="start" label="Desde" compact />
    <CustomDatepicker v-model="end" label="Hasta" compact />
    <button @click="resetRange" class="secondary">Últimos 30 días</button>
    <button @click="load" :disabled="loading || !machine">{{ loading?'Consultando…':'Consultar' }}</button>
   </div></div>
   <div class="header-meta" aria-live="polite">
    <template v-if="report"><span><strong>{{ report.rows.length }}</strong> partidas · {{ machineLabel(report.machine,'telar') }}</span><span><strong>{{ report.omittedZero }}</strong> turnos sin producción excluidos de eficiencia</span><span :class="{'attention':report.returnWarnings}"><strong>{{ report.returnWarnings }}</strong> posibles reapariciones</span><span class="history-note">Historia completa de las partidas del período</span></template>
    <span v-else-if="loading" role="status">Consultando el historial del telar…</span>
    <span v-else>Consulta automática al cambiar el telar o las fechas.</span>
   </div>
  </header>
  <p v-if="error" role="alert" class="error">{{ error }} <button v-if="!machines.length" @click="initialize">Reintentar</button></p>
  <template v-if="report">
   <details class="method"><summary>Alcance y criterios de cálculo</summary>
    <p>Actividad por fecha productiva: <b>{{ dayText(report.start) }} al {{ dayText(report.end) }}</b>. Fechas, metros e indicadores incluyen toda la historia registrada de cada partida en este telar, incluso fuera del período.</p>
    <p>Eficiencia = 100 × pasadas leídas / pasadas teóricas. Se excluyen los registros con cero metros para que turnos no trabajados, por ejemplo feriados, no reduzcan el resultado. Una producción cero no identifica por sí sola el motivo de inactividad. RT105 y RU105: roturas de trama y urdimbre por 100.000 pasadas.</p>
    <p>Inicio = menor fecha/hora inicial. Final = mayor fecha/hora final registrada; no certifica el cierre de una partida que siga en producción. En el turno C, los tramos de madrugada y el final a las 06:00 que conservan la fecha productiva se ubican en el día siguiente. Las fechas calendario ya correctas se conservan. Los valores ausentes quedan vacíos.</p>
   </details>
   <p v-if="report.unidentifiedActivity" class="warning">{{ report.unidentifiedActivity }} registros con producción en el período no tienen partida identificada y no pueden agruparse.</p>
   <div class="table-scroll">
    <table aria-label="Partidas tejidas por telar">
     <thead><tr><th>Partida</th><th>Nombre del artículo</th><th>Código del artículo</th><th>Inicio registrado</th><th>Final registrado</th><th class="numeric">Metros</th><th class="numeric">Metros encogidos</th><th class="numeric">Eficiencia %</th><th class="numeric">RT105</th><th class="numeric">RU105</th><th>Observaciones</th></tr></thead>
     <tbody><template v-for="row in report.rows" :key="row.partida"><tr :class="{'has-warning':row.returns.length,'is-expanded':expanded===row.partida}">
      <td><button class="partida partida-toggle" :aria-expanded="expanded===row.partida" :aria-controls="'shifts-'+row.partida" @click="expanded=expanded===row.partida?null:row.partida" :title="expanded===row.partida?'Ocultar turnos':'Ver detalle por turno'"><span aria-hidden="true">{{ expanded===row.partida?'▾':'▸' }}</span> {{ row.partida }}</button></td>
      <td class="article-name"><div v-for="article in row.articles" :key="article">{{ row.articleNames?.[article]?.join(' / ') || '' }}</div></td>
      <td class="article-code"><div v-for="article in row.articles" :key="article">{{ article }}</div></td>
      <td class="timestamp">{{ timeText(row.start) }}<small v-if="row.beforeRange" class="boundary">Comenzó antes del período</small></td>
      <td class="timestamp">{{ timeText(row.end) }}<small v-if="row.afterRange" class="boundary">Hay registros posteriores al período</small></td>
      <td class="numeric">{{ number(row.meters,0) }}</td><td class="numeric">{{ number(row.shrunkMeters,0) }}</td><td class="numeric efficiency">{{ compactNumber(row.efficiency,2) }}</td><td class="numeric">{{ compactNumber(row.rt105,2) }}</td><td class="numeric">{{ compactNumber(row.ru105,2) }}</td>
      <td class="observations"><span>{{ row.records }} registros</span><small v-if="row.omittedZero">{{ row.omittedZero }} con cero metros excluidos de eficiencia.</small><small v-if="row.missingEfficiency" class="warning">{{ row.missingEfficiency }} registros sin datos válidos para eficiencia.</small><small v-if="row.invalidTimes" class="warning">{{ row.invalidTimes }} registros con fecha u hora inválida; límites incompletos.</small><small v-if="row.articles.length>1" class="warning">Más de un artículo registrado: revisar carga.</small>
       <details v-if="row.returns.length" class="return-warning"><summary>Posible error de carga: la partida reaparece</summary><p v-for="(item,i) in row.returns" :key="i">{{ timeText(item.at) }}: vuelve a registrar producción después de {{ item.after.join(', ') }} en el mismo telar. Revisar la secuencia; los datos originales se conservan.</p></details>
      </td>
     </tr>
     <tr v-if="expanded===row.partida" class="shift-detail-row"><td colspan="11">
      <section :id="'shifts-'+row.partida" class="shift-detail" :aria-label="'Turnos de partida '+row.partida">
       <div class="detail-heading"><strong>Detalle por turno · {{ row.partida }}</strong><span>{{ row.shifts?.length || 0 }} turnos · historia completa · orden cronológico</span><button class="close-detail" @click="expanded=null" :aria-label="'Cerrar turnos de partida '+row.partida">Cerrar</button></div>
       <p class="detail-note">Se destaca la eficiencia inferior y RT105/RU105 superiores al promedio de esta partida. Es una comparación interna, no un límite de aceptación. Los turnos sin producción se conservan visibles y se excluyen de eficiencia. Un tramo parcial puede producir menos metros; compara también eficiencia y tasas de rotura.</p>
       <div class="shift-scroll"><table class="shift-table" :aria-label="'Detalle por turno de partida '+row.partida">
        <thead><tr><th>Fecha productiva</th><th>Turno</th><th>Inicio</th><th>Final</th><th class="numeric">Metros</th><th class="numeric">Metros encogidos</th><th class="numeric">Eficiencia %</th><th class="numeric">RT105</th><th class="numeric">RU105</th><th class="numeric">Roturas trama</th><th class="numeric">Roturas urdimbre</th><th class="numeric">Pasadas leídas<br />(miles)</th><th class="numeric">Pasadas teóricas<br />(miles)</th><th>Observaciones</th></tr></thead>
        <tbody><tr v-for="(shift,index) in row.shifts || []" :key="index" :class="{'no-production':shift.meters===0}">
         <td>{{ dayText(shift.day) }}</td><td><span class="shift-label">{{ shift.shift }}</span></td><td>{{ timeText(shift.start) }}</td><td>{{ timeText(shift.end) }}</td>
         <td class="numeric">{{ number(shift.meters,0) }}</td><td class="numeric">{{ number(shift.shrunkMeters,0) }}</td>
         <td class="numeric" :class="{'worse-value':below(shift.efficiency,row.efficiency)}">{{ compactNumber(shift.efficiency,2) }}</td>
         <td class="numeric" :class="{'worse-value':above(shift.rt105,row.rt105)}">{{ compactNumber(shift.rt105,2) }}</td><td class="numeric" :class="{'worse-value':above(shift.ru105,row.ru105)}">{{ compactNumber(shift.ru105,2) }}</td>
         <td class="numeric">{{ compactNumber(shift.weftStops) }}</td><td class="numeric">{{ compactNumber(shift.warpStops) }}</td><td class="numeric">{{ compactNumber(shift.picksThousands) }}</td><td class="numeric">{{ compactNumber(shift.theoreticalThousands) }}</td>
         <td class="shift-observations"><span v-if="shift.meters===0">Sin producción · excluido de eficiencia.</span><span v-if="shift.hours!=null && shift.hours<7.999999">Tramo parcial ({{ number(shift.hours) }} h).</span><span v-if="shift.records>1">{{ shift.records }} registros consolidados.</span><span v-if="shift.missingEfficiency">Datos incompletos para eficiencia.</span><span v-if="shift.invalidTimes">Revisar fecha u hora.</span><span v-if="shift.day<report.start || shift.day>report.end">Fuera del período seleccionado · incluido en la historia.</span></td>
        </tr><tr v-if="!row.shifts?.length"><td colspan="14">No hay detalle disponible. Pulsa Consultar para actualizar.</td></tr></tbody>
       </table></div>
      </section>
     </td></tr></template><tr v-if="!report.rows.length"><td colspan="11" class="empty-state">No hay partidas con metros producidos en este telar durante el período seleccionado.</td></tr></tbody>
    </table>
   </div>
  </template>
  <p v-else-if="!loading && !error" class="empty-state">Selecciona el telar y las fechas para consultar automáticamente.</p>
 </section>
</template>
<script setup>
import { ref,onMounted,onBeforeUnmount,nextTick,watch } from 'vue'
import { useRoute } from 'vue-router'
import CustomDatepicker from '../CustomDatepicker.vue'
import { machineLabel } from '../../../../shared/plantaLabels.js'
function defaultRange(){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 const from=new Date(today+'T12:00:00Z');from.setUTCDate(from.getUTCDate()-29)
 return {start:from.toISOString().slice(0,10),end:today}
}
const route=useRoute()
const initial=defaultRange()
const queryDay=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value+'T12:00:00Z')) && new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value
const linkedRange=queryDay(route?.query?.start)&&queryDay(route?.query?.end)&&route.query.start<=route.query.end
const start=ref(linkedRange?route.query.start:initial.start),end=ref(linkedRange?route.query.end:initial.end),machine=ref(''),machines=ref([]),report=ref(null),loading=ref(false),error=ref('')
const expanded=ref(null)
const below=(value,reference)=>value!=null&&reference!=null&&value<reference
const above=(value,reference)=>value!=null&&reference!=null&&value>reference
let request=0,controller=null,dateTimer=null,ready=false
function cancelPending(){
 clearTimeout(dateTimer);dateTimer=null
 controller?.abort();controller=null;request++
}
watch([machine,start,end],(values,previous)=>{
 cancelPending();expanded.value=null;report.value=null;error.value='';loading.value=false
 if(!ready)return
 if(!machine.value||!start.value||!end.value||start.value>end.value){error.value='Selecciona un telar y un rango de fechas válido.';return}
 if(values[0]!==previous[0])load()
 else dateTimer=setTimeout(load,300)
})
function resetRange(){const range=defaultRange();start.value=range.start;end.value=range.end}
const dayText=day=>day?day.slice(8,10)+'/'+day.slice(5,7)+'/'+day.slice(0,4):''
const timeText=value=>value?dayText(value.slice(0,10))+' '+value.slice(11,16):''
const number=(value,decimals=2)=>value==null?'':Number(value).toLocaleString('es-AR',{minimumFractionDigits:decimals,maximumFractionDigits:decimals})
const compactNumber=(value,decimals=1)=>value==null?'':Number(value).toLocaleString('es-AR',{minimumFractionDigits:0,maximumFractionDigits:decimals})
async function load(){
 if(!machine.value||!start.value||!end.value||start.value>end.value){error.value='Selecciona un telar y un rango de fechas válido.';return}
 cancelPending();controller=new AbortController()
 const current=++request;loading.value=true;error.value='';report.value=null;expanded.value=null
 try{
  const params=new URLSearchParams({machine:machine.value,start:start.value,end:end.value})
  const response=await fetch('/api/produccion/partidas-telar?'+params,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(60000)])})
  const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo consultar el telar.')
  if(current===request)report.value=data
 }catch(e){if(current===request)error.value=e.message}finally{if(current===request)loading.value=false}
}
async function initialize(){
 ready=false;cancelPending();error.value='';loading.value=true
 try{
  const response=await fetch('/api/produccion/partidas-telar/telares',{cache:'no-store',signal:AbortSignal.timeout(15000)})
  const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudieron consultar los telares.')
  machines.value=data.rows||[];machine.value=machines.value.some(row=>row.machine===route?.query?.machine)?route.query.machine:machines.value[0]?.machine||''
  await nextTick();ready=true;loading.value=false
  if(machine.value)await load();else error.value='No hay telares registrados.'
 }catch(e){error.value=e.message;loading.value=false}
}
onMounted(initialize)
onBeforeUnmount(()=>{ready=false;cancelPending()})
</script>
<style scoped>
.loom-page{padding:10px 12px;height:100%;min-height:0;display:flex;flex-direction:column;gap:8px;background:#f6f8fa;color:#25364a;font-size:13px}.loom-header{position:relative;z-index:20;flex-shrink:0;background:white;border:1px solid #dfe6eb;border-radius:9px;padding:10px 12px}.toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:10px 20px}.heading{display:flex;align-items:baseline;gap:9px;white-space:nowrap}.eyebrow{font-size:9px;font-weight:700;letter-spacing:.1em;color:#2c7b77}h1{font-size:17px;font-weight:650;margin:0}.filters{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-left:auto}.filters>label{display:flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap}.filters :deep(.fecha-controls){gap:6px}.filters :deep(.fecha-controls>label){font-size:12px}select,button{font:inherit;border:1px solid #ccd7df;border-radius:6px;background:white;padding:5px 9px}button{cursor:pointer;background:#1d6561;color:white;border-color:#1d6561;font-weight:600}button.secondary{background:white;color:#466574;border-color:#d5e0e7}button:disabled{opacity:.55;cursor:wait}.header-meta{display:flex;align-items:center;flex-wrap:wrap;gap:4px 16px;font-size:11px;color:#637588;margin-top:8px;min-height:17px}.header-meta strong{font-weight:650;color:#25364a}.header-meta .attention{color:#975a17}.header-meta .attention strong{color:inherit}.history-note{margin-left:auto}.method{font-size:11px;color:#64758a;line-height:1.6;flex-shrink:0}.method>summary{cursor:pointer;width:fit-content;color:#526c7e}.method p{margin:6px 0}.table-scroll{flex:1;min-height:0;overflow:auto;background:white;border:1px solid #dfe6eb;border-radius:9px}table{width:100%;border-collapse:separate;border-spacing:0;font-size:12px;white-space:nowrap}th{position:sticky;top:0;z-index:1;background:#eaf0f4;color:#485d70;font-weight:600;font-size:11px;text-align:left}th,td{padding:8px 12px;border-bottom:1px solid #e7edf1}td{vertical-align:top}tbody tr:last-child td{border-bottom:0}tbody tr:hover{background:#f7fafb}.numeric{text-align:right;font-variant-numeric:tabular-nums}.efficiency{font-weight:650;color:#1d6561}.partida{font-size:13px}.article-name>div,.article-code>div{min-height:18px;line-height:18px}.article-name{font-weight:500}.article-code{color:#687b8e;font-size:11px}small{display:block;font-size:10px;color:#687b8e;line-height:1.6;margin-top:4px}.boundary{color:#356f91}.observations{min-width:190px;max-width:340px;white-space:normal;font-size:11px}.return-warning{margin-top:7px;color:#975a17;line-height:1.5}.return-warning summary{cursor:pointer;font-weight:600}.return-warning p{margin-top:6px}.has-warning{background:#fffaf0}.warning{color:#975a17}.error{background:#fff0ee;color:#a53329;padding:12px;border-radius:8px;margin:12px 0}.empty-state{text-align:center;padding:36px;color:#697e90}footer{padding:12px 2px}button:focus-visible,select:focus-visible{outline:2px solid #2b8982;outline-offset:3px}@media(max-width:1050px){.filters{margin-left:0}.history-note{margin-left:0}}@media(max-width:650px){.loom-page{padding:8px}.filters{gap:8px}.eyebrow{display:none}.header-meta{gap:3px 12px}.heading h1{font-size:16px}}
.partida-toggle{background:transparent;color:#245f72;border:0;padding:1px 0;font-weight:650;white-space:nowrap}.partida-toggle:hover{text-decoration:underline}.is-expanded{background:#edf4f7}.shift-detail-row>td{padding:0 12px 12px;background:#edf4f7}.shift-detail{width:calc(100vw - 110px);max-width:100%;box-sizing:border-box;border:1px solid #cddde5;border-radius:8px;background:white;padding:10px;white-space:normal}.detail-heading{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;font-size:12px}.detail-heading>span{font-size:11px;color:#657b8a}.close-detail{margin-left:auto;background:white;color:#466574;border-color:#d5e0e7;padding:3px 8px;font-size:11px}.detail-note{font-size:11px;color:#637588;line-height:1.5;margin:6px 0 9px}.shift-scroll{overflow:auto;max-height:55vh}.shift-table{font-size:11px}.shift-table th{background:#edf3f7;z-index:2}.shift-table th,.shift-table td{padding:7px 9px}.shift-label{font-weight:650}.shift-observations{min-width:150px;max-width:230px;white-space:normal;font-size:10px;color:#697c8c}.shift-observations span{display:block}.worse-value{background:#fff0d8;color:#8b531b;font-weight:650}.no-production{color:#7c8993;background:#f3f5f6}
</style>
