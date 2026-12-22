<template>
  <section class="informe" aria-label="Informe gerencial de revisión" :aria-busy="loading">
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button v-if="error && !data" type="button" :disabled="loading" @click="consultar">Reintentar</button>
    <div v-if="loading" class="cargando" role="status" aria-live="polite"><span class="cargando-icono" aria-hidden="true"></span><span>Cargando información del informe para el {{ fechaVisible }}…</span></div>
    <template v-if="data">
      <div class="resumen-grid">
        <section class="resumen-sector" aria-label="Metros por Sector">
          <CalidadSectoresTabla :key="fecha" :fecha-panel="fecha" solo-panel />
        </section>
        <div class="resumen-derecha">
        <section class="resumen-articulos" aria-label="Artículos revisados">
          <div class="cabecera-articulos"><span>Artículos revisados</span><button type="button" class="boton-copiar" aria-label="Copiar Artículos revisados como imagen" v-tippy="{ content: 'Copiar artículos revisados como imagen', placement: 'bottom' }" data-export-ignore @click="copiarArticulos"><DocumentDuplicateIcon aria-hidden="true" /></button></div>
          <div class="tabla tabla-articulos"><table><thead><tr><th>Artículo</th><th>Color</th><th>Nombre</th><th>Trama</th><th>Total</th><th>Primera</th><th>1era %</th><th>Pts/100 m²</th><th>Observaciones</th></tr></thead><tbody id="detalle-otros-articulos">
            <tr v-for="a in articulosVisibles" :key="a.articulo"><td>{{ codigoArticulo(a.articulo) }}</td><td :class="{ numerico: /^\d+$/.test(colorArticulo(a.articulo)) }">{{ colorArticulo(a.articulo) }}</td><td>{{ a.nombre || '—' }}</td><td>{{ a.trama || '—' }}</td><td>{{ n(metrosTotales(a)) }}</td><td>{{ n(a.primera) }}</td><td>{{ decimal(a.primeraPct, 1) }}</td><td>{{ n(a.pts100) }}</td><td class="observaciones">{{ observacionPiezas(a.piezasSinPuntos) }}</td></tr>
            <tr v-if="otros"><td>Otros</td><td>—</td><td><button class="detalle-otros" type="button" :aria-expanded="mostrarOtros" aria-controls="detalle-otros-articulos" @click="mostrarOtros = !mostrarOtros">{{ mostrarOtros ? 'Ocultar' : 'Ver' }} {{ otrosArticulos.length }} variantes</button></td><td>—</td><td>{{ n(otros.total) }}</td><td>{{ n(otros.primera) }}</td><td>{{ decimal(otros.primeraPct, 1) }}</td><td>{{ n(otros.pts100) }}</td><td>{{ observacionPiezas(otros.piezasSinPuntos) }}</td></tr>
            <tr v-for="a in mostrarOtros ? otrosArticulos : []" :key="`detalle-${a.articulo}`" class="fila-detalle"><td>{{ codigoArticulo(a.articulo) }}</td><td :class="{ numerico: /^\d+$/.test(colorArticulo(a.articulo)) }">{{ colorArticulo(a.articulo) }}</td><td>{{ a.nombre || '—' }}</td><td>{{ a.trama || '—' }}</td><td>{{ n(metrosTotales(a)) }}</td><td>{{ n(a.primera) }}</td><td>{{ decimal(a.primeraPct, 1) }}</td><td>{{ n(a.pts100) }}</td><td>{{ observacionPiezas(a.piezasSinPuntos) }}</td></tr>
          </tbody><tfoot v-if="data.totalArticulos"><tr><th>Total</th><td></td><td>{{ data.totalArticulos.cantidadArticulos }} {{ data.totalArticulos.cantidadArticulos === 1 ? 'artículo' : 'artículos' }} <small v-if="data.totalArticulos.variantes !== data.totalArticulos.cantidadArticulos">({{ data.totalArticulos.variantes }} variantes)</small></td><td></td><td>{{ n(metrosTotales(data.totalArticulos)) }}</td><td>{{ n(data.totalArticulos.primera) }}</td><td>{{ decimal(data.totalArticulos.primeraPct, 1) }}</td><td>{{ n(data.totalArticulos.pts100) }}</td><td class="observaciones">{{ observacionPiezas(data.totalArticulos.piezasSinPuntos) }}</td></tr></tfoot></table><p v-if="!data.articulos.length">Sin artículos para esta selección.</p></div>
        </section>
      <div class="defectos-grid"><section v-for="periodo in periodosDefectos" :key="periodo.key" :aria-label="periodo.titulo" class="defecto-panel"><div class="defecto-cabecera" :class="periodo.key"><h4>Pts/100m² <span>· Defectos 1era</span> <span>· {{ periodo.key === 'dia' ? 'Día' : 'Acumulado' }} · <strong>{{ periodo.titulo.split(' · ')[1] }}</strong></span></h4><div class="acciones-defectos"><button v-if="periodo.resumen.otros" type="button" class="detalle-otros" :aria-expanded="verDefectos[periodo.key]" @click="verDefectos[periodo.key] = !verDefectos[periodo.key]">{{ verDefectos[periodo.key] ? '▲ Top 80%' : `▼ Todos (${periodo.datos.rows.length})` }}</button><button v-if="periodo.datos?.rows?.length" type="button" class="boton-copiar" :aria-label="`Copiar puntos ${periodo.titulo} como imagen`" v-tippy="{ content: `Copiar puntos ${periodo.titulo} como imagen`, placement: 'bottom' }" @click="copiarPuntos(periodo)"><DocumentDuplicateIcon aria-hidden="true" /></button></div></div><p v-if="!periodo.datos">Desglose no disponible.</p><p v-else-if="!periodo.datos.rows.length">Sin puntos registrados para la selección.</p><div v-else class="tabla tabla-defectos"><table><thead><tr><th>COD</th><th>SEC</th><th>DEFECTO</th><th>PTS/100M²</th><th>TOTAL</th><th>%</th></tr></thead><tbody><tr v-for="p in periodo.filas" :key="p.cod_def + p.desc_defeito" :class="{ 'defecto-otros': p.isOtros }"><td>{{ p.cod_def }}</td><td :class="`sector-${defectoSector(p.cod_def).toLowerCase()}`">{{ p.isOtros ? '—' : defectoSector(p.cod_def) }}</td><td>{{ p.desc_defeito }}</td><td>{{ decimal(p.pts_100m2, 2) }}</td><td>{{ n(p.pts_totales) }}</td><td>{{ decimal(p.porcentaje, 2) }}%</td></tr></tbody><tfoot><tr><td></td><td></td><th>Total</th><td>{{ decimal(periodo.datos.total?.pts_100m2, 2) }}</td><td>{{ n(periodo.datos.total?.pts_totales) }}</td><td>100,00%</td></tr></tfoot></table></div></section></div>
        </div>
      </div>
      <h3 class="titulo-prioridades">Prioridades por sector</h3>
      <div class="sectores"><article v-for="s in sectores" :key="s.nombre"><h4>{{ s.nombre }}</h4><p v-if="!s.casos.length">Sin registros de segunda en la selección.</p><div v-for="p in s.casos" :key="p.codigo + p.defecto" class="caso"><strong>{{ p.codigo }} · {{ p.defecto }}</strong><p>{{ m(p.metros) }} registrados · {{ p.registros }} registros</p><p v-if="p.candidatos" class="alerta">{{ p.candidatos }} tramos ≥ 40 m · verificar continuidad y muestras</p><p v-if="s.nombre === 'Tejeduría' && p.telares.length">{{ telar(p).label }} · {{ telar(p).diasAnteriores }} días con igual código en los 30 días anteriores</p><p v-if="p.tramas.length">{{ p.tramas.map(t => `${t.trama}: ${n(t.porcentaje)} %`).join(' · ') }} del metraje revisado por trama</p></div></article></div>
      <p class="nota">El desglose usa ancho de revisión y puede diferir de los puntos por artículo con ficha. Las asociaciones no demuestran causa ni continuidad. Para consultar partidas y fichas técnicas, abre <router-link to="/revision-cq">Metros por Revisor · Incidencias</router-link>.</p>
    </template>
  </section>
