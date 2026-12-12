<template>
  <section class="min-w-0 overflow-hidden rounded-lg border border-transparent bg-white">
    <h3 class="border-b border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Evolución · Cortes naturales/kg</h3>
    <div ref="contenedor" class="h-[240px] w-full" role="img" aria-label="Evolución diaria por Open End con franjas óptima, de alerta y crítica"></div>
  </section>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import * as echarts from 'echarts';
import tippy from 'tippy.js';

const props = defineProps({
  matriz: { type: Object, required: true },
  mostrarTooltip: { type: Boolean, default: false }
});
const contenedor = ref(null);
let chart;
let observer;
let ayuda;
let ultimaPosicion;
let maquinaApuntada = null;
const numero = valor => Number(valor).toLocaleString('es-AR', { maximumFractionDigits: 2 });

const enfocarLeyenda = maquina => {
  maquinaApuntada = maquina;
  const leyenda = chart.getModel().getComponent('legend');
  chart.getViewOfComponentModel(leyenda).getContentGroup().eachChild((entrada, indice) => {
    const ocultar = maquina !== null && props.matriz.filas[indice].etiqueta !== maquina;
    // Conservar el área interactiva y la posición de cada entrada de la leyenda.
    entrada.eachChild(elemento => {
      if (elemento.silent) elemento.attr('invisible', ocultar);
    });
  });
};

const actualizar = () => {
  if (!chart) return;
  maquinaApuntada = null;
  const valores = props.matriz.filas.flatMap(f => f.celdas.map(c => c.dato?.cortesKg ?? 0));
  const maximo = Math.max(0.65, Math.ceil(Math.max(0, ...valores) * 1.15 * 10) / 10);
  chart.setOption({
    animation: false,
    color: ['#2563eb', '#7c3aed', '#0891b2', '#c2410c', '#475569', '#be185d', '#4d7c0f', '#a16207'],
    legend: { data: props.matriz.filas.map(f => f.etiqueta), icon: 'rect', top: 8, left: 8, right: 8, type: 'scroll', itemWidth: 14, itemHeight: 2, textStyle: { fontSize: 10 } },
    grid: { left: 38, right: 12, top: 40, bottom: 26 },
    tooltip: { show: false },
    xAxis: { type: 'category', boundaryGap: false,
      data: props.matriz.fechas.map(f => `${f.slice(8, 10)}/${f.slice(5, 7)}`),
      axisLabel: { fontSize: 9 }, axisTick: { show: false } },
    yAxis: { type: 'value', min: 0, max: maximo, splitNumber: 4,
      axisLabel: { fontSize: 9, formatter: numero }, splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } } },
    series: [...props.matriz.filas.map(fila => ({
      name: fila.etiqueta, type: 'line', showSymbol: false, symbol: 'none', connectNulls: false, smooth: false,
      triggerLineEvent: true,
      data: fila.celdas.map(c => c.dato ? Math.round(c.dato.cortesKg * 100) / 100 : null),
      lineStyle: { width: 1.8 }, emphasis: { focus: 'series' }
    })), { type: 'line', name: 'Rangos de criticidad', data: [], silent: true,
      emphasis: { disabled: true }, blur: { itemStyle: { opacity: 1 }, lineStyle: { opacity: 1 }, label: { opacity: 1 } },
      markArea: {
        emphasis: { disabled: true }, blur: { itemStyle: { opacity: 1 }, label: { opacity: 1 } },
        silent: true, label: { show: true, position: 'insideTopRight', fontSize: 9 },
        data: [
          [{ name: 'Óptimo < 0,39', yAxis: 0, itemStyle: { color: 'rgba(16,185,129,0.09)' }, label: { color: '#047857' } }, { yAxis: 0.39 }],
          [{ name: 'Alerta 0,39–0,49', yAxis: 0.39, itemStyle: { color: 'rgba(245,158,11,0.14)' }, label: { color: '#92400e' } }, { yAxis: 0.5 }],
          [{ name: 'Crítico ≥ 0,50', yAxis: 0.5, itemStyle: { color: 'rgba(239,68,68,0.09)' }, label: { color: '#b91c1c' } }, { yAxis: maximo }]
        ]
      }
    }]
  }, { notMerge: true });
};
onMounted(() => {
  chart = echarts.init(contenedor.value);
  chart.on('highlight', ({ seriesName }) => enfocarLeyenda(seriesName));
  chart.on('downplay', () => enfocarLeyenda(null));
  chart.on('mouseover', { seriesType: 'line' }, ({ seriesName }) => enfocarLeyenda(seriesName));
  chart.on('mouseout', { seriesType: 'line' }, () => enfocarLeyenda(null));
  ayuda = tippy(contenedor.value, { trigger: 'manual', theme: 'light', placement: 'top', appendTo: () => document.body,
    getReferenceClientRect: () => ultimaPosicion || contenedor.value.getBoundingClientRect() });
  chart.getZr().on('mousemove', evento => {
    if (!props.mostrarTooltip) { ayuda.hide(); return; }
    const punto = [evento.offsetX, evento.offsetY];
    if (!chart.containPixel('grid', punto)) { ayuda.hide(); return; }
    const indice = Math.round(chart.convertFromPixel({ xAxisIndex: 0 }, evento.offsetX));
    const fecha = props.matriz.fechas[indice];
    if (!fecha) { ayuda.hide(); return; }
    const rect = contenedor.value.getBoundingClientRect();
    const x = rect.left + evento.offsetX;
    const y = rect.top + evento.offsetY;
    ultimaPosicion = { x, y, left: x, right: x, top: y, bottom: y, width: 0, height: 0 };
    const contenido = document.createElement('div');
    const encabezado = document.createElement('strong');
    encabezado.textContent = fecha.split('-').reverse().join('/');
    contenido.append(encabezado);
    const seleccion = chart.getOption().legend?.[0]?.selected || {};
    props.matriz.filas.filter(f => seleccion[f.etiqueta] !== false).forEach(fila => {
      const linea = document.createElement('div');
      const valor = fila.celdas[indice]?.dato;
      linea.textContent = `OE ${fila.etiqueta}: ${valor ? `${numero(valor.cortesKg)} cortes/kg` : 'Sin datos'}`;
      contenido.append(linea);
    });
    ayuda.setContent(contenido);
    ayuda.show();
    ayuda.popperInstance?.update();
  });
  chart.getZr().on('globalout', () => {
    ayuda.hide();
    enfocarLeyenda(null);
  });
  observer = new ResizeObserver(() => {
    if (!chart) return;
    chart.resize();
    enfocarLeyenda(maquinaApuntada);
  });
  observer.observe(contenedor.value);
  actualizar();
});
watch(() => props.matriz, actualizar, { deep: true });
onBeforeUnmount(() => { observer?.disconnect(); ayuda?.destroy(); chart?.dispose(); chart = null; });
</script>
