<template>
  <div ref="reportRef" class="calibracion-report p-3 md:p-4 bg-slate-50 min-h-full text-slate-800 flex flex-col gap-3 isolate">
    <div class="report-toolbar sticky top-0 z-40 bg-slate-50 pt-3 -mt-3 md:pt-4 md:-mt-4 pb-3 -mb-3 shrink-0">
    <header class="bg-white border border-slate-200 rounded-lg shadow-sm">
      <div class="flex items-center gap-1.5 md:gap-2 h-12 px-2 md:px-3 min-w-0">
        <div class="hidden sm:flex items-center gap-2 min-w-0 shrink-0" v-tippy="'Ranking de Revisores'">
          <ClipboardDocumentListIcon class="w-5 h-5 text-slate-400 shrink-0" />
          <h1 class="hidden lg:block text-sm font-semibold text-slate-800 whitespace-nowrap">Ranking de Revisores</h1>
        </div>
        <div class="w-px h-5 bg-slate-200 shrink-0 hidden sm:block"></div>
        <CustomDatepicker v-model="fecha" compact :showButtons="false" class="shrink-0 [&_input]:h-8" />

        <div class="relative min-w-0" v-click-outside="() => showRevisores = false" @keydown.esc="showRevisores = false">
          <button
            type="button"
            @click="showRevisores = !showRevisores"
            aria-label="Seleccionar revisores"
            :aria-expanded="showRevisores"
            aria-controls="selector-revisores"
            v-tippy="'Seleccionar revisores'"
            :class="['h-8 max-w-full rounded-md border bg-white text-slate-700 text-[13px] font-medium pl-2 pr-1.5 flex items-center gap-1.5 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500', showRevisores ? 'border-slate-400 bg-slate-50' : 'border-slate-300 hover:bg-slate-50']"
          >
            <UsersIcon class="w-4 h-4 text-slate-400 shrink-0" />
            <span class="truncate"><span class="hidden sm:inline">Revisores </span>({{ selectedRevisores.length }})</span>
            <ChevronDownIcon class="w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform" :class="showRevisores && 'rotate-180'" />
          </button>
          <div v-if="showRevisores" id="selector-revisores" class="absolute right-0 sm:left-0 sm:right-auto mt-2 w-64 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div class="px-3 py-2 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <span class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Revisores</span>
              <button @click="toggleAllRevisores" class="text-xs text-blue-600 hover:underline">{{ selectedRevisores.length === allRevisores.length ? 'Limpiar' : 'Todos' }}</button>
            </div>
            <div class="max-h-64 overflow-y-auto py-1">
              <label v-for="r in allRevisores" :key="r" class="flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 cursor-pointer text-[13px] text-slate-600">
                <input type="checkbox" :value="r" v-model="selectedRevisores" @change="saveRevisoresToLocal" class="rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                {{ r }}
              </label>
              <p v-if="!allRevisores.length" class="px-3 py-4 text-center text-xs text-slate-400">No hay revisores disponibles.</p>
            </div>
          </div>
        </div>

        <div class="flex-1 min-w-0"></div>
        <button
          @click="copiarImagen"
          :disabled="loading || iaLoading || copiandoImagen || (!totalesMes && !totalesDia)"
          aria-label="Copiar informe completo como imagen"
          v-tippy="'Copiar encabezado, tablas y análisis IA como imagen'"
          class="h-8 w-8 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <ArrowPathIcon v-if="copiandoImagen" class="w-4 h-4 animate-spin" />
          <PhotoIcon v-else class="w-4 h-4" />
        </button>
        <button
          @click="fetchData"
          :disabled="loading || !fecha || !selectedRevisores.length"
          aria-label="Consultar"
          v-tippy="'Consultar'"
          class="h-8 w-8 rounded-md border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <ArrowPathIcon v-if="loading" class="w-4 h-4 animate-spin" />
          <MagnifyingGlassIcon v-else class="w-4 h-4" />
        </button>
        <button
          @click="ejecutarAuditoriaIA()"
          :disabled="!rankingData.mes?.length || loading || iaLoading"
          :aria-label="iaLoading ? 'Auditoría IA en curso' : 'Auditoría IA'"
          v-tippy="'Auditoría IA'"
          class="h-8 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 px-2 flex items-center gap-1.5 shrink-0 text-[13px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <ArrowPathIcon v-if="iaLoading" class="w-4 h-4 animate-spin" />
          <SparklesIcon v-else class="w-4 h-4" />
          <span class="hidden md:inline">Auditoría IA</span>
        </button>
      </div>
    </header>
    </div>

    <Teleport to="body">
      <Transition name="copy-toast">
        <div v-if="copyFeedback" role="status" aria-live="polite" class="fixed bottom-5 left-1/2 -translate-x-1/2 z-[10000] max-w-[calc(100vw-2rem)] rounded-lg border bg-white px-3 py-2 text-xs shadow-lg pointer-events-none" :class="copyError ? 'border-red-200 text-red-700' : 'border-slate-200 text-slate-700'">{{ copyFeedback }}</div>
      </Transition>
    </Teleport>

    <!-- Resumen compacto de los resultados consultados -->
    <div v-if="loading" class="bg-white border border-slate-200 rounded-lg shadow-sm h-10 animate-pulse shrink-0" role="status" aria-label="Cargando indicadores"></div>
    <div v-else-if="totalesMes || totalesDia" class="bg-white border border-slate-200 rounded-lg shadow-sm flex items-center h-10 px-3 gap-3 md:gap-5 overflow-x-auto shrink-0 tabular-nums">
      <div class="flex items-baseline gap-1.5 shrink-0">
        <span class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Revisores mes</span>
        <span class="text-sm font-bold text-slate-800">{{ rankingData.mes?.length || 0 }}</span>
      </div>
      <div class="w-px h-4 bg-slate-200 shrink-0"></div>
      <div class="flex items-baseline gap-1.5 shrink-0">
        <span class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Metros mes</span>
        <span class="text-sm font-bold text-slate-800">{{ formatNumber(totalesMes?.metros, 0) }}</span>
      </div>
      <div class="w-px h-4 bg-slate-200 shrink-0"></div>
      <div class="flex items-baseline gap-1.5 shrink-0">
        <span class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Pts/100m² mes</span>
        <span class="text-sm font-bold text-slate-800">{{ formatNumber(totalesMes?.pts_100m, 1) }}</span>
      </div>
      <div class="w-px h-4 bg-slate-200 shrink-0"></div>
      <div class="flex items-baseline gap-1.5 shrink-0">
        <span class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Sin defecto mes</span>
        <span class="text-sm font-bold text-slate-800">{{ totalesMes ? formatNumber(totalesMes.pct_sin_defecto, 1) + '%' : '-' }}</span>
      </div>
      <div class="w-px h-4 bg-slate-200 shrink-0"></div>
      <div class="flex items-baseline gap-1.5 shrink-0">
        <span class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Metros día</span>
        <span class="text-sm font-bold text-slate-800">{{ formatNumber(totalesDia?.metros, 0) }}</span>
      </div>
    </div>

    <div v-if="error" role="alert" class="bg-white border border-red-200 text-red-600 rounded-lg px-4 py-3 text-sm flex items-center gap-2">
      <ExclamationTriangleIcon class="w-5 h-5 shrink-0" />
      {{ error }}
    </div>

    <!-- Comparación mensual y diaria -->
    <div class="report-tables grid grid-cols-1 xl:grid-cols-2 gap-3 relative z-0">
      <section v-for="periodo in periodos" :key="periodo.key" :aria-label="'Ranking del ' + periodo.label" class="bg-white border border-slate-200 rounded-lg shadow-sm min-w-0 overflow-hidden flex flex-col">
        <div class="flex items-center justify-between gap-2 h-10 px-3 border-b border-slate-200 shrink-0">
          <h2 class="text-[13px] font-semibold text-slate-700">{{ periodo.label }}</h2>
          <span class="text-[11px] text-slate-400 tabular-nums">{{ rankingData[periodo.key]?.length || 0 }} revisores</span>
        </div>
        <div class="report-table-scroll overflow-auto max-h-[60vh] min-h-[240px] isolate">
          <table class="ranking-table w-fit min-w-full text-[13px] text-left tabular-nums">
            <thead class="text-[11px] text-slate-500 bg-slate-50 border-b border-slate-200 uppercase whitespace-nowrap sticky top-0 z-10 shadow-sm">
              <tr>
                <th class="pl-3 pr-2.5 py-2 font-semibold" title="Orden del ranking">Ord</th>
                <th class="px-2.5 py-2 font-semibold">Revisor</th>
                <th class="px-2.5 py-2 font-semibold text-right">Metros</th>
                <th class="px-2.5 py-2 font-semibold text-right">Pts/100m²</th>
                <th class="px-2.5 py-2 font-semibold text-right" title="Porcentaje sin defecto">% S/Def</th>
                <th class="px-2.5 py-2 font-semibold text-right" title="Metros de reproceso">Repro</th>
                <th class="pl-2.5 pr-3 py-2 font-semibold text-right" title="Partidas distintas de N">&lt;&gt; N</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <template v-if="loading">
                <tr v-for="n in 6" :key="n" class="animate-pulse" aria-hidden="true">
                  <td v-for="col in 7" :key="col" class="px-2.5 py-2"><div class="h-3 bg-slate-100 rounded"></div></td>
                </tr>
              </template>
              <template v-else>
                <tr v-for="item in (rankingData[periodo.key] || [])" :key="item.revisor" class="hover:bg-slate-50/70">
                  <td class="pl-3 pr-2.5 py-1.5 text-slate-400">{{ item.ord }}</td>
                  <td class="px-2.5 py-1.5 font-semibold text-slate-700 whitespace-nowrap">{{ item.revisor }}</td>
                  <td class="px-2.5 py-1.5 text-right text-slate-600">{{ formatNumber(item.metros_totales, 0) }}</td>
                  <td class="px-2.5 py-1.5 text-right font-semibold text-slate-800">{{ formatNumber(item.pts_100m, 1) }}</td>
                  <td class="px-2.5 py-1.5 text-right text-slate-600">{{ formatNumber(item.pct_sin_defecto, 1) }}%</td>
                  <td class="px-2.5 py-1.5 text-right"><span :class="item.metros_repro > 0 ? 'bg-yellow-100 text-yellow-700' : 'text-slate-600'" class="px-1.5 py-0.5 rounded">{{ formatNumber(item.metros_repro, 0) }}</span></td>
                  <td class="pl-2.5 pr-3 py-1.5 text-right text-slate-600">{{ item.partidas_no_n }}</td>
                </tr>
                <tr v-if="!rankingData[periodo.key]?.length">
                  <td colspan="7" class="py-10 text-center text-slate-400">
                    <InboxIcon class="w-6 h-6 mx-auto mb-1 text-slate-300" />
                    No hay datos para los filtros seleccionados.
                  </td>
                </tr>
                <tr v-if="periodo.totales" class="bg-slate-50 font-semibold border-t border-slate-200 text-slate-800">
                  <td colspan="2" class="pl-3 pr-2.5 py-2 text-right text-[11px] uppercase">Total {{ periodo.label }}</td>
                  <td class="px-2.5 py-2 text-right">{{ formatNumber(periodo.totales.metros, 0) }}</td>
                  <td class="px-2.5 py-2 text-right">{{ formatNumber(periodo.totales.pts_100m, 1) }}</td>
                  <td class="px-2.5 py-2 text-right">{{ formatNumber(periodo.totales.pct_sin_defecto, 1) }}%</td>
                  <td class="px-2.5 py-2 text-right"><span :class="periodo.totales.metros_repro > 0 ? 'bg-yellow-100 text-yellow-700' : 'text-slate-600'" class="px-1.5 py-0.5 rounded">{{ formatNumber(periodo.totales.metros_repro, 0) }}</span></td>
                  <td class="pl-2.5 pr-3 py-2 text-right">{{ periodo.totales.partidas_no_n }}</td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <section v-if="iaLoading || iaResult" class="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden relative z-0">
      <div class="flex items-center gap-2 h-10 px-3 border-b border-slate-200 bg-slate-50">
        <SparklesIcon class="w-4 h-4 text-slate-400" />
        <h2 class="text-[13px] font-semibold text-slate-700">📋 Análisis de revisores</h2>
        <span v-if="iaLoading" role="status" class="ml-auto text-xs text-slate-400">Analizando…</span>
        <span v-else-if="iaFuente" class="hidden sm:inline text-[11px] text-slate-500">{{ iaFuente === 'cache' ? 'Guardado · sin consumo de tokens' : iaGuardado ? 'Nuevo · guardado' : 'Sin guardar' }}</span>
        <button v-if="iaResult && !iaLoading" @click="ejecutarAuditoriaIA(true)" :disabled="loading" data-export-ignore aria-label="Generar nuevo análisis IA" v-tippy="'Generar un nuevo análisis (consume tokens)'" class="ml-auto h-8 px-2 rounded-md border border-slate-300 text-xs text-slate-600 hover:bg-slate-100 flex items-center gap-1"><ArrowPathIcon class="w-4 h-4" /><span class="hidden sm:inline">Nuevo análisis</span></button>
        <button v-if="!iaLoading && iaResult" @click="copiarWhatsApp" :disabled="copiandoWhatsApp || !iaResult" data-export-ignore aria-label="Copiar análisis para WhatsApp" v-tippy="'Copiar análisis con formato para WhatsApp'" class="ml-auto h-8 px-2 flex items-center gap-1.5 rounded-md border border-green-200 bg-green-50 text-green-700 hover:bg-green-100 text-xs font-medium disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-green-500">
          <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.52 3.48A11.91 11.91 0 0 0 12.04 0C5.43 0 .05 5.38.05 11.99c0 2.11.55 4.17 1.6 5.99L0 24l6.16-1.62a11.96 11.96 0 0 0 5.88 1.5h.01c6.61 0 11.99-5.38 11.99-11.99a11.9 11.9 0 0 0-3.52-8.41ZM12.05 21.86a9.94 9.94 0 0 1-5.07-1.39l-.36-.21-3.66.96.98-3.57-.23-.37a9.91 9.91 0 0 1-1.52-5.29c0-5.5 4.48-9.98 9.98-9.98a9.91 9.91 0 0 1 7.05 2.92 9.91 9.91 0 0 1 2.91 7.06c0 5.5-4.48 9.98-9.98 9.98Zm5.47-7.47c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.79.38-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.09 4.49.71.31 1.27.49 1.71.63.72.23 1.37.2 1.89.12.58-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" /></svg>
          <span>{{ copiandoWhatsApp ? 'Copiando…' : 'Copiar' }}</span>
        </button>
      </div>
      <div v-if="iaLoading" class="animate-pulse flex flex-col gap-3 p-3">
        <div class="h-3 bg-slate-100 rounded w-3/4"></div>
        <div class="h-3 bg-slate-100 rounded w-full"></div>
      </div>
      <div v-else class="ia-comment p-3 text-[13px] leading-relaxed text-slate-600" v-html="iaRendered"></div>
    </section>
  </div>
