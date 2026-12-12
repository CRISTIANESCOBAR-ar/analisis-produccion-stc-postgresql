<template>
  <div class="matrix-page">
    <form @submit.prevent="load"><label>Fecha productiva<input v-model="day" type="date" :disabled="loading" required /></label><button :disabled="loading">{{ loading?'Consultando…':'Actualizar' }}</button><RouterLink to="/parte-planta">Volver al parte de planta</RouterLink></form>
    <p v-if="error" role="alert">{{ error }}</p><p v-if="loading" role="status">Consultando producción y ensayos de Cardas…</p>
    <CardasParteMatrix standalone v-if="data" :data="data" :reviewed="reviewed" @review="reviewed=$event" @changed="reviewed=false" />
  </div>
</template>
<script setup>
import {ref,onMounted,watch} from 'vue'
import {RouterLink,useRoute} from 'vue-router'
import CardasParteMatrix from './CardasParteMatrix.vue'
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const previous=new Date(`${today}T12:00:00Z`);previous.setUTCDate(previous.getUTCDate()-1)
const route=useRoute()
const queryDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:null
const day=ref(queryDay(route.query.date)||previous.toISOString().slice(0,10)),data=ref(null),reviewed=ref(false),loading=ref(false),error=ref('')
watch(day,()=>{data.value=null;reviewed.value=false})
async function load(){if(loading.value)return;loading.value=true;error.value='';data.value=null;reviewed.value=false;try{const response=await fetch(`/api/produccion/parte-planta/cardas?date=${encodeURIComponent(day.value)}`,{cache:'no-store',signal:AbortSignal.timeout(60000)});const result=await response.json();if(!response.ok)throw new Error(result.error||'No se pudo consultar Cardas.');data.value=result}catch(e){error.value=e.message}finally{loading.value=false}}
watch(()=>route.query.date,value=>{const date=queryDay(value);if(date&&date!==day.value){day.value=date;load()}})
onMounted(()=>{const main=document.querySelector('main.main-scroll');if(main)main.scrollTop=0;load()})
</script>
<style scoped>
.matrix-page{padding:8px 12px;min-height:100%;background:#f8fafc}.matrix-page>form{display:flex;gap:10px;align-items:center;margin:0 0 7px;font-size:11px}.matrix-page label{display:flex;align-items:center;gap:7px}.matrix-page input,.matrix-page button{border:1px solid #cbd5e1;border-radius:6px;padding:5px 8px;background:white;font:inherit}.matrix-page a{margin-left:auto;color:#426c78}.matrix-page>p{font-size:12px;padding:12px}.matrix-page :deep(.cardas-panel){margin-bottom:0}
</style>
