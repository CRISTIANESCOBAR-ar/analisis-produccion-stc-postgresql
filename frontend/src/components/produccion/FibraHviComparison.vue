<template>
  <section class="comparison" aria-label="Comparación histórica y proyección HVI">
    <header><h3>{{ metric }} <small>{{ unit }}</small></h3><span>Histórico · vigente · remanente</span></header>
    <svg viewBox="0 0 420 230" role="img" :aria-label="description">
      <g v-for="tick in ticks" :key="tick"><line x1="43" x2="405" :y1="y(tick)" :y2="y(tick)" stroke="#e9eee9"/><text x="37" :y="y(tick)+3" text-anchor="end">{{ fmt(tick) }}</text></g>
      <line v-for="limit in targets" :key="limit" x1="43" x2="405" :y1="y(limit)" :y2="y(limit)" stroke="#a6b7a0" stroke-dasharray="3 4"/>
      <line v-if="currentIndex>=0" :x1="x(currentIndex)" :x2="x(currentIndex)" y1="14" y2="181" stroke="#d6e0d6"/>
      <template v-for="(point,i) in points" :key="`${point.kind}-${point.label}`">
        <line v-if="i>0 && value(points[i-1])!=null && value(point)!=null" :x1="x(i-1)" :y1="y(value(points[i-1]))" :x2="x(i)" :y2="y(value(point))" :stroke="color(point)" :stroke-dasharray="['projection','remaining'].includes(point.kind)?'5 4':undefined" stroke-width="2"/>
        <circle v-if="value(point)!=null" :cx="x(i)" :cy="y(value(point))" :r="['current','remaining'].includes(point.kind)?5:3.5" :fill="point.kind==='remaining'?'#fff':color(point)" :stroke="color(point)" stroke-width="2" tabindex="0" role="button" :aria-label="pointLabel(point)" v-tippy="{content:pointLabel(point),maxWidth:340}" />
        <text :x="x(i)" :y="196+(i%2)*12" text-anchor="middle">{{ ['projection','remaining'].includes(point.kind)?point.label:`M ${point.label}` }}</text>
      </template>
    </svg>
    <div class="legend"><span><i class="history"/>Histórico</span><span><i class="current"/>Vigente</span><span v-if="comparison?.remaining"><i class="stock"/>Stock remanente</span><span><i class="projection"/>Mezclas futuras</span><span v-if="points.some(p=>p.valid===false)"><i class="review"/>Revisar promedio</span></div>
    <p v-if="comparison?.remaining" class="foot">Stock remanente: {{ comparison.remaining.kg == null ? '—' : Math.round(comparison.remaining.kg).toLocaleString('es-AR') }} kg. Su perfil global no representa una receta aprobada.</p>
    <p v-if="comparison?.projection?.policy" class="foot">{{ comparison.projection.policy.name }} · {{ comparison.projection.policy.blendSize }} fardos · lotes sin agrupar.</p>
    <p class="foot">Últimas 6 mezclas y primeros 6 bloques proyectados. Líneas horizontales: objetivos de promedio. <button aria-label="Supuestos de la proyección con stock libre" v-tippy="{content:comparison?.projection?.notice||'Sin proyección disponible',maxWidth:420,trigger:'mouseenter focus click'}">ⓘ</button></p>
    <p v-if="reviewParameters.length" class="foot">Candidatos sin aprobar: revisar {{ reviewParameters.join(', ') }}.</p>
    <p v-if="!comparison?.projection?.points?.length" class="empty">{{ comparison?.projection?.diagnostics?.message || comparison?.projection?.notice || 'Sin datos de comparación disponibles.' }}</p>
    <p v-if="!comparison?.projection?.points?.length && comparison?.projection?.diagnostics?.details?.length" class="empty">{{ comparison.projection.diagnostics.details.at(-1).replace(/[+-]?\d+\.\d{3,}/g, number => fmt(Number(number))) }}</p>
  </section>
</template>
<script setup>
import {computed} from 'vue'
const props=defineProps({metric:{type:String,required:true},unit:String,comparison:Object,rule:Object})
const points=computed(()=>[...(props.comparison?.historical||[]),...(props.comparison?.current?[props.comparison.current]:[]),...(props.comparison?.remaining?[props.comparison.remaining]:[]),...(props.comparison?.projection?.points||[])])
const value=p=>p?.hvi?.[props.metric]?.value??null
const targets=computed(()=>[props.rule?.valor_ideal_min,props.rule?.promedio_objetivo_max].filter(v=>v!=null&&Number(v)>0).map(Number))
const range=computed(()=>{const values=[...points.value.map(value),...targets.value].filter(v=>v!=null&&Number.isFinite(v));const low=values.length?Math.min(...values):0,high=values.length?Math.max(...values):1,pad=Math.max((high-low)*.18,.1);return {low:low-pad,high:high+pad}})
const ticks=computed(()=>[range.value.low,(range.value.low+range.value.high)/2,range.value.high])
const x=i=>points.value.length<2?224:45+i/(points.value.length-1)*355
const y=v=>177-(v-range.value.low)/(range.value.high-range.value.low)*157
const fmt=v=>Number(v).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2})
const color=p=>p.kind==='remaining'?'#ad8f62':p.valid===false?'#bd8a34':p.kind==='history'?'#93a6b3':p.kind==='current'?'#28664f':'#6578b1'
const currentIndex=computed(()=>points.value.findIndex(p=>p.kind==='current'))
const reviewParameters=computed(()=>[...new Set((props.comparison?.projection?.points||[]).flatMap(p=>(p.issues||[]).map(i=>i.split(':')[0])))])
function pointLabel(p){const h=p.hvi?.[props.metric];return `${p.kind==='remaining'?'Stock remanente, perfil global':p.kind==='history'?'Histórico':p.kind==='current'?'Vigente':'Proyección'} ${p.label}: ${h?.value==null?'sin dato':fmt(h.value)} ${props.unit||''}. Cobertura ${Math.round((h?.coverage||0)*100)}%. ${p.kg!=null?`${Math.round(p.kg).toLocaleString('es-AR')} kg.`:''} ${p.loads?`${p.loads} cargas en el bloque.`:''} ${(p.issues||[]).join('; ')}`}
const description=computed(()=>`${props.metric}, comparación ponderada por peso. ${points.value.map(pointLabel).join(' ')}`)
</script>
<style scoped>
.comparison{min-width:0;border-left:1px solid #e4ebe5;padding-left:16px}header{display:flex;justify-content:space-between;align-items:baseline;gap:8px}h3{font-size:15px;font-weight:600;margin:0}h3 small,header>span{font-size:10px;color:#7d8c81;font-weight:400}svg{display:block;width:100%;height:220px;overflow:visible}svg text{font-size:9px;fill:#77877a}circle:focus{outline:2px solid #527961;outline-offset:3px}.legend{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:9px;color:#748477}.legend i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px}.history{background:#93a6b3}.current{background:#28664f}.projection{background:#6578b1}.review{background:#bd8a34}.foot,.empty{font-size:10px;color:#7d897d;line-height:1.5;margin:7px 0}.foot button{background:transparent;border:0;color:#6e8176;padding:0;cursor:help}@media(max-width:1350px){.comparison{border-left:0;padding-left:0;grid-column:1/-1;max-width:720px}}
.stock{background:#ad8f62}
</style>