</template>
<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue';
import CustomDatepicker from '../CustomDatepicker.vue';
import { ClipboardDocumentListIcon, UsersIcon, ChevronDownIcon, MagnifyingGlassIcon, SparklesIcon, ArrowPathIcon, ExclamationTriangleIcon, InboxIcon, PhotoIcon } from '@heroicons/vue/24/outline';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { analisisParaWhatsApp } from '../../utils/calibracionRevisoresCompartir.js';
import { renderizarInformeRevisores } from '../../utils/calibracionRevisoresImagen.js';

const vClickOutside = {
  mounted(el, binding) {
    el.clickOutsideEvent = function (event) {
      if (!(el === event.target || el.contains(event.target))) {
        binding.value(event);
      }
    };
    document.body.addEventListener('click', el.clickOutsideEvent);
  },
  unmounted(el) {
    document.body.removeEventListener('click', el.clickOutsideEvent);
  },
};

const fecha = ref('');
const allRevisores = ref([]);
const selectedRevisores = ref([]);
const showRevisores = ref(false);

const loading = ref(false);
const error = ref(null);
const rankingData = ref({ mes: null, dia: null });

const iaLoading = ref(false);
const iaResult = ref(null);
const iaFuente = ref(null);
const iaGuardado = ref(false);
const reportRef = ref(null);
const fechaConsultada = ref('');
const revisoresConsultados = ref([]);
const copiandoImagen = ref(false);
const copiandoWhatsApp = ref(false);
const copyFeedback = ref('');
const copyError = ref(false);
let copyToastTimer;
onUnmounted(() => clearTimeout(copyToastTimer));

