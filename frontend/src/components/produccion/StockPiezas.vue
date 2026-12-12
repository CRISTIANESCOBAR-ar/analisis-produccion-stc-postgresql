<template>
  <div class="stock-page">
    <header class="stock-header">
      <div><p class="eyebrow">CONTROL DE CALIDAD / STOCK DISPONIBLE</p><h1>Cabina de tonos <span>Stock de piezas</span></h1><p class="intro">Del stock completo a una selección lista para analizar.</p></div>
      <div class="header-actions"><span class="source-date">Stock del {{ sourceDate }}</span><button @click="load" :disabled="loading || saving">{{ loading ? 'Actualizando…' : 'Actualizar stock' }}</button><button class="primary" @click="downloadText" :disabled="!filtered.length || !!filterError">Listado para cabina ↓</button></div>
    </header>
    <p v-if="error" class="alert error" role="alert">{{ error }}</p>
    <p v-if="notice" class="alert success" role="status">{{ notice }}</p>
    <p v-if="loading && !rows.length" class="empty" role="status">Consultando el stock importado…</p>
    <div v-if="pendingImport" class="alert">Todavía no hay stock importado. <router-link to="/import-control">Ir a Importar Datos</router-link></div>

    <section class="filter-panel" aria-label="Filtros de stock">
      <div class="section-heading"><h2>Tu selección de stock</h2><button class="text-button" @click="resetFilters">Restablecer criterio diario</button></div>
      <div class="filter-grid">
        <label>Calidad<select v-model="filters.quality"><option value="">Todas las calidades</option><option v-for="q in qualities" :key="q" :value="q">{{ q === '1' ? 'Primera calidad' : q === '2' ? 'Segunda calidad' : 'Calidad ' + q }}</option></select></label>
        <label>Longitud mínima <span class="unit">m / rollo</span><input v-model.number="filters.minLength" type="number" min="0" step="1"></label>
        <label>Confe hasta <span class="unit">pts/100 m²</span><input v-model.number="filters.confeMax" type="number" min="0" step="1"></label>
        <label>Mayo desde <span class="unit">pts/100 m²</span><input v-model.number="filters.mayoMin" type="number" min="0" step="1"></label>
        <label>Bloqueo<select v-model="filters.blocked"><option value="all">Mostrar todos</option><option value="no">Solo no bloqueados</option><option value="yes">Solo bloqueados</option></select></label>
        <label class="top-label"><span><input v-model="filters.top" type="checkbox"> Analizar Top</span><input v-model.number="filters.topMax" aria-label="Máximo de puntos Top" type="number" min="0" :disabled="!filters.top"></label>
      </div>
      <div class="filter-bottom"><div class="directions"><span>Direccionamiento</span><label><input type="checkbox" :checked="filters.directions === null" @change="filters.directions = $event.target.checked ? null : ['', '70']"> Todos</label><label v-for="d in directionOptions" :key="d.code" :title="d.description"><input type="checkbox" :checked="filters.directions === null || filters.directions.includes(d.code)" @change="toggleDirection(d.code, $event.target.checked)">{{ d.code || 'Sin direccionar' }}<span v-if="d.code === '70'" class="subtle"> · particularidad</span></label></div><label class="search"><span class="sr-only">Buscar artículo, nombre, partida o nuance</span><input v-model="filters.search" type="search" placeholder="Buscar artículo, nombre, partida, nuance…"></label></div>
      <p v-if="filterError" role="alert" class="validation">{{ filterError }}</p>
      <p class="filter-note">Los límites recalculan sugerencias. Las categorías asignadas manualmente se conservan. Top es un subconjunto de Confe.</p>
    </section>

    <section class="metric-grid" aria-label="Resumen de la selección">
      <article><span>Stock en esta consulta</span><strong>{{ fmt(totals.meters) }} <small>m</small></strong><p>{{ fmt(totals.pieces,0) }} rollos · {{ articles.length }} artículos / colores</p></article>
      <article class="green"><span>Potencial sin bloqueo</span><strong>{{ fmt(totals.potential) }} <small>m</small></strong><p>Cumple categoría · requiere evaluación de color</p></article>
      <article class="amber"><span>Bloqueados en la consulta</span><strong>{{ fmt(totals.blocked) }} <small>m</small></strong><p>{{ totals.blockedPieces }} rollos · excluidos de Comercial</p></article>
      <article class="navy"><span>Confirmado para Comercial</span><strong>{{ fmt(totals.confirmed) }} <small>m</small></strong><p>Con categoría y color evaluado · sin bloqueo</p></article>
    </section>

    <div class="workspace">
      <section class="articles-panel panel">
        <div class="panel-title"><div><p class="eyebrow">01 / ARTÍCULO Y COLOR</p><h2>Seleccioná qué analizar</h2></div><span class="count">{{ articles.length }}</span></div>
        <div class="article-table-scroll">
          <table class="article-table" aria-label="Stock por artículo, color y calidad">
            <colgroup><col class="col-article"><col class="col-name"><col class="col-quality"><col class="col-parts"><col class="col-meters"><col class="col-confe"><col class="col-mayo"><col class="col-70"></colgroup>
            <thead><tr><th>Artículo</th><th>Nombre</th><th>Cal</th><th title="Cantidad de partidas distintas del artículo en esta consulta">Part.</th><th class="numeric">Metros</th><th class="numeric">Confeccionista</th><th class="numeric">Mayorista</th><th class="numeric">70</th></tr></thead>
            <tbody>
              <tr v-for="article in articles" :key="article.key" :class="{active:selectedArticle === article.key}" :aria-selected="selectedArticle === article.key" @click="chooseArticle(article.key)">
                <td><button class="article-select" :aria-pressed="selectedArticle === article.key" @click.stop="chooseArticle(article.key)">{{ article.first.article }}</button></td>
                <td class="article-market">{{ article.first.name }}</td><td>{{ article.first.QLD }}</td>
                <td class="numeric">{{ article.partCount }}</td>
                <td class="numeric strong" :title="fmt(article.meters) + ' m'">{{ fmt(article.meters,0) }}</td>
                <td class="numeric" :title="fmt(article.confeUndirected) + ' m'">{{ fmt(article.confeUndirected,0) }}</td>
                <td class="numeric" :title="fmt(article.mayoUndirected) + ' m'">{{ fmt(article.mayoUndirected,0) }}</td>
                <td class="numeric direction70" :title="fmt(article.direction70) + ' m'">{{ fmt(article.direction70,0) }}</td>
              </tr>
            </tbody>
            <tfoot v-if="articles.length"><tr><th colspan="3">TOTAL CONSULTA</th><td class="numeric">{{ articleTableTotals.parts }}</td><td class="numeric">{{ fmt(totals.meters,0) }}</td><td class="numeric">{{ fmt(articleTableTotals.confe,0) }}</td><td class="numeric">{{ fmt(articleTableTotals.mayo,0) }}</td><td class="numeric">{{ fmt(articleTableTotals.direction70,0) }}</td></tr></tfoot>
          </table>
          <p v-if="!articles.length && !loading" class="empty">No hay piezas con estos filtros. Probá ampliar la selección.</p>
        </div>
        <p class="table-note">Part.: partidas distintas por artículo y calidad. Confeccionista y Mayorista: sin direccionamiento. 70: metros direccionados a 70. Los importes incluyen bloqueados; no confirman disponibilidad comercial.</p>
      </section>
      <div class="detail-column">
        <section class="panel">
          <div class="panel-title"><div><p class="eyebrow">02 / ROLADAS Y PARTIDAS</p><h2>{{ currentArticle?.first.name || 'Elegí un artículo' }} <span class="subtle">{{ currentArticle?.first.color }}</span></h2></div><button class="text-button" @click="selectedPart = ''" :disabled="!selectedPart">Ver todas las partidas</button></div>
          <div class="table-scroll part-scroll"><table><thead><tr><th>Rolada / partida</th><th>Rollos</th><th>Metros</th><th>Confe*</th><th>Mayo*</th><th>Pend. color</th><th>Bloq.</th></tr></thead><tbody><tr v-for="part in parts" :key="part.key" :class="{chosen:selectedPart===part.key}"><td><button class="part-button" @click="choosePart(part.key)"><span>{{ part.first.rolada }}</span><strong>{{ part.key }}</strong></button></td><td>{{ part.pieces }}</td><td class="numeric strong">{{ fmt(part.meters) }}</td><td class="numeric">{{ fmt(part.confe) }}</td><td class="numeric">{{ fmt(part.mayo) }}</td><td>{{ part.pending }}</td><td><span v-if="part.blockedPieces" class="blocked-tag">{{ part.blockedPieces }}</span><span v-else>—</span></td></tr></tbody></table></div>
          <p class="table-note">* Categoría manual cuando existe; en los demás rollos, sugerencia por parámetros. Incluye bloqueados.</p>
        </section>

        <section class="panel rolls-panel">
          <div class="panel-title"><div><p class="eyebrow">03 / EVALUACIÓN POR ROLLO</p><h2>{{ selectedPart ? 'Partida ' + selectedPart : 'Rollos del artículo' }}</h2></div><span class="count">{{ detailRows.length }}</span></div>
          <div class="bulk-controls">
            <label>Aplicar a<select v-model="scope"><option value="selected">Rollos marcados ({{ selectedKeys.length }})</option><option value="visible">Todos los visibles ({{ detailRows.length }})</option><option value="part" :disabled="!selectedPart">Partida completa ({{ wholePart.length }})</option></select></label>
            <label>Categoría<select v-model="category"><option value="">Sin cambiar</option><option value="CONFE">Confe</option><option value="MAYO">Mayo</option><option value="TOP">Top</option><option value="DIRE">Dire</option><option value="AUTO">Volver a sugerencia automática</option></select></label>
            <label>Color en cabina<select v-model="color"><option value="">Sin cambiar</option><option value="CONFORME">Conforme al patrón</option><option value="FUERA_PATRON">Fuera de patrón</option><option value="PENDIENTE">Pendiente</option></select></label>
            <button class="primary" @click="confirmSave" :disabled="saving || loading || !targets.length || (!category && !color) || !!filterError">{{ saving ? 'Guardando…' : 'Aplicar' }}</button>
          </div>
          <p class="scope-note">{{ scope === 'part' ? 'Partida completa: incluye piezas ocultas por calidad, longitud, direccionamiento y bloqueo.' : 'La selección utiliza los filtros actuales.' }} Cambiar categoría no libera bloqueos ni marca el color como evaluado.</p>
          <div class="table-scroll rolls-scroll"><table><thead><tr><th><input type="checkbox" aria-label="Seleccionar todos los rollos visibles" :checked="allSelected" @change="selectVisible($event.target.checked)"></th><th>Partida / seq.</th><th>Metros</th><th>Pts/100 m²</th><th>Nuance</th><th>Ancho</th><th>Emp.</th><th>Direc.</th><th>Categoría</th><th>Color</th><th>Bloqueo</th></tr></thead><tbody><tr v-for="row in detailRows" :key="row.key" :class="{blocked:row.blocked}"><td><input type="checkbox" :aria-label="'Seleccionar rollo ' + row.PARTIDA + ' ' + row.SEQ" :checked="selectedKeys.includes(row.key)" @change="selectKey(row.key,$event.target.checked)"></td><td><span class="piece-part">{{ row.PARTIDA }}</span><strong>{{ row.SEQ }}</strong></td><td class="numeric strong">{{ fmt(row.meters) }}</td><td class="numeric">{{ row.points ?? '—' }}</td><td>{{ row.NUANCE || '—' }}</td><td>{{ row.LARGURA || '—' }}</td><td>{{ row.EMEND || '—' }}</td><td :title="row['DESC DIREC']">{{ row.DIREC || '—' }}</td><td><span class="badge" :class="row.decision.category || suggestedCategory(row,filters)">{{ categoryLabel(row.decision.category || suggestedCategory(row,filters)) }}</span><small class="decision-source">{{ row.decision.category ? 'Asignada' : 'Sugerida' }}</small></td><td><span :class="['color-status', row.decision.color]">{{ colorLabel(row.decision.color) }}</span></td><td><span v-if="row.blocked" class="blocked-tag">Bloqueado</span><span v-else class="subtle">Libre de bloqueo</span></td></tr></tbody></table><p v-if="!detailRows.length" class="empty">Seleccioná un artículo con stock para ver sus rollos.</p></div>
        </section>
      </div>
    </div>
    <footer>Base: {{ fmt(rows.length,0) }} piezas importadas · No se modifica el CSV ni el direccionamiento del sistema de origen. Las decisiones se guardan por rollo.</footer>

    <div v-if="confirmation" class="modal-backdrop" @click.self="confirmation=null"><section class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><p class="eyebrow">REVISAR CAMBIO</p><h2 id="confirm-title">{{ scope === 'part' ? 'Clasificar la partida completa' : 'Actualizar rollos' }}</h2><p>Vas a actualizar <strong>{{ confirmation.keys.length }} rollos</strong>, con <strong>{{ fmt(confirmation.meters) }} m</strong>.</p><p v-if="category">Categoría: <strong>{{ category === 'AUTO' ? 'Sugerencia automática' : categoryLabel(category) }}</strong>.</p><p v-if="color">Color: <strong>{{ colorLabel(color) }}</strong>.</p><p v-if="scope==='part'" class="alert">Incluye los rollos de esta partida ocultos por los filtros.</p><p>Los bloqueos se conservan.</p><div class="dialog-actions"><button @click="confirmation=null">Cancelar</button><button class="primary" @click="save">Guardar cambios</button></div></section></div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { stockDefaults, normalizeStock, filterStock, stockTotals, groupStock, stockArticleGroups, suggestedCategory, validateStockFilters, stockWorkText } from '@shared/stockPecas.js'
