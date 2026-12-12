<template>
  <main class="articles-page">
    <header class="page-heading"><div><p class="eyebrow">INGENIERÍA DE PRODUCTO</p><h1>Artículos y desarrollos</h1><p>Fichas físicas, recetas y versiones recibidas de Legacy.</p></div><div class="actions"><button :disabled="busy" @click="refresh">Actualizar</button><button @click="tab='import'">Importar recetas</button></div></header>
    <p v-if="error" class="alert error" role="alert">{{ error }}</p><p v-if="notice" class="alert" role="status">{{ notice }}</p>
    <nav class="tabs" aria-label="Vistas de artículos"><button v-for="t in tabs" :key="t.id" :class="{active:tab===t.id}" @click="tab=t.id">{{ t.label }}</button></nav>

    <section v-if="tab==='import'" class="panel">
      <h2>Recibir recetas de Legacy</h2><p>El archivo original y cada versión se conservan en STC. Las correcciones se realizan en Legacy.</p>
      <div class="form-grid"><label>Archivo XLSX o CSV<input type="file" accept=".xlsx,.csv" @change="chooseFile"></label><label>Operador informado<input v-model="operator" maxlength="120"></label><label>Alcance<select v-model="coverage" @change="preview=null"><option value="partial">Parcial: conservar artículos ausentes</option><option value="complete">Completo para la filial indicada</option></select></label><label>Filial para exportación completa<input v-model="scope" :disabled="coverage!=='complete'" @input="preview=null"></label></div>
      <button :disabled="busy||!fileData" @click="previewImport">Previsualizar carga</button>
      <div v-if="preview" class="import-review"><h3>{{ preview.articles }} artículos · {{ preview.lines }} líneas</h3><p>{{ reportText(preview.report) }}</p><p v-if="preview.report.incompleteLines" class="alert">{{ preview.report.incompleteLines }} líneas tienen concentración o cantidad sin informar. Se conservarán como datos faltantes y no se considerarán consumo cero.</p><p v-if="preview.report.absent" class="alert">{{ preview.report.absent }} artículos quedarán marcados como ausentes de esta exportación. Su historial se conserva.</p><details><summary>Artículos con cambios</summary><ul><li v-for="c in preview.changes" :key="c.scope+c.article">{{ c.article }} · Filial {{ c.scope }} · {{ changeLabel(c.type) }}<ul v-if="c.differences?.length"><li v-for="(d,j) in c.differences" :key="j">{{ d.label }}: {{ d.before??'—' }} → {{ d.after??'—' }}</li></ul></li></ul></details><button class="primary" :disabled="busy" @click="applyImport">Incorporar versión revisada</button></div>
      <hr><h2>Fichas físicas</h2><p>Capturá el estado actual para comenzar el historial. Las siguientes importaciones normales de fichaArtigo.csv archivarán sus cambios automáticamente.</p><button :disabled="busy" @click="captureFichas">Capturar tb_fichas actual</button>
    </section>

    <section v-if="tab==='compare'">
      <p v-if="pendingFichas" class="alert">Todavía no hay fichas archivadas. <button @click="tab='import'">Iniciar captura</button></p>
      <div class="selection-grid">
        <section v-for="(side,index) in sides" :key="index" class="panel article-select"><h2>{{ index===0?'Artículo base':'Desarrollo / versión a revisar' }}</h2>
          <label>Buscar por código o nombre<input v-model="side.search" placeholder="ROMA, THOR, STOMP…"></label>
          <label>Artículo<select v-model="side.article" @change="loadSide(index)"><option value="">Seleccionar artículo</option><option v-for="a in articleOptions(side.search)" :key="a.code" :value="a.code">{{ a.code }} · {{ a.name }}{{ a.production?'':' · fuera de producción' }}</option></select></label>
          <label>Versión de ficha física<select v-model="side.fichaId"><option value="">Sin ficha archivada</option><option v-for="v in side.versions.filter(v=>v.kind==='ficha')" :key="v.id" :value="v.id">{{ versionLabel(v) }}</option></select></label>
          <label>Versión de receta / filial<select v-model="side.recipeId"><option value="">Sin receta archivada</option><option v-for="v in side.versions.filter(v=>v.kind==='receta')" :key="v.id" :value="v.id">{{ versionLabel(v) }} · Filial {{ v.scope }}{{ v.present?'':' · ausente del último archivo' }}</option></select></label>
          <div class="article-summary"><strong>{{ weight(index) }} kg/ml</strong><span>{{ ficha(index)?.payload.technical.TRAMA || 'Sin trama informada' }}</span></div>
          <small v-if="ficha(index)">Ficha: {{ date(ficha(index).created_at) }} · Receta: {{ date(recipe(index)?.created_at) }}</small>
          <small v-if="ficha(index)&&recipe(index)&&ficha(index).import_id!==recipe(index).import_id">Son capturas independientes. Verificá las fechas antes de comparar.</small>
        </section>
        <section class="panel criteria"><h2>Criterio de comparación</h2><label>Consumo esperado<select v-model="settings.mode"><option value="kg">Igual consumo por kg de tejido</option><option value="meter">Igual consumo por metro</option></select></label><label>Tolerancia de consumo (%)<input v-model="settings.tolerance" type="number" min="0" max="100" step="0.1"></label><label>Base de metros · receta base<input v-model="settings.baseMeters" type="number" min="0" step="any" placeholder="Metros representados por los refuerzos"></label><label>Base de metros · desarrollo<input v-model="settings.devMeters" type="number" min="0" step="any" placeholder="Metros representados por los refuerzos"></label><p class="hint">La base de refuerzos/acabado debe confirmarse. El lote patrón distribuye únicamente los baños iniciales.</p><div v-if="comparison" class="factor">Factor <strong>{{ fmt(comparison.factor,5) }}</strong><span>{{ fmt((comparison.factor-1)*100) }}% de consumo por metro respecto de la base</span></div></section>
      </div>
      <div class="toolbar"><label class="inline"><input v-model="onlyDifferences" type="checkbox"> Mostrar solo diferencias</label><button :disabled="!comparison" @click="copyNotes">Copiar observaciones</button><button :disabled="!comparison" @click="exportComparison">Exportar CSV</button></div>
      <section class="panel"><h2>Parámetros físicos · tb_fichas</h2><p v-if="!ficha(0)||!ficha(1)" class="empty">Seleccioná una ficha física en cada lado.</p><div v-else class="table-scroll"><table><thead><tr><th>Parámetro</th><th>Base</th><th>Desarrollo</th><th>Diferencia numérica</th></tr></thead><tbody><tr v-for="r in physicalRows" :key="r.field" :class="{changed:!r.same}"><th>{{ r.field }}</th><td>{{ r.base??'—' }}</td><td>{{ r.development??'—' }}</td><td>{{ r.delta===null?'—':fmt(r.delta,4) }}</td></tr></tbody></table><p v-if="!physicalRows.length" class="empty">No hay diferencias físicas.</p></div></section>
      <section class="panel"><h2>Recetas y consumos</h2><p v-if="comparisonError" class="alert">{{ comparisonError }}</p><template v-if="comparison">
        <p>Consumos normalizados por metro. Esperado en la base de {{ fmt(Number(settings.devMeters)) }} m del desarrollo. Los baños iniciales se revisan por separado.</p>
        <div class="table-scroll"><table class="recipe-table"><thead><tr><th>Proceso / insumo</th><th>Artículo base</th><th>Desarrollo cargado</th><th>Esperado / diferencia</th></tr></thead><tbody><tr v-for="r in recipeRows" :key="r.key" :class="{changed:r.status!=='Dentro de tolerancia'}"><th><span>{{ r.processName }} · {{ r.machineName }}</span><strong>{{ r.item }} · {{ r.itemName }}</strong><small v-if="r.sequenceDifference">Secuencia diferente: {{ r.base?.sequence }} → {{ r.development?.sequence }}</small></th><td><template v-if="r.base"><strong>{{ fmt(r.base.quantity,4) }} {{ r.base.quantityUnit }}</strong><small>{{ fmt(r.base.concentration,4) }} {{ r.base.concentrationUnit }} · {{ fmt(r.base.volume) }} L</small><small>SEQ {{ r.base.sequence }} · Lote {{ fmt(r.base.batchMeters) }} m</small><small>{{ fmt(r.basePerMeter,6) }} {{ r.base.quantityUnit }}/m</small></template><span v-else>Sin insumo</span></td><td><template v-if="r.development"><strong>{{ fmt(r.development.quantity,4) }} {{ r.development.quantityUnit }}</strong><small>{{ fmt(r.development.concentration,4) }} {{ r.development.concentrationUnit }} · {{ fmt(r.development.volume) }} L</small><small>SEQ {{ r.development.sequence }} · Lote {{ fmt(r.development.batchMeters) }} m</small><small>{{ fmt(r.devPerMeter,6) }} {{ r.development.quantityUnit }}/m</small></template><span v-else>Sin insumo</span></td><td><strong v-if="r.expectedQuantity!==null">{{ fmt(r.expectedQuantity,4) }} {{ r.base.quantityUnit }}</strong><small v-if="r.deltaPct!==null">Desvío: {{ fmt(r.deltaPct) }}%</small><span :class="['badge',r.status==='Dentro de tolerancia'?'ok':'review']">{{ r.status }}</span><small v-if="r.initial">Carga por arranque; no se escala automáticamente por peso.</small></td></tr></tbody></table></div>
        <p v-if="!recipeRows.length" class="empty">No hay diferencias con el filtro actual.</p><p class="hint">Un insumo con otro código se muestra separado. Igual cantidad no demuestra equivalencia técnica. Revisá concentración y volumen para evitar duplicar el factor de peso.</p>
      </template></section>
      <section class="panel"><h2>Guardar revisión</h2><div class="form-grid"><label>Título<input v-model="title" maxlength="200" placeholder="WARDEN RESINADO vs STOMP II"></label><label>Operador informado<input v-model="operator" maxlength="120"></label></div><label>Observaciones y validaciones de preproducción<textarea v-model="observations" maxlength="15000" rows="4" placeholder="Ej.: diferencias de encogimiento esperadas; validar en preproducción."></textarea></label><button class="primary" :disabled="busy||!comparison||!title.trim()" @click="saveComparison">Guardar con estas versiones</button><p class="hint">La revisión guardada conserva sus resultados, versiones y criterio aunque se reciban archivos nuevos.</p></section>
    </section>

    <section v-if="tab==='history'" class="panel"><h2>Historial del artículo seleccionado</h2><p>Elegí el artículo base en Comparar para consultar sus versiones. Podés comparar dos versiones del mismo código seleccionándolo en ambos lados.</p><div v-for="v in sides[0].versions" :key="v.id" class="history-row"><div><strong>{{ v.kind==='ficha'?'Ficha física':'Receta' }} · #{{ v.id }} · {{ changeLabel(v.change_type) }}</strong><p>{{ date(v.created_at) }} · {{ v.source_file }} · {{ v.actor }}</p><details v-if="versionChanges(v).length"><summary>Valores anteriores y nuevos</summary><ul><li v-for="(d,j) in versionChanges(v)" :key="j">{{ d.label }}: {{ d.before??'—' }} → {{ d.after??'—' }}</li></ul></details><p v-if="v.kind==='receta'">{{ legacySummary(v) }}</p><small v-if="v.coverage==='baseline'">Primera captura: no representa la fecha de vigencia en planta.</small></div><a :href="`${API}/importaciones/${v.import_id}/archivo`">Archivo original</a></div><hr><h2>Últimas importaciones</h2><div v-for="i in imports" :key="i.id" class="history-row"><div><strong>#{{ i.id }} · {{ i.kind }} · {{ i.source_file }}</strong><p>{{ date(i.created_at) }} · {{ i.actor }} · {{ reportText(i.report) }}</p></div><a :href="`${API}/importaciones/${i.id}/archivo`">Descargar</a></div></section>
    <section v-if="tab==='saved'" class="panel"><h2>Revisiones guardadas</h2><p v-if="!saved.length" class="empty">Todavía no hay revisiones guardadas.</p><div v-for="c in saved" :key="c.id" class="history-row"><div><strong>{{ c.title }}</strong><p>{{ date(c.created_at) }} · {{ c.actor }}</p><span v-if="c.newer_available" class="badge review">Hay versiones nuevas o artículos ausentes: volver a comparar</span><p>{{ c.observations }}</p><details><summary>Resultado guardado · motor {{ c.result.result.engineVersion }}</summary><ul><li v-for="r in c.result.result.rows" :key="r.key">{{ r.processName }} · {{ r.itemName }}: {{ r.status }} · desvío {{ fmt(r.deltaPct) }}%</li></ul></details></div><button @click="openSaved(c)">Abrir versiones originales</button></div></section>
    <footer>Legacy conserva la edición de origen. STC registra lo observado al importar; esa fecha no acredita cuándo se aplicó la receta en planta.</footer>
  </main>