const iaRendered = computed(() => {
  if (!iaResult.value) return '';
  return DOMPurify.sanitize(marked.parse(iaResult.value));
});

function feedback(message, isError = false) {
  clearTimeout(copyToastTimer);
  copyFeedback.value = message;
  copyError.value = isError;
  copyToastTimer = setTimeout(() => { copyFeedback.value = ''; }, isError ? 4500 : 2500);
}

async function copiarWhatsApp() {
  if (!iaResult.value || copiandoWhatsApp.value) return;
  copiandoWhatsApp.value = true;
  try {
    await navigator.clipboard.writeText(analisisParaWhatsApp(iaResult.value, fechaConsultada.value));
    feedback('Análisis copiado para WhatsApp');
  } catch {
    feedback('No se pudo copiar el análisis. Revisá el permiso del portapapeles del navegador.', true);
  } finally {
    copiandoWhatsApp.value = false;
  }
}

async function generarImagen() {
  return renderizarInformeRevisores(reportRef.value, { fecha: fechaConsultada.value, revisores: revisoresConsultados.value });
}
async function copiarImagen() {
  if (copiandoImagen.value || loading.value || iaLoading.value) return;
  copiandoImagen.value = true;
  try {
    if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error('El navegador no permite copiar imágenes. Usá HTTPS o localhost y habilitá el portapapeles.');
    const image = await generarImagen();
    // Entregar el PNG binario resuelto: algunos portapapeles no admiten Promise<Blob>.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
    feedback('Imagen copiada para WhatsApp');
  } catch (err) {
    feedback(err.name === 'NotAllowedError' ? 'El navegador bloqueó el portapapeles. Habilitá el permiso para copiar imágenes.' : err.message || 'No se pudo copiar la imagen.', true);
  } finally {
    copiandoImagen.value = false;
  }
}

