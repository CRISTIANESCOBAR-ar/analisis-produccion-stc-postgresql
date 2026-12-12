<template>
  <dialog ref="dialogo" aria-labelledby="detalle-rolada-titulo" class="m-auto w-[min(900px,calc(100vw-2rem))] max-h-[85vh] rounded-xl border border-slate-200 bg-white p-0 text-slate-700 shadow-2xl backdrop:bg-slate-900/40" @click="cerrarFondo">
    <template v-if="rolada">
      <header class="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <h2 id="detalle-rolada-titulo" class="text-sm font-semibold">Rolada {{ rolada.rolada }} · Detalle de trazabilidad</h2>
          <p class="mt-1 text-xs text-slate-500">Open End {{ rolada.maq_oe || 'sin informar' }} · Base {{ rolada.base || 'sin informar' }}</p>
        </div>
        <button type="button" autofocus class="rounded px-2 py-1 text-sm hover:bg-slate-200 focus-visible:outline-blue-500" aria-label="Cerrar detalle de rolada" @click="dialogo.close()">Cerrar ×</button>
      </header>
      <div class="max-h-[calc(85vh-85px)] overflow-auto p-4">
        <dl class="mb-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div><dt class="text-slate-500">Puntos de revisión</dt><dd class="mt-1 font-semibold">{{ numero(rolada.puntos_revision, 0) }}</dd></div>
          <div><dt class="text-slate-500">Lotes OE</dt><dd class="mt-1 font-semibold">{{ rolada.lotes_oe || 'Sin informar' }}</dd></div>
          <div><dt class="text-slate-500">Fecha índigo</dt><dd class="mt-1 font-semibold">{{ fecha(rolada.fecha_indigo) }}</dd></div>
          <div><dt class="text-slate-500">Fibra · UI / MIC / SF</dt><dd class="mt-1 font-semibold">{{ numero(rolada.hvi_ui) }} / {{ numero(rolada.hvi_mic) }} / {{ numero(rolada.hvi_sf) }}</dd></div>
        </dl>
        <h3 class="mb-2 text-xs font-semibold">Cortes OE · Desglose por máquina, lote y turno</h3>
        <div v-if="detalles.length" class="overflow-x-auto rounded border border-slate-200">
          <table class="w-full whitespace-nowrap text-right text-xs tabular-nums">
            <thead class="bg-slate-50 text-slate-500"><tr>
              <th class="px-2 py-2 text-left">Máq. OE</th><th class="px-2 py-2 text-left">Lote</th><th class="px-2 py-2 text-left">Fecha (turno)</th>
              <th class="px-2 py-2" v-tippy="'Paradas de energía coincidentes por fecha y turno. No confirma la causa de los cortes.'">Energía*</th><th class="px-2 py-2">Cortes</th><th class="px-2 py-2">Kg producidos</th><th class="px-2 py-2">Cortes/kg</th>
            </tr></thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="(d, i) in detalles" :key="i">
                <td class="px-2 py-1.5 text-left font-semibold">{{ d.maquina }}</td><td class="px-2 py-1.5 text-left">{{ d.lote || '—' }}</td>
                <td class="px-2 py-1.5 text-left">{{ fecha(d.fecha) }} ({{ d.turno || '—' }})</td>
                <td class="px-2 py-1.5"><span v-tippy="'Dato de paradas coincidentes por fecha y turno; no confirma la causa de los cortes.'">{{ numero(d.energia) }}</span></td><td class="px-2 py-1.5">{{ numero(d.cortes, 0) }}</td><td class="px-2 py-1.5">{{ numero(d.prod) }}</td>
                <td class="px-2 py-1.5"><span class="rounded px-1.5 py-0.5 font-semibold" :class="color(d.tasa)">{{ numero(d.tasa, 4) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="rounded bg-slate-50 p-3 text-xs text-slate-500">No hay desglose OE disponible para esta rolada.</p>
        <p class="mt-3 text-[11px] leading-relaxed text-slate-500">Este desglose corresponde a los registros vinculados a la rolada; su período puede diferir de la evolución semanal. *Energía: dato de paradas coincidentes por fecha y turno; no confirma la causa de los cortes.</p>
      </div>
    </template>
  </dialog>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue';
const dialogo = ref(null);
const rolada = ref(null);
const detalles = computed(() => Object.entries(rolada.value || {})
  .filter(([key, value]) => key.startsWith('detalle_maq_') && Array.isArray(value))
  .flatMap(([key, registros]) => registros.map(d => ({ ...d, maquina: key.slice('detalle_maq_'.length) })))
  .sort((a, b) => Number(a.maquina) - Number(b.maquina)));
const numero = (n, decimales = 2) => n == null || n === '' ? '—' : Number(n).toLocaleString('es-AR', { maximumFractionDigits: decimales });
const fecha = valor => {
  if (!valor) return '—';
  const texto = String(valor);
  return /^\d{4}-\d{2}-\d{2}/.test(texto) ? texto.slice(0, 10).split('-').reverse().join('/') : texto;
};
const color = n => {
  if (n == null) return 'bg-slate-50 text-slate-400';
  const valor = Math.round(Number(n) * 100) / 100;
  return valor >= 0.5 ? 'bg-red-100 text-red-700' : valor >= 0.39 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700';
};
const abrir = async fila => {
  rolada.value = fila;
  await nextTick();
  if (!dialogo.value.open) dialogo.value.showModal();
};
const cerrarFondo = evento => {
  if (evento.target !== dialogo.value) return;
  const rect = dialogo.value.getBoundingClientRect();
  if (evento.clientX < rect.left || evento.clientX > rect.right || evento.clientY < rect.top || evento.clientY > rect.bottom) dialogo.value.close();
};
defineExpose({ abrir });
</script>
