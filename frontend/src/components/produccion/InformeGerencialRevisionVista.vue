<template>
  <main class="vista">
    <div class="panel">
    <header class="filtros">
      <h1 class="titulo-informe"><ChartBarSquareIcon class="titulo-icono" aria-hidden="true" />Informe gerencial de revisión · Calidad y prioridades</h1>
      <CustomDatepicker v-model="fecha" label="Fecha:" />
      <label class="trama">Trama:
        <select v-model="tramas" aria-label="Trama" v-tippy="{ content: 'Filtra artículos, puntos y prioridades; Metros por Sector muestra todas las tramas.', placement: 'bottom' }">
          <option>Todas</option><option>ALG 100%</option><option>P + E</option><option>POL 100%</option>
        </select>
      </label>
      <button type="button" class="descargar" aria-label="Descargar informe gerencial en PDF" v-tippy="{ content: 'Descargar informe gerencial en PDF', placement: 'bottom' }" :disabled="!informe?.data || informe?.exportando" @click="informe?.descargar()"><ArrowDownTrayIcon class="descargar-icono" aria-hidden="true" />{{ informe?.exportando ? 'Generando…' : 'Descargar PDF' }}</button>
    </header>
    <InformeGerencialRevision ref="informe" :fecha="fecha" :tramas="tramas" />
    </div>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import { ArrowDownTrayIcon, ChartBarSquareIcon } from '@heroicons/vue/24/outline'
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
.vista{--ui-font:'Segoe UI',sans-serif;max-width:1600px;margin:0 auto;padding:6px;background:#f8fafc;font-family:var(--ui-font)}.vista :deep(button),.vista :deep(input),.vista :deep(select){font-family:inherit}.filtros{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:10px;padding:10px 12px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;box-shadow:0 1px 2px rgb(15 23 42 / 5%)}.trama{display:flex;align-items:center;gap:8px;color:#475569;font-size:13px;font-weight:500}select{min-height:36px;background:#fff;border:1px solid #d8dee6;border-radius:4px;padding:6px 9px;color:#334155}select:focus-visible,.descargar:focus-visible{outline:2px solid #1d70b8;outline-offset:2px}.descargar{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;margin-left:auto;border:1px solid #d8dee6;background:#fff;border-radius:3px;padding:0 12px;font-size:13px;font-weight:600;color:#334155;cursor:pointer}.descargar:hover:not(:disabled){background:#f1f5f9;border-color:#94a3b8;box-shadow:0 2px 6px rgb(15 23 42 / 12%)}.descargar:disabled{opacity:.5;cursor:not-allowed}.descargar-icono{width:17px;height:17px;flex-shrink:0}
.panel{padding:0 16px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;box-shadow:0 1px 2px rgb(15 23 42 / 5%)}.filtros{margin:0;padding:10px 0;border:0;border-bottom:1px solid #e2e8f0;border-radius:0;box-shadow:none}.panel :deep(.informe){margin:0;padding:14px 0;border:0;border-radius:0;box-shadow:none}
.vista{box-sizing:border-box;min-height:100%;display:flex;flex-direction:column}.panel{flex:1}
.titulo-informe{display:flex;align-items:center;gap:10px;margin:0;color:#475569;font-family:var(--ui-font);font-size:22px;font-weight:750;line-height:1.25}.titulo-icono{width:27px;height:27px;flex-shrink:0;color:#1d70b8}
</style>