const rawRows=ref([]),decisions=ref({}),metadata=ref({}),filters=ref(stockDefaults())
const loading=ref(false),saving=ref(false),error=ref(''),notice=ref(''),pendingImport=ref(false)
const selectedArticle=ref(''),selectedPart=ref(''),selectedKeys=ref([]),scope=ref('selected'),category=ref(''),color=ref(''),confirmation=ref(null)
const API='/api/produccion/stock-pecas'
const rows=computed(()=>normalizeStock(rawRows.value,decisions.value))
const filterError=computed(()=>validateStockFilters(filters.value))
const filtered=computed(()=>filterError.value?[]:filterStock(rows.value,filters.value))
const totals=computed(()=>stockTotals(filtered.value,filters.value))
const articles=computed(()=>stockArticleGroups(filtered.value,filters.value))
const articleTableTotals=computed(()=>articles.value.reduce((sum,a)=>({parts:sum.parts+a.partCount,confe:sum.confe+a.confeUndirected,mayo:sum.mayo+a.mayoUndirected,direction70:sum.direction70+a.direction70}),{parts:0,confe:0,mayo:0,direction70:0}))
const currentArticle=computed(()=>articles.value.find(a=>a.key===selectedArticle.value))
const parts=computed(()=>groupStock(currentArticle.value?.rows||[],r=>r.PARTIDA,filters.value).sort((a,b)=>a.key.slice(-6).localeCompare(b.key.slice(-6))))
const detailRows=computed(()=>(currentArticle.value?.rows||[]).filter(r=>!selectedPart.value||r.PARTIDA===selectedPart.value).sort((a,b)=>a.PARTIDA.localeCompare(b.PARTIDA)||a.SEQ.localeCompare(b.SEQ,undefined,{numeric:true})))
const wholePart=computed(()=>selectedPart.value?rows.value.filter(r=>r.article===currentArticle.value?.first.article&&r.PARTIDA===selectedPart.value):[])
const targets=computed(()=>scope.value==='part'?wholePart.value:scope.value==='visible'?detailRows.value:detailRows.value.filter(r=>selectedKeys.value.includes(r.key)))
const allSelected=computed(()=>detailRows.value.length>0&&detailRows.value.every(r=>selectedKeys.value.includes(r.key)))
const qualities=computed(()=>[...new Set(['1','2',...rows.value.map(r=>r.QLD).filter(Boolean)])].sort())
const directionOptions=computed(()=>{const map=new Map([['',''],['70','Particularidad posterior al lavado']]);for(const r of rows.value)if(r.DIREC)map.set(r.DIREC,r['DESC DIREC']);return [...map].sort(([a],[b])=>a.localeCompare(b)).map(([code,description])=>({code,description}))})
const sourceDate=computed(()=>metadata.value.file_mtime?new Date(metadata.value.file_mtime).toLocaleString('es-AR'):'sin fecha')
const fmt=(n,digits=2)=>Number(n||0).toLocaleString('es-AR',{minimumFractionDigits:digits,maximumFractionDigits:digits})
const categoryLabel=c=>({CONFE:'Confe',MAYO:'Mayo',TOP:'Top',DIRE:'Dire'}[c]||'Revisar')
const colorLabel=c=>({CONFORME:'Conforme',FUERA_PATRON:'Fuera de patrón',PENDIENTE:'Pendiente'}[c]||'Pendiente')
watch(articles,a=>{if(!a.some(g=>g.key===selectedArticle.value)){selectedArticle.value=a[0]?.key||'';selectedPart.value=''}})
watch(parts,p=>{if(selectedPart.value&&!p.some(g=>g.key===selectedPart.value))selectedPart.value=''})
watch(detailRows,r=>{const keys=new Set(r.map(v=>v.key));selectedKeys.value=selectedKeys.value.filter(k=>keys.has(k))})
function chooseArticle(key){selectedArticle.value=key;selectedPart.value='';selectedKeys.value=[];scope.value='selected'}
function choosePart(key){selectedPart.value=key;selectedKeys.value=[];scope.value='selected'}
function resetFilters(){filters.value=stockDefaults()}
function toggleDirection(code,checked){const current=filters.value.directions===null?directionOptions.value.map(d=>d.code):filters.value.directions;filters.value.directions=checked?[...new Set([...current,code])]:current.filter(v=>v!==code)}
function selectKey(key,checked){selectedKeys.value=checked?[...new Set([...selectedKeys.value,key])]:selectedKeys.value.filter(k=>k!==key)}
function selectVisible(checked){selectedKeys.value=checked?detailRows.value.map(r=>r.key):[]}
async function load(){
  loading.value=true;error.value=''
  try{const response=await fetch(API);const result=await response.json();if(!response.ok)throw new Error(result.error||'No se pudo cargar el stock.');rawRows.value=result.rows||[];decisions.value=result.decisions||{};metadata.value=result.metadata||{};pendingImport.value=!!result.pendingImport}
  catch(e){error.value='No se pudo consultar el stock. '+e.message}
  finally{loading.value=false}
}
function confirmSave(){const patch={};if(category.value)patch.category=category.value==='AUTO'?null:category.value;if(color.value)patch.color=color.value;confirmation.value={keys:targets.value.map(r=>r.key),meters:targets.value.reduce((s,r)=>s+(r.meters||0),0),patch}}
async function save(){
  const selection=confirmation.value;if(!selection)return
  const patch=selection.patch
  confirmation.value=null;saving.value=true;notice.value='';error.value=''
  try{const response=await fetch(API+'/decisions',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({keys:selection.keys,patch})});const result=await response.json();if(!response.ok)throw new Error(result.error||'No se pudo guardar.');const updated={...decisions.value};for(const key of selection.keys)updated[key]={...updated[key],...patch};decisions.value=updated;notice.value='Se actualizaron '+result.count+' rollos. Los bloqueos se conservaron.';category.value='';color.value='';selectedKeys.value=[]}
  catch(e){error.value=e.message}finally{saving.value=false}
}
function downloadText(){
  const blob=new Blob([stockWorkText(filtered.value,filters.value,sourceDate.value)],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a')
  a.href=url;a.download='stock-cabina-'+new Date().toISOString().slice(0,10)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
onMounted(load)
</script>

<style scoped>
.stock-page{padding:4px;min-height:100%;background:#f8fafc;color:#334155;font-family:inherit}
.stock-header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;margin-bottom:5px}
.eyebrow{font-size:9px;font-weight:600;letter-spacing:1px;color:#64748b;margin:0 0 3px}h1{font-size:20px;font-weight:600;letter-spacing:-.4px;color:#1e293b;margin:0}
h1 span{font-size:12px;font-weight:400;color:#64748b;margin-left:10px;padding-left:10px;border-left:1px solid #cbd5e1}.intro{display:none}
.header-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end}.source-date{font-size:10px;color:#64748b}
button{border:1px solid #cbd5e1;border-radius:5px;background:#fff;color:#334155;font-size:11px;font-weight:500;padding:5px 8px;cursor:pointer}
button:hover{background:#f1f5f9}button:disabled{opacity:.45;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #3b82f6;outline-offset:2px}
.primary{background:#2563eb;color:#fff;border-color:#2563eb}.primary:hover{background:#1d4ed8}.text-button{border:0;padding:2px 0;color:#2563eb;background:transparent;font-size:10px}
.filter-panel,.panel{background:#fff;border:1px solid #e2e8f0;border-radius:7px;overflow:hidden;min-width:0}
.filter-panel{padding:8px 10px;margin-bottom:6px}.section-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:7px}
h2{font-size:13px;font-weight:600;color:#1e293b;margin:0}
.filter-grid{display:grid;grid-template-columns:145px repeat(3,110px) 140px 100px;gap:8px}
label{font-size:10px;font-weight:500;color:#475569}.unit{font-size:9px;font-weight:400;color:#64748b}
label>input:not([type=checkbox]),label>select{display:block;width:100%;margin-top:4px}
input:not([type=checkbox]),select{min-width:0;min-height:28px;border:1px solid #cbd5e1;border-radius:4px;background:white;padding:4px 6px;color:#334155;font-size:11px}
input[type=checkbox]{width:13px;height:13px;accent-color:#2563eb;vertical-align:middle;cursor:pointer}
.top-label>span{display:flex;align-items:center;gap:3px}.top-label{padding-left:6px;border-left:1px solid #e2e8f0}
.filter-bottom{display:flex;align-items:center;gap:10px;border-top:1px solid #f1f5f9;padding-top:7px;margin-top:7px}
.directions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1}.directions>span{font-size:10px;color:#64748b}
.directions label{display:flex;align-items:center;gap:3px;white-space:nowrap}.subtle{font-size:10px;font-weight:400;color:#64748b}
.search{width:225px;flex:none}.search input{margin:0!important}.filter-note,.table-note,.scope-note{font-size:10px;line-height:1.5;color:#64748b}
.filter-note{margin:5px 0 0}.metric-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid #e2e8f0;background:#fff;border-radius:6px;margin-bottom:6px}
.metric-grid article{padding:6px 10px;border-right:1px solid #e2e8f0;min-width:0}.metric-grid article:last-child{border:0}
.metric-grid article>span{font-size:10px;font-weight:500;color:#475569}.metric-grid strong{display:block;font-size:18px;font-weight:600;line-height:1.3;letter-spacing:-.3px;margin:2px 0}
.metric-grid small{font-size:11px;font-weight:400;color:#64748b}.metric-grid p{font-size:9px;color:#64748b;margin:0}.green strong{color:#047857}.amber strong{color:#a16207}
.workspace{display:grid;grid-template-columns:minmax(0,708px) minmax(0,1fr);gap:6px;align-items:start}
.panel-title{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid #e2e8f0}
.count{font-size:10px;padding:2px 6px;background:#f1f5f9;color:#64748b;border-radius:4px}
.table-scroll,.article-table-scroll{overflow:auto;scrollbar-width:thin;scrollbar-color:#cbd5e1 #f8fafc}
.article-table-scroll{max-height:calc(100vh - 300px);min-height:150px}
table{border-collapse:collapse;width:max-content;min-width:100%;font-size:12px;white-space:nowrap;color:#334155}
thead{position:sticky;top:0;z-index:2;background:linear-gradient(to right,#f8fafc,#f1f5f9)}
th{font-size:12px;font-weight:600;letter-spacing:0;text-align:center;color:#334155;border-bottom:1px solid #e2e8f0;padding:5px 8px}
td{font-size:12px;font-weight:400;padding:5px 8px;border-top:1px solid #f1f5f9;line-height:18px;color:#334155}
tbody tr{transition:background .15s}tbody tr:hover{background:#eff6ff80}.numeric{text-align:right;font-variant-numeric:tabular-nums}.strong{font-weight:600}
.article-table{table-layout:fixed;width:692px;min-width:692px;max-width:692px}
.col-article{width:126px}.col-name{width:104px}.col-quality{width:28px}.col-parts{width:36px}.col-meters{width:65px}.col-confe{width:97px}.col-mayo{width:76px}.col-70{width:60px}
.article-table th,.article-table td{padding:5px 6px;overflow:hidden;text-overflow:ellipsis}
.article-table tbody tr{cursor:pointer}.article-table tbody tr.active{background:#dbeafe80;box-shadow:inset 3px 0 #3b82f6}
.article-select{border:0;padding:0;border-radius:0;background:none;font-family:inherit;font-size:12px;font-weight:400;color:#334155;white-space:nowrap;max-width:100%;text-align:left}
.article-market{font-weight:500}.article-table td:nth-child(3){text-align:center}.direction70{color:#92400e}
.article-table tfoot{position:sticky;bottom:0;background:#f1f5f9}.article-table tfoot th,.article-table tfoot td{font-weight:600;border-top:1px solid #cbd5e1;font-size:11px}
.articles-panel .table-note{margin:0;padding:6px 8px;border-top:1px solid #e2e8f0}
.detail-column{display:grid;gap:6px;min-width:0}.part-scroll{max-height:190px}.part-button{border:0;background:none;padding:0;text-align:left}
.part-button span{display:inline;font-size:10px;color:#64748b;margin-right:5px}.part-button strong{font-size:12px;font-weight:500;color:#334155}
.chosen{background:#dbeafe80}.table-note{margin:0;padding:5px 8px}.bulk-controls{display:flex;align-items:flex-end;flex-wrap:wrap;gap:6px;padding:7px 8px 0}
.bulk-controls label{flex:1;min-width:110px}.bulk-controls label:first-child{flex:1.3}.bulk-controls button{height:28px}
.scope-note{margin:5px 8px 7px}.rolls-scroll{max-height:310px}.piece-part{display:block;font-size:9px;color:#64748b;line-height:12px}
.blocked{background:#fffbeb}.blocked-tag{display:inline-block;background:#fef3c7;color:#92400e;border-radius:3px;padding:2px 4px;font-size:10px}
.badge{display:inline-block;border-radius:3px;padding:2px 5px;background:#f1f5f9;color:#475569;font-size:11px}
.badge.CONFE{background:#dcfce7;color:#166534}.badge.MAYO{background:#dbeafe;color:#1e40af}.badge.TOP{background:#ede9fe;color:#6d28d9}
.decision-source{display:block;font-size:9px;color:#64748b;line-height:12px}.color-status{font-size:11px;color:#64748b}.color-status.CONFORME{color:#047857}.color-status.FUERA_PATRON{color:#a16207}
footer{font-size:9px;color:#64748b;padding:7px 4px}.empty{padding:20px 10px;text-align:center;font-size:12px;color:#64748b}
.alert{font-size:12px;border-radius:5px;padding:8px 10px;background:#fffbeb;color:#92400e;margin-bottom:6px}.alert.error,.validation{background:#fef2f2;color:#b91c1c}.alert.success{background:#f0fdf4;color:#166534}.validation{font-size:12px;padding:6px;margin:5px 0 0}
.modal-backdrop{position:fixed;inset:0;z-index:100;background:#0f172a80;display:flex;align-items:center;justify-content:center;padding:15px}
.confirm-dialog{width:100%;max-width:440px;border-radius:10px;background:white;padding:22px;box-shadow:0 20px 70px #0f172a40}
.confirm-dialog h2{font-size:20px;margin-bottom:16px}.confirm-dialog p{font-size:13px;line-height:1.7}.dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}
@media(max-width:1240px){.workspace{grid-template-columns:minmax(0,1fr)}.articles-panel{width:max-content;max-width:100%}.article-table-scroll{max-height:260px;min-height:0}.filter-grid{grid-template-columns:repeat(6,minmax(0,1fr))}.detail-column{grid-template-columns:minmax(0,1fr)}.metric-grid p{display:none}.metric-grid article{padding:5px 8px}.filter-note{display:none}.header-actions .source-date{flex-basis:100%;text-align:right}.stock-header{padding:4px 6px}h1{font-size:18px}}
@media(max-width:850px){.stock-page{padding:3px}.filter-panel{padding:6px 7px}.filter-grid{gap:6px}.unit{font-size:8px}.top-label{padding-left:3px}.filter-bottom{gap:6px}.directions{gap:5px}.directions .subtle{display:none}.directions>span{display:none}.search{width:180px}.metric-grid article>span{font-size:9px}.metric-grid strong{font-size:16px}.article-table-scroll{max-height:220px}.panel-title{padding:6px 8px}h1 span{display:block;border:0;padding:0;margin:2px 0 0;font-size:10px}.stock-header .eyebrow{display:none}}
@media(max-width:740px){.filter-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.filter-bottom{flex-wrap:wrap}.search{width:100%}.article-table{width:644px;min-width:644px;max-width:644px}.col-article{width:116px}.col-name{width:94px}.col-quality{width:25px}.col-parts{width:31px}.col-meters{width:61px}.col-confe{width:89px}.col-mayo{width:71px}.col-70{width:57px}.article-table th,.article-table td,.article-select{font-size:11px;padding-left:4px;padding-right:4px}}
@media(max-width:540px){.stock-header{flex-direction:column;align-items:stretch}.header-actions{justify-content:flex-start}.header-actions .source-date{text-align:left}.metric-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.metric-grid article{border-bottom:1px solid #e2e8f0}}
</style>