</template>

<script setup>
import { computed,onMounted,reactive,ref } from 'vue'
import { compareArticles,physicalDiff,versionDiff } from '@shared/articulosComparison.js'
const API=(import.meta.env.VITE_API_BASE||'').replace(/\/$/,'')+'/api/produccion/articulos-desarrollos'
const tabs=[{id:'compare',label:'Comparar'},{id:'history',label:'Historial'},{id:'import',label:'Importar y capturar'},{id:'saved',label:'Revisiones guardadas'}]
const tab=ref('compare'),error=ref(''),notice=ref(''),busy=ref(false),catalog=ref([]),pendingFichas=ref(false),imports=ref([]),saved=ref([])
const sides=reactive([0,1].map(()=>({article:'',search:'',fichaId:'',recipeId:'',versions:[],request:0})))
const settings=reactive({mode:'kg',tolerance:1,baseMeters:'',devMeters:''})
const onlyDifferences=ref(false),title=ref(''),observations=ref(''),operator=ref('Operador STC'),fileData=ref(null),coverage=ref('partial'),scope=ref('05'),preview=ref(null)
const ficha=i=>sides[i].versions.find(v=>String(v.id)===String(sides[i].fichaId))
const recipe=i=>sides[i].versions.find(v=>String(v.id)===String(sides[i].recipeId))
const weight=i=>ficha(i)?.payload.technical['PESO/m CRU']??'—'
const fmt=(n,d=2)=>n===null||n===undefined||!Number.isFinite(Number(n))?'—':Number(n).toLocaleString('es-AR',{maximumFractionDigits:d})
const date=v=>v?new Date(v).toLocaleString('es-AR'):'Sin captura'
const changeLabel=v=>({initial:'Primera versión',technical:'Cambio técnico',administrative:'Cambio administrativo'})[v]||v
const versionLabel=v=>`#${v.id} · ${date(v.created_at)} · ${changeLabel(v.change_type)}${v.current?' · actual':''}`
const reportText=r=>`${r.new||0} nuevos · ${r.technical||0} cambios técnicos · ${r.administrative||0} administrativos · ${r.unchanged||0} sin cambios · ${r.absent||0} ausentes · ${r.returned||0} reaparecidos`
const versionChanges=v=>{
  const previous=sides[0].versions.find(p=>String(p.id)===String(v.previous_id))
  return previous?versionDiff(v.kind,previous.payload.technical,v.payload.technical):[]
}
const legacySummary=v=>'Legacy: '+[...new Set((v.payload.metadata??[]).map(m=>`${m.modifiedBy||m.includedBy||'Usuario sin informar'} · ${m.modified||m.included||'Fecha sin informar'}`))].join('; ')
async function api(endpoint,body) {
  const r=await fetch(API+endpoint,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const data=await r.json();if(!r.ok)throw Error(data.error||`Error ${r.status}`);return data
}
async function run(fn) {busy.value=true;error.value='';notice.value='';try{await fn()}catch(e){error.value=e.message}finally{busy.value=false}}
async function refreshData() {
  const [c,i,s]=await Promise.all([api('/catalogo'),api('/importaciones'),api('/comparaciones')]);catalog.value=c.rows;pendingFichas.value=c.pendingFichas;imports.value=i.rows;saved.value=s.rows
}
const refresh=()=>run(refreshData)
function articleOptions(search) {
  const map=new Map()
  for(const r of catalog.value) {
    const prev=map.get(r.articulo)||{code:r.articulo,name:'',production:false}
    if(r.kind==='ficha'){prev.name=r.data['NOME DE MERCADO']||r.data['NOME REDUZIDO']||prev.name;prev.production=r.present&&r.data['PRODUÇÃO']==='S'}
    else if(!prev.name)prev.name=r.data.name||''
    map.set(r.articulo,prev)
  }
  const q=search.toLocaleUpperCase();return [...map.values()].filter(r=>`${r.code} ${r.name}`.toLocaleUpperCase().includes(q)).sort((a,b)=>Number(b.production)-Number(a.production)||a.code.localeCompare(b.code))
}
async function loadSide(index,selection=null) {
  const s=sides[index],ticket=++s.request;s.versions=[];s.fichaId='';s.recipeId=''
  if(!s.article)return
  try {const data=await api('/versiones?'+new URLSearchParams({article:s.article}));if(ticket!==s.request)return;s.versions=data.rows;s.fichaId=selection?.ficha??data.rows.find(v=>v.kind==='ficha'&&v.current)?.id??'';s.recipeId=selection?.recipe??data.rows.find(v=>v.kind==='receta'&&v.current&&v.present)?.id??''}catch(e){error.value=e.message}
}
const physicalRows=computed(()=>ficha(0)&&ficha(1)?physicalDiff(ficha(0).payload.technical,ficha(1).payload.technical).filter(r=>!onlyDifferences.value||!r.same):[])
const calculated=computed(()=>{
  if(!ficha(0)||!ficha(1)||!recipe(0)||!recipe(1))return {error:'Seleccioná las versiones de ficha y receta de ambos artículos.'}
  try{return {result:compareArticles(ficha(0).payload.technical,ficha(1).payload.technical,recipe(0).payload.technical.lines,recipe(1).payload.technical.lines,settings)}}catch(e){return {error:e.message}}
})
const comparison=computed(()=>calculated.value.result),comparisonError=computed(()=>calculated.value.error)
const recipeRows=computed(()=>(comparison.value?.rows||[]).filter(r=>!onlyDifferences.value||r.status!=='Dentro de tolerancia'||r.sequenceDifference))
async function chooseFile(e) {
  preview.value=null;fileData.value=null;error.value='';const f=e.target.files?.[0];if(!f)return
  if(f.size>20_000_000){error.value='El archivo supera 20 MB.';return}
  try {const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('No se pudo leer el archivo.'));reader.readAsDataURL(f)});fileData.value={file:f.name,base64}}catch(e){error.value=e.message}
}
const uploadBody=()=>({...fileData.value,coverage:coverage.value,scope:scope.value,actor:operator.value})
const previewImport=()=>run(async()=>{preview.value=await api('/recetas/preview',uploadBody())})
const applyImport=()=>run(async()=>{const result=await api('/recetas/importar',{...uploadBody(),token:preview.value.token,sha256:preview.value.sha256});preview.value=null;notice.value=`Importación #${result.id}: ${reportText(result)}`;await refreshData();for(let i=0;i<2;i++)if(sides[i].article)await loadSide(i)})
const captureFichas=()=>run(async()=>{const result=await api('/capturar-fichas',{actor:operator.value});notice.value=`Captura #${result.id}: ${reportText(result)}`;await refreshData();for(let i=0;i<2;i++)if(sides[i].article)await loadSide(i)})
const comparisonBody=()=>({baseFichaId:sides[0].fichaId,devFichaId:sides[1].fichaId,baseRecipeId:sides[0].recipeId,devRecipeId:sides[1].recipeId,settings:{...settings},actor:operator.value,title:title.value,observations:observations.value})
const saveComparison=()=>run(async()=>{const c=await api('/comparaciones',comparisonBody());notice.value=`Revisión #${c.id} guardada con sus versiones originales.`;await refreshData()})
const openSaved=c=>run(async()=>{const v=c.result.versions;sides[0].search='';sides[1].search='';sides[0].article=v[0].articulo;sides[1].article=v[1].articulo;await Promise.all([loadSide(0,{ficha:c.base_ficha_id,recipe:c.base_receta_id}),loadSide(1,{ficha:c.dev_ficha_id,recipe:c.dev_receta_id})]);Object.assign(settings,c.settings);title.value=c.title;observations.value=c.observations;tab.value='compare';notice.value='Se abrieron las versiones originales. La revisión guardada se conserva.'})
function notesText() {
  const c=comparison.value;if(!c)return ''
  return [`${sides[1].article} vs ${sides[0].article}`,`Fichas #${sides[0].fichaId}/#${sides[1].fichaId}; recetas #${sides[0].recipeId}/#${sides[1].recipeId}`,`Criterio: ${settings.mode==='kg'?'igual consumo por kg':'igual consumo por metro'} · factor ${fmt(c.factor,5)}`,`Bases de metros: ${settings.baseMeters} / ${settings.devMeters}`,...c.rows.filter(r=>r.status!=='Dentro de tolerancia'||r.sequenceDifference).map(r=>`${r.processName} · ${r.item} ${r.itemName}: ${r.status}${r.expectedQuantity===null?'':` · esperado ${fmt(r.expectedQuantity,4)} ${r.base.quantityUnit}, cargado ${fmt(r.development?.quantity,4)}`}${r.sequenceDifference?' · revisar secuencia':''}`),observations.value].filter(Boolean).join('\n')
}
const copyNotes=()=>run(async()=>{await navigator.clipboard.writeText(notesText());notice.value='Observaciones copiadas.'})
function exportComparison() {
  const c=comparison.value;if(!c)return
  const rows=[['Base',sides[0].article,'Ficha',sides[0].fichaId,'Receta',sides[0].recipeId],['Desarrollo',sides[1].article,'Ficha',sides[1].fichaId,'Receta',sides[1].recipeId],['Criterio',settings.mode,'Factor',c.factor,'Base metros',settings.baseMeters,'Desarrollo metros',settings.devMeters],[],['Parámetro físico','Base','Desarrollo','Diferencia'],...c.physical.map(r=>[r.field,r.base,r.development,r.delta]),[],['Proceso','Insumo','Producto','Cantidad base','Cantidad desarrollo','Esperado desarrollo','Unidad','Desvío %','Estado'],...c.rows.map(r=>[r.processName,r.item,r.itemName,r.base?.quantity,r.development?.quantity,r.expectedQuantity,(r.base??r.development).quantityUnit,r.deltaPct,r.status]),[],['Observaciones',observations.value]]
  const csv='\uFEFF'+rows.map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n')
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='comparacion-articulos.csv';a.click();URL.revokeObjectURL(url)
}
onMounted(refresh)
</script>