</template>
<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { DocumentDuplicateIcon } from '@heroicons/vue/24/outline'
import Swal from 'sweetalert2'
import { copiarArticulosImagen } from '@/utils/copiarArticulosImagen'
import { copyDefectosTable } from '@/utils/copiarDefectosImagen'
import CalidadSectoresTabla from './CalidadSectoresTabla.vue'
import { crearInformeGerencialRevision } from '@/utils/informeRevisionPdf'
import { paretoRows, defectoSector } from '@/utils/defectosPareto'
const props = defineProps({ fecha: { type: String, default: '' }, tramas: { type: String, default: 'Todas' } })
const data = ref(null), puntos = ref(null), puntosMes = ref(null), error = ref(''), loading = ref(false), exportando = ref(false), mostrarOtros = ref(false), verDefectos = ref({ dia: false, mes: false })
const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 1500, timerProgressBar: true, didOpen: toast => { toast.onmouseenter = Swal.stopTimer; toast.onmouseleave = Swal.resumeTimer } })
const base = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')
let controller
function reset() { controller?.abort(); controller = null; data.value = null; puntos.value = null; puntosMes.value = null; mostrarOtros.value = false; verDefectos.value = { dia: false, mes: false }; error.value = ''; loading.value = false }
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
const decimal = (x, digits) => valor(x) === null ? '—' : valor(x).toLocaleString('es-AR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const fechaVisible = computed(() => props.fecha ? props.fecha.split('-').reverse().join('/') : 'Fecha')
const periodosDefectos = computed(() => [
  { key: 'dia', titulo: `Día · ${fechaVisible.value}`, datos: puntos.value },
  { key: 'mes', titulo: `Acumulado · 01/${props.fecha.slice(5, 7)}/${props.fecha.slice(0, 4)}–${fechaVisible.value}`, datos: puntosMes.value },
].map(periodo => {
  const datos = periodo.datos, rows = datos?.rows || [], resumen = paretoRows(rows, datos?.total?.pts_totales || 0, datos?.total?.area_m2 || 0, 6)
  return { ...periodo, resumen, filas: verDefectos.value[periodo.key] ? rows : [...resumen.visible, ...(resumen.otros ? [resumen.otros] : [])] }
}))
const telar = p => p.telares[0]
const sectores = computed(() => [ ['Hilandería','HILANDERIA'], ['Índigo','INDIGO'], ['Tejeduría','TEJEDURIA'], ['Acabamento','ACABAMENTO'], ['Otros / por verificar',null] ].map(([nombre, code]) => ({ nombre, casos: (data.value?.prioridades || []).filter(p => code ? p.sector === code : !['HILANDERIA','INDIGO','TEJEDURIA','ACABAMENTO'].includes(p.sector)).slice(0, 2) })).filter(s => s.casos.length || s.nombre !== 'Otros / por verificar'))
async function consultar() {
  reset(); const current = new AbortController(); controller = current; loading.value = true
  const q = new URLSearchParams({ fecha: props.fecha, tramas: props.tramas })
  const p = new URLSearchParams({ date: props.fecha, mode: 'day', trama: props.tramas })
  const pMes = new URLSearchParams({ date: props.fecha, mode: 'month', trama: props.tramas })
  try {
    const optional = async url => { try { const res = await fetch(url, { signal: current.signal }); return res.ok ? await res.json() : null } catch (e) { if (e.name === 'AbortError') throw e; return null } }
    const [report, detail, detailMes] = await Promise.all([fetch(`${base}/api/produccion/revision/informe-gerencial?${q}`, { signal: current.signal }), optional(`${base}/api/calidad/defectos-por-tipo?${p}`), optional(`${base}/api/calidad/defectos-por-tipo?${pMes}`)])
    if (!report.ok) throw new Error('No se pudo consultar el informe gerencial.')
    const result = await report.json()
    if (controller === current) { data.value = result; puntos.value = detail; puntosMes.value = detailMes }
  } catch (e) { if (e.name !== 'AbortError' && controller === current) error.value = e.message || 'No se pudo consultar el informe.' }
  finally { if (controller === current) { loading.value = false; controller = null } }
}
async function copiarArticulos() {
  try {
    const fila = a => [codigoArticulo(a.articulo), colorArticulo(a.articulo), a.nombre || '—', a.trama || '—', n(metrosTotales(a)), n(a.primera), decimal(a.primeraPct, 1), n(a.pts100), observacionPiezas(a.piezasSinPuntos)]
    const filas = articulosVisibles.value.map(fila)
    if (otros.value) {
      const o = otros.value
      filas.push(['Otros', '—', `${otrosArticulos.value.length} variantes`, '—', n(o.total), n(o.primera), decimal(o.primeraPct, 1), n(o.pts100), observacionPiezas(o.piezasSinPuntos)])
      if (mostrarOtros.value) filas.push(...otrosArticulos.value.map(fila))
    }
    const t = data.value.totalArticulos
    const total = t ? ['Total', '', `${t.cantidadArticulos} ${t.cantidadArticulos === 1 ? 'artículo' : 'artículos'}`, '', n(metrosTotales(t)), n(t.primera), decimal(t.primeraPct, 1), n(t.pts100), observacionPiezas(t.piezasSinPuntos)] : null
    const message = await copiarArticulosImagen({ fecha: fechaVisible.value, filas, total }, `articulos-revisados-${props.fecha}.png`)
    Toast.fire({ icon: message.startsWith('No se pudo') ? 'info' : 'success', title: message })
  } catch (err) { Toast.fire({ icon: 'error', title: 'Error al copiar imagen', text: err.message }) }
}
function copiarPuntos(periodo) {
  const resumen = verDefectos.value[periodo.key] ? { visible: periodo.filas, otros: null } : periodo.resumen
  return copyDefectosTable(resumen, periodo.datos.total, periodo.titulo, `defectos-${periodo.key}`, props.fecha, Toast)
}
async function descargar() {
  exportando.value = true; error.value = ''
  try { const fecha = props.fecha, snapshot = data.value, desglose = puntos.value, acumulado = puntosMes.value; const doc = await crearInformeGerencialRevision({ fecha, informe: snapshot, puntos: desglose, puntosMes: acumulado }); doc.save(`revision-gerencial-${fecha}.pdf`) }
  catch (e) { error.value = e.message || 'No se pudo generar el PDF.' } finally { exportando.value = false }
}
defineExpose({ descargar, exportando, data })
</script>
<style scoped>
.informe{background:#fff;border:1px solid #a8bacd;border-radius:12px;padding:14px;margin-bottom:14px;color:#334155;font-size:13px}h2{font-size:17px;color:#1e3a5f;font-weight:700}h3{font-size:15px;font-weight:700;margin:16px 0 6px}h4{font-size:13px;font-weight:700;color:#1e3a5f}button{border:1px solid #64748b;background:#fff;border-radius:6px;padding:7px 11px;font-weight:600;color:#1e3a5f}button:disabled{opacity:.5}.nota{font-size:12px;color:#64748b;margin:6px 0}.error{color:#b91c1c}.alerta{color:#9a3412;font-weight:700}.tabla{overflow:auto;max-height:350px;border:1px solid #e2e8f0;border-radius:8px}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:6px 8px;border-bottom:1px solid #e2e8f0}th{background:#f8fafc;position:sticky;top:0}.sectores{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:8px}.sectores article{border:1px solid #cbd5e1;border-radius:8px;padding:10px}.caso{border-top:1px solid #e2e8f0;margin-top:7px;padding-top:6px}.caso p{margin:3px 0}
.resumen-grid{display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap}.resumen-sector{flex:0 1 376px;max-width:100%;min-width:0}.resumen-articulos{flex:1 1 600px;min-width:0}.tabla-sector{width:100%;max-height:none;overflow-x:hidden}.tabla-sector table{width:100%;table-layout:fixed;font-size:11px}.tabla-sector th,.tabla-sector td{padding:5px 3px;text-align:right;border:1px solid #e2e8f0;overflow-wrap:anywhere}.tabla-sector th{position:static;text-align:center}.tabla-sector td:first-child{text-align:left}.tabla-sector .destacado{font-weight:700;background:#f8fafc}.tabla-sector .meta-cumplida{color:#16803c}.tabla-sector .meta-pendiente{color:#c02626}
.informe,.informe :is(h1,h2,h3,h4,table,th,td,button){font-family:'Segoe UI',sans-serif}.tabla th,.tabla td{vertical-align:middle;text-align:left;padding-left:8px}.tabla-sector th,.tabla-sector td{vertical-align:middle}.tabla-sector tbody td:not(:first-child){text-align:center;padding-left:3px}.tabla-articulos :is(th,td):nth-child(n+5):nth-child(-n+8),.tabla-articulos td.numerico,.tabla-defectos :is(th,td):not(:first-child){text-align:center;padding-left:8px}.tabla-sector thead th:not(:first-child),.tabla-sector tbody th{text-align:center;padding-left:3px}.tabla-articulos tfoot{font-weight:700;background:#f1f5f9}.tabla-articulos tfoot th{position:static}
.tabla-sector .puntos-celda{background:#dbeafe;color:#1e3a5f}


.tabla-articulos{max-height:none}
.informe{border-color:#e2e8f0;border-radius:6px;padding:14px 16px;box-shadow:0 1px 2px rgb(15 23 42 / 5%)}.tabla{border-color:#e2e8f0;border-radius:6px}.tabla th{background:#f1f5f9;color:#334155}.tabla td,.tabla th{border-bottom-color:#e2e8f0}.tabla tbody tr:nth-child(even){background:#fafbfc}.tabla-sector th,.tabla-sector td{border-color:#e2e8f0}.tabla-sector .destacado,.tabla-articulos tfoot{background:#f1f5f9}.tabla-sector .puntos-celda{background:#dbeafe;color:#1e3a5f}.sectores article{border-color:#e2e8f0;border-radius:6px;background:#fff}.informe button{border-color:#d8dee6;border-radius:3px;color:#334155}.informe button:hover:not(:disabled){background:#f1f5f9;border-color:#94a3b8}
.informe h3{color:#334155;font-size:15px;font-weight:600}.informe h4{color:#475569;font-weight:600}.tabla th{color:#475569;font-weight:600}.tabla td{color:#475569;font-weight:400}.tabla-sector .destacado,.tabla-articulos tfoot,.tabla-articulos tfoot td,.tabla-articulos tfoot th{font-weight:600}.tabla-sector .meta-cumplida{color:#16803c}.tabla-sector .meta-pendiente{color:#c02626}.tabla-sector .puntos-celda{color:#1e3a5f}
.informe .titulo-prioridades{color:#1e293b;font-size:22px;font-weight:750;line-height:1.25}
.informe .detalle-otros{padding:2px 6px;color:#1d70b8;font-size:12px;font-weight:600;cursor:pointer}.fila-detalle td{background:#f8fafc}
.defectos-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.defectos-grid h4{margin:6px 0}.defectos-grid .tabla{max-height:none}.defectos-grid .detalle-otros{margin-top:6px}@media(max-width:760px){.defectos-grid{grid-template-columns:1fr}}
.defecto-panel{min-width:0;border:1px solid #e2e8f0;border-radius:4px;overflow:hidden;box-shadow:0 1px 2px rgb(15 23 42 / 8%)}.defecto-cabecera{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:3px 8px;background:#f3f4f6;border-bottom:1px solid #e2e8f0}.defecto-cabecera.dia{background:#eff6ff;border-color:#bfdbfe}.defecto-cabecera h4{margin:0;font-size:12px;font-weight:700}.defecto-cabecera h4 span{font-weight:400;color:#64748b}.defectos-grid .detalle-otros{margin:0;font-size:10px}.defectos-grid .tabla{border:0;border-radius:0}.tabla-defectos table{font-size:11px}.tabla-defectos th,.tabla-defectos td{padding:3px 6px;border:1px solid #e2e8f0}.tabla-defectos :is(th,td):nth-child(3){text-align:left}.tabla-defectos :is(th,td):not(:nth-child(3)){text-align:center}.tabla-defectos tbody td:nth-child(2){font-weight:600}.tabla-defectos tbody td.sector-indi{color:#2563eb}.tabla-defectos tbody td.sector-hila{color:#9333ea}.tabla-defectos tbody td.sector-teje{color:#15803d}.tabla-defectos tbody td.sector-acab{color:#ea580c}.tabla-defectos tbody tr.defecto-otros,.tabla-defectos tbody tr.defecto-otros td{background:#fffbeb;color:#b45309;font-style:italic}.tabla-defectos tfoot{background:#f1f5f9;font-weight:600}.resumen-grid .tabla-articulos th,.resumen-grid .tabla-articulos td{padding-top:4px;padding-bottom:4px}.informe h3{margin-top:10px;margin-bottom:5px}
.resumen-grid{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:16px;align-items:start}.resumen-sector{min-width:0;max-width:100%;overflow:auto}.resumen-derecha{min-width:0}.resumen-articulos{min-width:0}@media(max-width:1000px){.resumen-grid{grid-template-columns:minmax(0,1fr)}}
.resumen-articulos,.resumen-puntos{border:1px solid #e2e8f0;border-radius:4px;overflow:hidden;box-shadow:0 1px 2px rgb(15 23 42 / 8%)}.resumen-puntos{margin-top:10px}.resumen-puntos .defectos-grid{padding:8px}.cabecera-articulos{display:flex;align-items:center;justify-content:space-between;min-height:44px;box-sizing:border-box;padding:6px 8px;background:#f3f4f6;border-bottom:1px solid #e2e8f0;color:#334155;font-size:12px;font-weight:600}.resumen-articulos .tabla-articulos{border:0;border-radius:0}
.informe .tabla,.informe .resumen-articulos,.informe .resumen-puntos,.informe .defecto-panel,.resumen-sector :deep(.quality-card){border-radius:0}.resumen-articulos .tabla-articulos{border:0;border-top:1px solid #cbd5e1;background:#f8fafc}
.resumen-articulos .cabecera-articulos{background:#fff;border-bottom:0;color:#475569;font-size:12px;font-weight:700}
.resumen-derecha .defectos-grid{margin-top:10px;gap:4px}.resumen-derecha .defecto-panel{border:1px solid #e2e8f0;box-shadow:none}
.cargando{display:flex;align-items:center;justify-content:center;gap:10px;min-height:max(280px,calc(100dvh - 230px));margin:14px 8px 8px;padding:20px;border:1px solid #bfdbfe;border-radius:8px;background:#fff;color:#1e3a5f;font-weight:600;text-align:center}.cargando-icono{width:16px;height:16px;flex-shrink:0;border:2px solid #bfdbfe;border-top-color:#2563eb;border-radius:50%;animation:girar 0.8s linear infinite}@keyframes girar{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.cargando-icono{animation:none}}
.acciones-defectos{display:flex;align-items:center;gap:6px}.informe .boton-copiar{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;background:transparent;color:#64748b;cursor:pointer}.informe .boton-copiar:hover{background:#e2e8f0;color:#334155}.boton-copiar svg{width:16px;height:16px}.defecto-cabecera .boton-copiar{width:24px;height:24px}.defecto-cabecera .boton-copiar svg{width:14px;height:14px}
.defecto-cabecera h4 strong{font-weight:700}
.defecto-cabecera.dia,.defecto-cabecera.mes{background:#fff;border-color:#bfdbfe}
.defecto-cabecera{min-height:44px;box-sizing:border-box}
</style>