const calcularTotales = (dataArray) => {
  if (!dataArray || dataArray.length === 0) return null;
  
  let metros = 0, repro = 0, no_n = 0;
  let totalPts100m = 0, totalPctSinDef = 0;
  
  let sumPtsWeight = 0;
  let sumSinDefWeight = 0;

  dataArray.forEach(r => {
    metros += r.metros_totales;
    repro += r.metros_repro;
    no_n += r.partidas_no_n;
    sumPtsWeight += r.pts_100m * r.metros_totales;
    sumSinDefWeight += r.pct_sin_defecto * r.metros_totales;
  });

  return {
    metros,
    metros_repro: repro,
    partidas_no_n: no_n,
    pts_100m: metros > 0 ? (sumPtsWeight / metros) : 0,
    pct_sin_defecto: metros > 0 ? (sumSinDefWeight / metros) : 0
  };
};

const totalesMes = computed(() => calcularTotales(rankingData.value.mes));
const totalesDia = computed(() => calcularTotales(rankingData.value.dia));
const periodos = computed(() => [
  { key: 'mes', label: 'Mes', totales: totalesMes.value },
  { key: 'dia', label: 'Día', totales: totalesDia.value }
]);

onMounted(async () => {
  const today = new Date();
  fecha.value = today.toISOString().split('T')[0];
  
  await fetchRevisores();
  
  const guardados = localStorage.getItem('ranking_revisores_seleccion');
  if (guardados) {
    try {
      const arr = JSON.parse(guardados);
      selectedRevisores.value = arr.filter(r => allRevisores.value.includes(r));
    } catch(e){}
  }
  
  if (selectedRevisores.value.length === 0) {
    selectedRevisores.value = allRevisores.value.slice(0, 8);
    saveRevisoresToLocal();
  }
  
  fetchData();
});

