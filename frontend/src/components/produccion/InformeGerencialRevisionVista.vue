<template>
  <main class="vista">
    <header class="filtros">
      <CustomDatepicker v-model="fecha" label="Fecha:" />
      <label class="trama">Trama:
        <select v-model="tramas" aria-label="Trama">
          <option>Todas</option><option>ALG 100%</option><option>P + E</option><option>POL 100%</option>
        </select>
      </label>
      <button type="button" class="descargar" :disabled="!informe?.data || informe?.exportando" @click="informe?.descargar()">{{ informe?.exportando ? 'Generando…' : 'Descargar informe gerencial PDF' }}</button>
    </header>
    <InformeGerencialRevision ref="informe" :fecha="fecha" :tramas="tramas" />
  </main>
</template>

<script setup>
import { ref } from 'vue'
import CustomDatepicker from '../CustomDatepicker.vue'
import InformeGerencialRevision from './InformeGerencialRevision.vue'

const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const anterior = new Date(`${hoy}T12:00:00Z`)
anterior.setUTCDate(anterior.getUTCDate() - 1)
const fecha = ref(anterior.toISOString().slice(0, 10))
const tramas = ref('Todas')
const informe = ref(null)
</script>

<style scoped>
.vista{--ui-font:'Segoe UI',sans-serif;max-width:1600px;margin:0 auto;padding:16px;font-family:var(--ui-font)}.vista :deep(button),.vista :deep(input),.vista :deep(select){font-family:inherit}.filtros{display:flex;gap:20px;align-items:center;flex-wrap:wrap;margin-bottom:14px}.trama{display:flex;align-items:center;gap:8px;color:#475569;font-size:14px;font-weight:500}select{background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:6px 9px;color:#334155}.descargar{margin-left:auto;border:1px solid #64748b;background:#fff;border-radius:6px;padding:7px 11px;font-weight:600;color:#1e3a5f}.descargar:disabled{opacity:.5;cursor:not-allowed}
</style>
