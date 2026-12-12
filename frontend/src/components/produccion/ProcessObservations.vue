<template>
  <section class="process-observations" :aria-label="title || 'Observaciones del proceso'">
    <header v-if="title"><h2>{{ title }}</h2><span v-if="day">{{ day.split('-').reverse().join('/') }}</span></header>
    <div class="observation-columns">
      <section v-for="(column,index) in columns" :key="index" class="observation-column">
        <h3>{{ column[0]?.map(run=>run.text).join('') }}</h3>
        <p v-for="(paragraph,p) in column.slice(1)" :key="p"><component :is="run.bold?'strong':'span'" v-for="(run,r) in paragraph" :key="r" :class="['tone-'+run.tone,{'keep-together':run.nowrap}]">{{ run.text }}</component></p>
      </section>
    </div>
  </section>
</template>
<script setup>
defineProps({columns:{type:Array,default:()=>[]},title:String,day:String})
</script>
<style scoped>
.process-observations{min-width:0;background:#fff;border:1px solid #dce4e7;border-radius:9px;padding:12px 14px;margin:0 0 12px;color:#334155;font-variant-numeric:tabular-nums}.process-observations>header{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}.process-observations h2{font-size:14px;font-weight:700;margin:0}.process-observations header>span{font-size:11px;color:#64748b}.observation-columns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.observation-column{min-width:0}.observation-column+.observation-column{border-left:1px solid #e2e8f0;padding-left:18px}.observation-column h3{font-size:13px;font-weight:700;margin:0 0 7px}.observation-column p{font-size:13px;line-height:1.6;margin:0 0 7px;overflow-wrap:anywhere}.observation-column p:last-child{margin-bottom:0}.observation-column strong{font-weight:700}.tone-critical{color:#dc2626}.tone-warning{color:#b45309}.tone-good{color:#047857}.tone-neutral{color:#334155}.keep-together{white-space:nowrap}@media(max-width:900px){.observation-columns{grid-template-columns:minmax(0,1fr);gap:12px}.observation-column+.observation-column{border-left:0;border-top:1px solid #e2e8f0;padding-left:0;padding-top:12px}}
</style>