<style scoped>
.articles-page{padding:24px;max-width:1800px;margin:auto;color:#243447;background:#f5f7fa;min-height:100%;font-size:14px}.page-heading,.actions,.toolbar,.history-row{display:flex;align-items:center;justify-content:space-between;gap:12px}.eyebrow{font-size:11px;letter-spacing:.12em;color:#61778c;font-weight:700}h1{font-size:28px;font-weight:700;margin:4px 0}h2{font-size:17px;font-weight:700;margin-bottom:14px}h3{font-weight:700}p{margin:8px 0}.tabs{display:flex;gap:6px;margin:22px 0;border-bottom:1px solid #d6dfe8;padding-bottom:8px}.tabs .active,.primary{background:#233b50;color:#fff;border-color:#233b50}.panel{background:white;border:1px solid #dce3eb;border-radius:12px;padding:20px;margin-bottom:16px}.selection-grid{display:grid;grid-template-columns:1fr 1fr .85fr;gap:16px}.selection-grid .panel{min-width:0}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px}label{display:block;font-size:12px;font-weight:600;margin-bottom:12px}input:not([type=checkbox]),select,textarea{display:block;width:100%;padding:9px 10px;margin-top:5px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;font-size:13px;color:#243447}button{border:1px solid #cbd5e1;border-radius:7px;padding:8px 13px;background:white;font-weight:600;font-size:13px;cursor:pointer}button:disabled{opacity:.45;cursor:not-allowed}button:hover:not(:disabled){filter:brightness(.96)}.article-summary{display:flex;flex-direction:column;gap:5px;padding:12px;background:#f2f6fa;border-radius:7px;margin:14px 0}.article-summary strong{font-size:20px}.hint,small,footer{font-size:12px;color:#64748b}small{display:block;margin-top:4px}.factor{padding:14px;background:#eef4f8;border-radius:7px}.factor strong{display:block;font-size:25px}.factor span{font-size:12px}.alert{padding:12px 16px;background:#edf4fb;border:1px solid #caddeb;border-radius:7px;margin:12px 0}.error{background:#fef2f2;border-color:#f0b6b6;color:#9f2525}.toolbar{margin:8px 0 16px;justify-content:flex-end}.inline{display:flex;align-items:center;gap:8px;margin:0 auto 0 0}.table-scroll{overflow:auto;max-height:620px}table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}thead th{background:#edf2f7;position:sticky;top:0;z-index:1;padding:12px;color:#41576c}tbody th,td{padding:11px 12px;border-bottom:1px solid #e7edf3;vertical-align:top}tbody th{font-weight:500}tr.changed{background:#fffaf0}.recipe-table th:first-child{width:31%}.recipe-table td{width:23%}.recipe-table th span{display:block;font-size:11px;color:#64748b;margin-bottom:5px}.recipe-table strong{display:block}.badge{display:inline-block;padding:4px 7px;border-radius:5px;font-size:11px;margin-top:7px}.ok{color:#245e4c;background:#e7f4ed}.review{color:#835600;background:#fff0c5}.history-row{border-bottom:1px solid #e1e8f0;padding:15px 0;align-items:flex-start}.history-row p{font-size:12px}.history-row a{color:#245b83;white-space:nowrap}.empty{padding:24px;color:#64748b;text-align:center}hr{border:0;border-top:1px solid #dce3eb;margin:24px 0}.import-review{margin-top:20px}details{margin:12px 0}summary{cursor:pointer}li{margin:5px 0}footer{padding:12px 0}@media(max-width:1050px){.selection-grid{grid-template-columns:1fr 1fr}.criteria{grid-column:1/-1}.page-heading{align-items:flex-start}}@media(max-width:650px){.articles-page{padding:12px}.selection-grid,.form-grid{grid-template-columns:1fr}.page-heading,.history-row{flex-direction:column;align-items:stretch}.tabs{overflow:auto}.tabs button{white-space:nowrap}.toolbar{flex-wrap:wrap}.recipe-table{min-width:850px}.panel{padding:14px}h1{font-size:24px}}
</style>