const saveRevisoresToLocal = () => {
  localStorage.setItem('ranking_revisores_seleccion', JSON.stringify(selectedRevisores.value));
};

const toggleAllRevisores = () => {
  if (selectedRevisores.value.length === allRevisores.value.length) {
    selectedRevisores.value = [];
  } else {
    selectedRevisores.value = [...allRevisores.value];
  }
  saveRevisoresToLocal();
};

const formatNumber = (num, decimals = 2) => {
  if (num === null || num === undefined) return '-';
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(num);
};

const fetchRevisores = async () => {
  try {
    const res = await fetch('/api/produccion/calibracion-revisores/revisores');
    const result = await res.json();
    if (result.success) {
      allRevisores.value = result.data;
    }
  } catch (err) {
    console.error('Error fetching revisores:', err);
  }
};

const fetchData = async () => {
  if (!fecha.value || selectedRevisores.value.length === 0) return;
  const consultaFecha = fecha.value;
  const consultaRevisores = [...selectedRevisores.value];
  copyFeedback.value = '';

  loading.value = true;
  error.value = null;
  rankingData.value = { mes: null, dia: null };
  iaResult.value = null;
  iaFuente.value = null;
  
  try {
    const response = await fetch('/api/produccion/calibracion-revisores/ranking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fecha: consultaFecha,
        revisores: consultaRevisores
      })
    });
    
    if (!response.ok) {
      throw new Error(`Error HTTP: ${response.status}`);
    }
    
    const result = await response.json();
    if (result.success) {
      rankingData.value = result.data;
      fechaConsultada.value = consultaFecha;
      revisoresConsultados.value = consultaRevisores;
      await ejecutarAuditoriaIA(false, true);
    } else {
      error.value = result.error || 'Error al obtener ranking';
    }
  } catch (err) {
    console.error(err);
    error.value = 'Ocurrió un error al cargar el ranking. Por favor, intente de nuevo.';
  } finally {
    loading.value = false;
  }
};

