<template>
  <section class="informe" aria-label="Informe gerencial de revisión" :aria-busy="loading">
    <div class="cabecera"><h1 class="titulo-informe"><ChartBarSquareIcon class="titulo-icono" aria-hidden="true" />Informe gerencial de revisión · Calidad y prioridades</h1><p v-if="fecha" class="fecha-titulo">Fecha: <strong>{{ fechaAbreviada }}</strong></p></div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button v-if="error && !data" type="button" :disabled="loading" @click="consultar">Reintentar</button>
    <div v-if="loading" class="cargando" role="status" aria-live="polite"><span class="cargando-icono" aria-hidden="true"></span><span>Cargando información del informe para el {{ fechaVisible }}…</span></div>
    <template v-if="data">
      <div class="resumen-grid">
        <section class="resumen-sector" aria-label="Metros por Sector">
          <h3>Metros por Sector</h3>
          <div class="tabla tabla-sector" v-if="sectorResumen">
            <table><colgroup><col style="width:25.53%"><col style="width:17.02%"><col style="width:22.34%"><col style="width:11.70%"><col style="width:11.70%"><col style="width:11.71%"></colgroup>
              <thead><tr><th>{{ fechaVisible }}</th><th colspan="2">Metros [m]</th><th colspan="3">Porcentaje [%]</th></tr><tr><th>Sector</th><th>Día</th><th>Acum.</th><th>Día</th><th>Mes</th><th>Meta</th></tr></thead>
              <tbody><tr v-for="s in sectorResumen.filas" :key="s.sector"><td>{{ s.sector }}</td><td>{{ entero(s.dia) }}</td><td>{{ entero(s.mes) }}</td><td>{{ porcentaje(s.porcentajeDia, s.sector) }}</td><td>{{ porcentaje(s.porcentajeMes, s.sector) }}</td><td>{{ porcentaje(s.meta, s.sector) }}</td></tr>
              <tr class="destacado"><td>Revisado</td><td :class="estadoMeta(sectorResumen.totalDia, metaSector?.day)">{{ entero(sectorResumen.totalDia) }}</td><td :class="estadoMeta(sectorResumen.totalMes, metaSector?.month)">{{ entero(sectorResumen.totalMes) }}</td><td>{{ sectorResumen.totalDia ? '100' : '—' }}</td><td>{{ sectorResumen.totalMes ? '100' : '—' }}</td><td>100</td></tr>
              <tr><td>Meta</td><td>{{ entero(metaSector?.day) }}</td><td>{{ entero(metaSector?.month) }}</td><th class="puntos-celda" rowspan="2">Pts<br>100²</th><th class="puntos-celda">Día</th><th class="puntos-celda">Mes</th></tr>
              <tr class="destacado"><td>Diferencia</td><td :class="estadoMeta(sectorResumen.totalDia, metaSector?.day)">{{ diferencia(sectorResumen.totalDia, metaSector?.day) }}</td><td :class="estadoMeta(sectorResumen.totalMes, metaSector?.month)">{{ diferencia(sectorResumen.totalMes, metaSector?.month) }}</td><td class="puntos-celda">{{ decimal(puntosSector?.day, 2) }}</td><td class="puntos-celda">{{ decimal(puntosSector?.month, 2) }}</td></tr></tbody>
            </table>
          </div><p v-else class="nota">Resumen por sector no disponible.</p>
          <p class="nota">Todas las tramas · acumulado desde el inicio del mes hasta la fecha seleccionada.</p>
        </section>
        <section class="resumen-articulos" aria-label="Artículos revisados">
          <h3>Artículos revisados</h3>
          <div class="tabla tabla-articulos"><table><thead><tr><th>Artículo</th><th>Color</th><th>Nombre</th><th>Trama</th><th>Total</th><th>Primera</th><th>1era %</th><th>Pts/100 m²</th><th>Observaciones</th></tr></thead><tbody id="detalle-otros-articulos">
            <tr v-for="a in articulosVisibles" :key="a.articulo"><td>{{ codigoArticulo(a.articulo) }}</td><td :class="{ numerico: /^\d+$/.test(colorArticulo(a.articulo)) }">{{ colorArticulo(a.articulo) }}</td><td>{{ a.nombre || '—' }}</td><td>{{ a.trama || '—' }}</td><td>{{ n(metrosTotales(a)) }}</td><td>{{ n(a.primera) }}</td><td>{{ decimal(a.primeraPct, 1) }}</td><td>{{ n(a.pts100) }}</td><td class="observaciones">{{ observacionPiezas(a.piezasSinPuntos) }}</td></tr>
            <tr v-if="otros"><td>Otros</td><td>—</td><td><button class="detalle-otros" type="button" :aria-expanded="mostrarOtros" aria-controls="detalle-otros-articulos" @click="mostrarOtros = !mostrarOtros">{{ mostrarOtros ? 'Ocultar' : 'Ver' }} {{ otrosArticulos.length }} variantes</button></td><td>—</td><td>{{ n(otros.total) }}</td><td>{{ n(otros.primera) }}</td><td>{{ decimal(otros.primeraPct, 1) }}</td><td>{{ n(otros.pts100) }}</td><td>{{ observacionPiezas(otros.piezasSinPuntos) }}</td></tr>
            <tr v-for="a in mostrarOtros ? otrosArticulos : []" :key="`detalle-${a.articulo}`" class="fila-detalle"><td>{{ codigoArticulo(a.articulo) }}</td><td :class="{ numerico: /^\d+$/.test(colorArticulo(a.articulo)) }">{{ colorArticulo(a.articulo) }}</td><td>{{ a.nombre || '—' }}</td><td>{{ a.trama || '—' }}</td><td>{{ n(metrosTotales(a)) }}</td><td>{{ n(a.primera) }}</td><td>{{ decimal(a.primeraPct, 1) }}</td><td>{{ n(a.pts100) }}</td><td>{{ observacionPiezas(a.piezasSinPuntos) }}</td></tr>
          </tbody><tfoot v-if="data.totalArticulos"><tr><th>Total</th><td></td><td>{{ data.totalArticulos.cantidadArticulos }} {{ data.totalArticulos.cantidadArticulos === 1 ? 'artículo' : 'artículos' }} <small v-if="data.totalArticulos.variantes !== data.totalArticulos.cantidadArticulos">({{ data.totalArticulos.variantes }} variantes)</small></td><td></td><td>{{ n(metrosTotales(data.totalArticulos)) }}</td><td>{{ n(data.totalArticulos.primera) }}</td><td>{{ decimal(data.totalArticulos.primeraPct, 1) }}</td><td>{{ n(data.totalArticulos.pts100) }}</td><td class="observaciones">{{ observacionPiezas(data.totalArticulos.piezasSinPuntos) }}</td></tr></tfoot></table><p v-if="!data.articulos.length">Sin artículos para esta selección.</p></div>
        </section>
      </div>
      <h3 class="titulo-prioridades">Prioridades por sector</h3>
      <div class="sectores"><article v-for="s in sectores" :key="s.nombre"><h4>{{ s.nombre }}</h4><p v-if="!s.casos.length">Sin registros de segunda en la selección.</p><div v-for="p in s.casos" :key="p.codigo + p.defecto" class="caso"><strong>{{ p.codigo }} · {{ p.defecto }}</strong><p>{{ m(p.metros) }} registrados · {{ p.registros }} registros</p><p v-if="p.candidatos" class="alerta">{{ p.candidatos }} tramos ≥ 40 m · verificar continuidad y muestras</p><p v-if="s.nombre === 'Tejeduría' && p.telares.length">{{ telar(p).label }} · {{ telar(p).diasAnteriores }} días con igual código en los 30 días anteriores</p><p v-if="p.tramas.length">{{ p.tramas.map(t => `${t.trama}: ${n(t.porcentaje)} %`).join(' · ') }} del metraje revisado por trama</p></div></article></div>
      <h3>Puntos por defecto · primera calidad</h3>
      <p v-if="!puntos">Desglose no disponible.</p><p v-else-if="!puntos.rows.length">Sin puntos registrados para la selección.</p>
      <div v-else class="tabla tabla-defectos"><table><thead><tr><th>Defecto</th><th>Puntos</th><th>Pts/100 m²</th><th>% de puntos</th></tr></thead><tbody><tr v-for="p in puntos.rows" :key="p.cod_def + p.desc_defeito"><td>{{ p.cod_def }} · {{ p.desc_defeito }}</td><td>{{ n(Number(p.pts_totales)) }}</td><td>{{ n(Number(p.pts_100m2)) }}</td><td>{{ n(Number(p.porcentaje)) }}</td></tr></tbody></table></div>
      <p class="nota">El desglose usa ancho de revisión y puede diferir de los puntos por artículo con ficha. Las asociaciones no demuestran causa ni continuidad. Para consultar partidas y fichas técnicas, abre <router-link to="/revision-cq">Metros por Revisor · Incidencias</router-link>.</p>
    </template>
  </section>
