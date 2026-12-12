<template>
  <div ref="capture" class="blendomat-capture">
    <h2>Fibra ingresada al Blendomat</h2>
    <table aria-label="Fibra ingresada al Blendomat">
      <colgroup><col class="col-entry" /><col class="col-lot" /><col class="col-mix" /><col class="col-seq" /><col class="col-side" /><col v-for="metric in blendomatMetrics" :key="metric" class="col-hvi" /></colgroup>
      <thead><tr><th>Entrada</th><th>Lote</th><th>Mezcla</th><th>Sec.</th><th>Lado</th><th v-for="metric in blendomatMetrics" :key="metric">{{ metric }}</th></tr></thead>
      <tbody><tr v-for="(row,index) in orderedRows" :key="index">
        <td>{{ blendomatEntry(row) }}</td><td>{{ row.blendomat?.lot || '—' }}</td><td>{{ row.blendomat?.mixture || '—' }}</td><td>{{ row.blendomat?.sequence || '—' }}</td><td>{{ row.blendomat?.side || '—' }}</td>
        <td v-for="metric in blendomatMetrics" :key="metric" :class="'hvi-'+blendomatCellState(row,metric,standards)">{{ blendomatNumber(row,metric) }}</td>
      </tr><tr v-if="!orderedRows.length"><td colspan="11">Sin entradas registradas para esta consulta.</td></tr></tbody>
    </table>
  </div>
</template>
<script setup>
import { computed,ref } from 'vue'
import { domToBlob } from 'modern-screenshot'
import { blendomatMetrics,blendomatCellState,blendomatNumber,blendomatEntry } from '../../utils/blendomatTable.js'
const props=defineProps({rows:{type:Array,default:()=>[]},standards:{type:Object,default:()=>({})}})
const capture=ref(null)
const orderedRows=computed(()=>[...props.rows].sort((a,b)=>(a.blendomat?.side||'').localeCompare(b.blendomat?.side||'')))
defineExpose({ imageBlob:async()=>{await document.fonts.ready;return domToBlob(capture.value,{scale:2,backgroundColor:'#ffffff',type:'image/png'})} })
</script>
<style scoped>
.blendomat-capture{padding:16px;background:#fff;color:#193541;width:max-content;font-family:system-ui,sans-serif}h2{font-size:16px;font-weight:650;margin:0 0 12px}table{border-collapse:collapse;table-layout:fixed;width:794px;font-size:13px;font-variant-numeric:tabular-nums;border:1px solid #7497aa}.col-entry{width:146px}.col-lot{width:58px}.col-mix{width:68px}.col-seq{width:50px}.col-side{width:52px}.col-hvi{width:70px}th,td{border:1px solid #9cb5c2;padding:10px 12px;text-align:center;white-space:nowrap}th{background:#dce9f1;color:#234a60;font-weight:650;border-bottom:2px solid #7497aa}th:first-child,td:first-child{text-align:left}tbody tr:nth-child(even){background:#f2f7fa}.hvi-outside{background:#fee2e2!important;color:#a51b22;font-weight:750}.hvi-warning{background:#fff1c2!important;color:#8b5700;font-weight:750}
</style>