const ejecutarAuditoriaIA = async (force = false, cacheOnly = false) => {
  if (!rankingData.value.mes?.length || (loading.value && !cacheOnly) || iaLoading.value) return;
  
  iaLoading.value = true;
  error.value = null;
  
  try {
    const response = await fetch('/api/produccion/calibracion-revisores/revision-cq-ia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rankingData: rankingData.value,
        fecha: fechaConsultada.value,
        revisores: revisoresConsultados.value,
        force,
        cacheOnly
      })
    });
    
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.error || `No se pudo completar la Auditoría IA (HTTP ${response.status}).`);
    }
    if (!result) throw new Error('El servidor devolvió una respuesta inválida para la Auditoría IA.');
    if (result.success) {
      iaResult.value = result.insight;
      iaFuente.value = result.fuente;
      iaGuardado.value = result.guardado === true;
      if (result.insight && result.guardado === false) feedback('El análisis se generó, pero no se pudo guardar. Una nueva consulta podría consumir tokens.', true);
    } else {
      error.value = result.error || 'Error en auditoría IA';
    }
  } catch (err) {
    console.error(err);
    error.value = err.message === 'Failed to fetch'
      ? 'No se pudo conectar con el servidor para ejecutar la Auditoría IA.'
      : err.message || 'No se pudo completar la Auditoría IA. Intente nuevamente.';
  } finally {
    iaLoading.value = false;
  }
};
</script>

<style scoped>
.copy-toast-enter-active, .copy-toast-leave-active { transition: opacity 150ms ease; }
.copy-toast-enter-from, .copy-toast-leave-to { opacity: 0; }
.ranking-table {
  border-collapse: separate;
  border-spacing: 0;
}
.ranking-table thead th {
  position: sticky;
  top: 0;
  z-index: 10;
  background: #f8fafc;
  box-shadow: 0 1px 0 #e2e8f0;
}
.ranking-table tbody td {
  border-bottom: 1px solid #f1f5f9;
}
.report-toolbar::before {
  content: '';
  position: absolute;
  inset: 0 -16px;
  background: #f8fafc;
  z-index: -1;
}
.ia-comment :deep(p + p),
.ia-comment :deep(ul),
.ia-comment :deep(ol) {
  margin-top: 0.75rem;
}
.ia-comment :deep(ul) {
  list-style: disc;
  padding-left: 1.25rem;
}
.ia-comment :deep(ol) {
  list-style: decimal;
  padding-left: 1.25rem;
}
.ia-comment :deep(h1),
.ia-comment :deep(h2),
.ia-comment :deep(h3) {
  font-size: 0.9375rem;
  font-weight: 600;
  color: #334155;
  margin: 1rem 0 0.5rem;
  padding-bottom: 0.375rem;
  border-bottom: 1px solid #e2e8f0;
}
.ia-comment :deep(li) { margin: 0.5rem 0; padding-left: 0.25rem; }
.ia-comment :deep(li::marker) { color: #64748b; }
.ia-comment :deep(> :first-child) { margin-top: 0; }
.ia-comment { font-size: 14px; line-height: 1.7; }
.ia-comment :deep(strong) {
  color: #334155;
}
</style>