</template>
<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { ChartBarSquareIcon } from '@heroicons/vue/24/outline'
import { useDatabase } from '@/composables/useDatabase'
import { crearInformeGerencialRevision } from '@/utils/informeRevisionPdf'
const props = defineProps({ fecha: { type: String, default: '' }, tramas: { type: String, default: 'Todas' } })
const data = ref(null), puntos = ref(null), sectoresData = ref(null), metaSector = ref(null), puntosSector = ref(null), error = ref(''), loading = ref(false), exportando = ref(false), mostrarOtros = ref(false)
const base = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, ''), db = useDatabase()
let controller
function reset() { controller?.abort(); controller = null; data.value = null; puntos.value = null; sectoresData.value = null; metaSector.value = null; puntosSector.value = null; mostrarOtros.value = false; error.value = ''; loading.value = false }
watch(() => [props.fecha, props.tramas], ([fecha]) => { if (fecha) consultar(); else reset() }, { immediate: true }); onBeforeUnmount(reset)
const n = value => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '—'
const m = value => value == null ? '—' : `${n(value)} m`
const codigoArticulo = value => String(value || '').slice(0, 10) || '—'
const colorArticulo = value => String(value || '').slice(10) || '—'
const observacionPiezas = cantidad => cantidad ? `${cantidad} ${cantidad === 1 ? 'pieza' : 'piezas'} sin puntuación` : '—'
const valor = x => x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x)
const metrosTotales = a => valor(a.primera) === null || valor(a.segunda) === null ? null : valor(a.primera) + valor(a.segunda)
const articulosOrdenados = computed(() => [...(data.value?.articulos || [])].sort((a, b) => (metrosTotales(b) ?? -Infinity) - (metrosTotales(a) ?? -Infinity)))
const articulosVisibles = computed(() => articulosOrdenados.value.length > 10 ? articulosOrdenados.value.slice(0, 9) : articulosOrdenados.value)
const otrosArticulos = computed(() => articulosOrdenados.value.length > 10 ? articulosOrdenados.value.slice(9) : [])
const otros = computed(() => {
  const filas = otrosArticulos.value
  if (!filas.length) return null
  const completa = filas.every(a => metrosTotales(a) !== null)
  const primera = completa ? filas.reduce((sum, a) => sum + valor(a.primera), 0) : null
  const total = completa ? filas.reduce((sum, a) => sum + metrosTotales(a), 0) : null
  const puntosCompletos = completa && filas.every(a => valor(a.basePuntos) !== null && valor(a.areaPrimera) !== null)
  const area = puntosCompletos ? filas.reduce((sum, a) => sum + valor(a.areaPrimera), 0) : null
  return { primera, total, primeraPct: total > 0 ? primera * 100 / total : null, pts100: area > 0 ? filas.reduce((sum, a) => sum + valor(a.basePuntos), 0) * 100 / area : null, piezasSinPuntos: filas.reduce((sum, a) => sum + (valor(a.piezasSinPuntos) ?? 0), 0) }
})
const entero = x => valor(x) === null ? '—' : valor(x).toLocaleString('es-AR', { maximumFractionDigits: 0 })
const decimal = (x, digits) => valor(x) === null ? '—' : valor(x).toLocaleString('es-AR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const porcentaje = (x, sector) => decimal(x, sector === 'FIACAO' ? 2 : 1)
const diferencia = (total, meta) => valor(total) === null || valor(meta) === null ? '—' : `${total - Number(meta) >= 0 ? '+' : ''}${entero(total - Number(meta))}`
const estadoMeta = (total, meta) => valor(total) === null || valor(meta) === null ? '' : valor(total) >= valor(meta) ? 'meta-cumplida' : 'meta-pendiente'
const fechaVisible = computed(() => props.fecha ? props.fecha.split('-').reverse().join('/') : 'Fecha')
const fechaAbreviada = computed(() => {
  const [year, month, day] = props.fecha.split('-')
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  return year && day && meses[Number(month) - 1] ? `${day}-${meses[Number(month) - 1]}-${year.slice(-2)}` : '—'
})
const sectorResumen = computed(() => {
  if (!Array.isArray(sectoresData.value)) return null
  const filas = sectoresData.value.map(s => ({ sector: s.SECTOR, dia: valor(s.metrosDia), mes: valor(s.metrosMes), meta: valor(s.metaPct) }))
  if (filas.some(s => s.dia === null || s.mes === null)) return null
  const totalDia = filas.reduce((sum, s) => sum + s.dia, 0), totalMes = filas.reduce((sum, s) => sum + s.mes, 0)
  return { totalDia, totalMes, filas: filas.map(s => ({ ...s, porcentajeDia: totalDia ? s.dia * 100 / totalDia : null, porcentajeMes: totalMes ? s.mes * 100 / totalMes : null })) }
})
const telar = p => p.telares[0]
const sectores = computed(() => [ ['Hilandería','HILANDERIA'], ['Índigo','INDIGO'], ['Tejeduría','TEJEDURIA'], ['Acabamento','ACABAMENTO'], ['Otros / por verificar',null] ].map(([nombre, code]) => ({ nombre, casos: (data.value?.prioridades || []).filter(p => code ? p.sector === code : !['HILANDERIA','INDIGO','TEJEDURIA','ACABAMENTO'].includes(p.sector)).slice(0, 2) })).filter(s => s.casos.length || s.nombre !== 'Otros / por verificar'))
async function consultar() {
  reset(); const current = new AbortController(); controller = current; loading.value = true
  const q = new URLSearchParams({ fecha: props.fecha, tramas: props.tramas })
  const p = new URLSearchParams({ date: props.fecha, mode: 'day', trama: props.tramas })
  try {
    const optional = async url => { try { const res = await fetch(url, { signal: current.signal }); return res.ok ? await res.json() : null } catch (e) { if (e.name === 'AbortError') throw e; return null } }
    const month = props.fecha.slice(0, 8) + '01'
    const sectorParams = new URLSearchParams({ date: props.fecha, monthStart: month, monthEnd: props.fecha })
    const [report, detail, resumen, meta, pts] = await Promise.all([fetch(`${base}/api/produccion/revision/informe-gerencial?${q}`, { signal: current.signal }), optional(`${base}/api/calidad/defectos-por-tipo?${p}`), optional(`${base}/api/calidad/sectores-resumen?${sectorParams}`), optional(`${base}/api/metas/resumen/${props.fecha}`), optional(`${base}/api/calidad/pts100m2?${sectorParams}`)])
    if (!report.ok) throw new Error('No se pudo consultar el informe gerencial.')
    const result = await report.json()
    if (controller === current) { data.value = result; puntos.value = detail; sectoresData.value = resumen; metaSector.value = meta; puntosSector.value = pts }
  } catch (e) { if (e.name !== 'AbortError' && controller === current) error.value = e.message || 'No se pudo consultar el informe.' }
  finally { if (controller === current) { loading.value = false; controller = null } }
}
async function descargar() {
  exportando.value = true; error.value = ''
  try { const fecha = props.fecha, snapshot = data.value, desglose = puntos.value; const ranking = await db.getRevisionCQ({ startDate: fecha.slice(0, 8) + '01', endDate: fecha, ranking: '1' }); const doc = await crearInformeGerencialRevision({ fecha, ranking, informe: snapshot, puntos: desglose }); doc.save(`revision-gerencial-${fecha}.pdf`) }
  catch (e) { error.value = e.message || 'No se pudo generar el PDF.' } finally { exportando.value = false }
}
defineExpose({ descargar, exportando, data })
</script>
<style scoped>
.informe{background:#fff;border:1px solid #a8bacd;border-radius:12px;padding:14px;margin-bottom:14px;color:#334155;font-size:13px}.cabecera{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}h2{font-size:17px;color:#1e3a5f;font-weight:700}h3{font-size:15px;font-weight:700;margin:16px 0 6px}h4{font-size:13px;font-weight:700;color:#1e3a5f}button{border:1px solid #64748b;background:#fff;border-radius:6px;padding:7px 11px;font-weight:600;color:#1e3a5f}button:disabled{opacity:.5}.nota{font-size:12px;color:#64748b;margin:6px 0}.error{color:#b91c1c}.alerta{color:#9a3412;font-weight:700}.tabla{overflow:auto;max-height:350px;border:1px solid #e2e8f0;border-radius:8px}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:6px 8px;border-bottom:1px solid #e2e8f0}th{background:#f8fafc;position:sticky;top:0}.sectores{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:8px}.sectores article{border:1px solid #cbd5e1;border-radius:8px;padding:10px}.caso{border-top:1px solid #e2e8f0;margin-top:7px;padding-top:6px}.caso p{margin:3px 0}
.resumen-grid{display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap}.resumen-sector{flex:0 1 376px;max-width:100%;min-width:0}.resumen-articulos{flex:1 1 600px;min-width:0}.tabla-sector{width:100%;max-height:none;overflow-x:hidden}.tabla-sector table{width:100%;table-layout:fixed;font-size:11px}.tabla-sector th,.tabla-sector td{padding:5px 3px;text-align:right;border:1px solid #e2e8f0;overflow-wrap:anywhere}.tabla-sector th{position:static;text-align:center}.tabla-sector td:first-child{text-align:left}.tabla-sector .destacado{font-weight:700;background:#f8fafc}.tabla-sector .meta-cumplida{color:#16803c}.tabla-sector .meta-pendiente{color:#c02626}
.informe,.informe :is(h1,h2,h3,h4,table,th,td,button){font-family:'Segoe UI',sans-serif}.titulo-informe{display:flex;align-items:center;gap:10px;margin:0;color:#1e3a5f;font-size:22px;font-weight:750;line-height:1.25}.titulo-icono{width:27px;height:27px;flex-shrink:0;color:#2563eb}.tabla th,.tabla td{vertical-align:middle;text-align:left;padding-left:8px}.tabla-sector th,.tabla-sector td{vertical-align:middle}.tabla-sector tbody td:not(:first-child){text-align:center;padding-left:3px}.tabla-articulos :is(th,td):nth-child(n+5):nth-child(-n+8),.tabla-articulos td.numerico,.tabla-defectos :is(th,td):not(:first-child){text-align:center;padding-left:8px}.tabla-sector thead th:not(:first-child),.tabla-sector tbody th{text-align:center;padding-left:3px}.tabla-articulos tfoot{font-weight:700;background:#f1f5f9}.tabla-articulos tfoot th{position:static}
.tabla-sector .puntos-celda{background:#dbeafe;color:#1e3a5f}
.fecha-titulo{margin:0 0 0 auto;white-space:nowrap;color:#475569;font-size:15px;font-weight:600}
.fecha-titulo strong{font-weight:700}
.tabla-articulos{max-height:none}
.informe{border-color:#e2e8f0;border-radius:6px;padding:14px 16px;box-shadow:0 1px 2px rgb(15 23 42 / 5%)}.cabecera{padding-bottom:10px;border-bottom:1px solid #f1f5f9}.titulo-informe{color:#1e293b}.titulo-icono{color:#1d70b8}.tabla{border-color:#e2e8f0;border-radius:6px}.tabla th{background:#f1f5f9;color:#334155}.tabla td,.tabla th{border-bottom-color:#e2e8f0}.tabla tbody tr:nth-child(even){background:#fafbfc}.tabla-sector th,.tabla-sector td{border-color:#e2e8f0}.tabla-sector .destacado,.tabla-articulos tfoot{background:#f1f5f9}.tabla-sector .puntos-celda{background:#dbeafe;color:#1e3a5f}.sectores article{border-color:#e2e8f0;border-radius:6px;background:#fff}.informe button{border-color:#d8dee6;border-radius:3px;color:#334155}.informe button:hover:not(:disabled){background:#f1f5f9;border-color:#94a3b8}
.informe h3{color:#334155;font-size:15px;font-weight:600}.informe h4{color:#475569;font-weight:600}.fecha-titulo{color:#64748b;font-weight:500}.fecha-titulo strong{color:#334155;font-weight:700}.tabla th{color:#475569;font-weight:600}.tabla td{color:#475569;font-weight:400}.tabla-sector .destacado,.tabla-articulos tfoot,.tabla-articulos tfoot td,.tabla-articulos tfoot th{font-weight:600}.tabla-sector .meta-cumplida{color:#16803c}.tabla-sector .meta-pendiente{color:#c02626}.tabla-sector .puntos-celda{color:#1e3a5f}
.informe .titulo-prioridades{color:#1e293b;font-size:22px;font-weight:750;line-height:1.25}
.informe .detalle-otros{padding:2px 6px;color:#1d70b8;font-size:12px;font-weight:600;cursor:pointer}.fila-detalle td{background:#f8fafc}
.cargando{display:flex;align-items:center;justify-content:center;gap:10px;min-height:max(280px,calc(100dvh - 230px));margin:14px 8px 8px;padding:20px;border:1px solid #bfdbfe;border-radius:8px;background:#fff;color:#1e3a5f;font-weight:600;text-align:center}.cargando-icono{width:16px;height:16px;flex-shrink:0;border:2px solid #bfdbfe;border-top-color:#2563eb;border-radius:50%;animation:girar 0.8s linear infinite}@keyframes girar{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.cargando-icono{animation:none}}
</style>
