<template>
  <details class="incidencias">
    <summary>Incidencias de segunda calidad <span>Consultar tramos y trazabilidad</span></summary>
    <div class="contenido">
      <div class="cabecera">
        <p>Registros de segunda para la fecha de revisión y trama seleccionadas. Cada fila es un tramo; un empalme no demuestra continuidad.</p>
        <button type="button" :disabled="!fecha || loading" @click="consultar">{{ loading ? 'Consultando…' : 'Consultar incidencias' }}</button>
      </div>
      <form class="busqueda" @submit.prevent="verPartida(partidaBuscada.trim())">
        <label for="incidencias-partida">Consultar partida</label>
        <input id="incidencias-partida" v-model="partidaBuscada" placeholder="Ej. 0-5642.07" autocomplete="off" />
        <button type="submit" :disabled="!partidaBuscada.trim() || loadingDetalle">{{ loadingDetalle ? 'Consultando…' : 'Ver partida' }}</button>
      </form>
      <p class="aviso">Los tramos de 40 m o más requieren muestras de inicio y final si la falla es continua. La posición y los turnos deben verificarse. Los registros sin fecha de revisión o con formato no reconocido no aparecen en la consulta diaria.</p>
      <p class="nota">Vista inicial para revisión. No sustituye el mapa técnico ni el informe de incidencias.</p>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <template v-if="consultado">
        <p class="resumen">{{ registros.length }} registros · Fecha de revisión {{ fecha }} · {{ tramas }}</p>
        <div v-if="afectacion" class="afectacion" aria-label="Resumen de afectación">
          <p><strong>{{ afectacion.candidatos }} registros de 40 m o más</strong> · Continuidad sin verificar.</p>
          <p>Longitudes registradas en candidatos: <strong>{{ metros(afectacion.sumaLongitudesCandidatas) }}</strong>. Esta suma no representa metros únicos afectados ni una falla continua.</p>
          <p>Metros únicos afectados: <strong>no disponibles</strong>. Faltan posiciones físicas verificadas y cobertura completa.</p>
          <p>Una falla continua repartida en registros menores de 40 m puede no aparecer como candidata.</p>
          <p v-if="afectacion.sumaLongitudesCandidatas == null">La suma requiere revisar metrajes, identificadores o posibles duplicados.</p>
        </div>
        <div class="acciones-informe">
          <button type="button" :disabled="exportando" @click="descargarInforme">{{ exportando ? 'Generando PDF…' : 'Descargar informe diario PDF' }}</button>
          <button type="button" @click="descargarDetalleCsv">Descargar detalle CSV</button>
        </div>
        <p class="nota">Informe preliminar de dos páginas. El CSV conserva todos los registros consultados.</p>
        <p v-if="registros.some(row => row.posibleDuplicado)" class="aviso">Hay registros con los mismos datos visibles. Se muestran todos y requieren revisión antes de sumarlos.</p>
        <p v-if="!registros.length">No hay registros de segunda para esta selección.</p>
        <div v-else class="tabla-scroll">
          <table>
            <thead><tr><th>Telar</th><th>Partida</th><th>Artículo</th><th>Pieza / etiqueta</th><th>Hora</th><th>Defecto</th><th>Metros</th><th>Acción</th><th><span class="sr-only">Detalle</span></th></tr></thead>
            <tbody>
              <tr v-for="(row, index) in registros" :key="index">
                <td>{{ row.telar || '—' }}</td><td>{{ row.partida || '—' }}</td>
                <td>{{ row.articulo || '—' }}<small>{{ row.nombre }}</small></td><td>{{ row.pieza || '—' }}<small>{{ row.etiqueta || '—' }}</small></td><td>{{ row.hora || '—' }}</td>
                <td>{{ row.codigo || '—' }} · {{ row.defecto || 'Sin descripción' }}<small v-if="row.posibleDuplicado">Posible duplicado</small></td><td>{{ metros(row.metros) }}</td>
                <td><strong v-if="row.requiereMuestras === true" class="alerta">≥ 40 m · verificar continuidad y muestras</strong><span v-else-if="row.requiereMuestras === false">Registrado</span><span v-else>Metraje inválido</span></td>
                <td><button type="button" :disabled="!row.partida || loadingDetalle" @click="verPartida(row.partida)">Ver partida</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <section v-if="detalle" class="detalle" aria-label="Detalle de partida">
        <div class="detalle-cabecera"><h3>Partida {{ detalle.partida }}</h3><div class="acciones-informe"><button type="button" :disabled="exportando" @click="descargarFicha">Descargar ficha técnica PDF</button><button type="button" @click="detalle = null">Cerrar detalle</button></div></div>
        <p class="aviso"><strong>Trazabilidad no válida.</strong> {{ detalle.trazabilidad.motivos.join(' ') }} Se conserva el aviso y la solicitud de muestras cuando corresponda.</p>
        <p>Ficha actual: encogimiento {{ detalle.ficha.encogimientoActual == null ? 'no disponible o ambiguo' : detalle.ficha.encogimientoActual + ' %' }}. Su vigencia histórica no está confirmada.</p>
        <p class="resumen">{{ detalle.calidad.length }} registros de calidad de toda la partida · {{ detalle.turnos.length }} registros de Tejeduría</p>
        <p v-if="detalle.afectacion" class="nota">{{ detalle.afectacion.candidatos }} registros de 40 m o más en la partida. Continuidad y metros únicos afectados pendientes de verificar.</p>
        <template v-if="detalle.motivosSegunda?.length">
          <h4>Motivos registrados de segunda</h4>
          <p class="nota">Los registros agrupados no demuestran una única falla ni continuidad física. El detalle de cada tramo se conserva abajo.</p>
          <div class="tabla-scroll"><table><thead><tr><th>Sector</th><th>Motivo</th><th>Registros</th><th>Etiquetas</th><th>Longitud registrada</th><th>Verificación</th></tr></thead>
            <tbody><tr v-for="motivo in detalle.motivosSegunda" :key="`${motivo.sector}|${motivo.codigo}|${motivo.defecto}`"><td>{{ motivo.sector || 'Sin sector' }}</td><td>{{ motivo.codigo }} · {{ motivo.defecto }}</td><td>{{ motivo.registros }}</td><td>{{ motivo.etiquetas }}</td><td>{{ metros(motivo.longitudRegistrada) }}</td><td>{{ motivo.requiereConciliacion ? 'Revisar datos o duplicados' : `${motivo.candidatos} de 40 m o más · continuidad sin verificar` }}</td></tr></tbody>
          </table></div>
        </template>
        <h4>Tramos de la partida</h4>
        <p class="nota">Las horas y el orden mostrado no demuestran la ubicación física ni la continuidad.</p>
        <div class="tabla-scroll"><table><thead><tr><th>Fecha revisión</th><th>Hora</th><th>Etiqueta</th><th>Calidad</th><th>Defecto</th><th>Metros</th></tr></thead>
          <tbody><tr v-for="(row, index) in detalle.calidad" :key="index"><td>{{ row.fechaRevision || '—' }}</td><td>{{ row.hora || '—' }}</td><td>{{ row.etiqueta || '—' }}</td><td>{{ row.calidad || '—' }}</td><td>{{ row.codigo || '—' }} · {{ row.defecto || '—' }}</td><td>{{ metros(row.metros) }}</td></tr></tbody>
        </table></div>
        <h4>Producción por turno</h4>
        <p class="nota">El metraje ajustado proviene de producción. La estimación usa la ficha actual y no confirma su vigencia histórica.</p>
        <div class="tabla-scroll"><table><thead><tr><th>Fecha base</th><th>Turno</th><th>Telar</th><th>Crudos</th><th>Ajustados registrados</th><th>Estimados con ficha actual</th></tr></thead>
          <tbody><tr v-for="(row, index) in detalle.turnos" :key="index"><td>{{ row.fecha || '—' }}</td><td>{{ row.turno || '—' }}</td><td>{{ row.maquina || '—' }}</td><td>{{ metros(row.metros) }}</td><td>{{ metros(row.metrosAjustadosRegistrados) }}</td><td>{{ metros(row.metrosEstimadosFichaActual) }}</td></tr></tbody>
        </table></div>
        <p v-if="!detalle.turnos.length">No hay registros de Tejeduría para esta clave.</p>
      </section>
    </div>
  </details>
</template>

<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import { useDatabase } from '@/composables/useDatabase'
import { crearInformeDiarioRevision, crearFichaTecnicaRevision, incidenciasCsv } from '@/utils/informeRevisionPdf'
const props = defineProps({ fecha: { type: String, default: '' }, tramas: { type: String, default: 'Todas' } })
const registros = ref([]), consultado = ref(false), loading = ref(false), loadingDetalle = ref(false), detalle = ref(null), error = ref('')
const resumen = ref(null)
const afectacion = ref(null)
const partidaBuscada = ref('')
const exportando = ref(false)
const db = useDatabase()
const base = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')
let controller
function cancelar() { controller?.abort(); controller = undefined; loading.value = false; loadingDetalle.value = false }
watch(() => [props.fecha, props.tramas], () => { cancelar(); registros.value = []; resumen.value = null; afectacion.value = null; consultado.value = false; detalle.value = null; error.value = '' })
onBeforeUnmount(cancelar)
const metros = n => typeof n === 'number' && Number.isFinite(n) ? `${n.toLocaleString('es-AR', { maximumFractionDigits: 2 })} m` : '—'
async function pedir(url, callback, flag) {
  cancelar()
  const actual = new AbortController(); controller = actual; flag.value = true; error.value = ''
  try {
    const res = await fetch(url, { signal: actual.signal })
    if (!res.ok) throw new Error('No se pudo consultar la información. Intenta nuevamente.')
    const data = await res.json()
    if (controller === actual) callback(data)
  } catch (e) { if (e.name !== 'AbortError' && controller === actual) error.value = 'No se pudo consultar la información. Intenta nuevamente.' }
  finally { if (controller === actual) { flag.value = false; controller = undefined } }
}
function consultar() {
  detalle.value = null; resumen.value = null; afectacion.value = null; consultado.value = false
  const params = new URLSearchParams({ fecha: props.fecha, tramas: props.tramas })
  pedir(`${base}/api/produccion/revision/incidencias?${params}`, data => { registros.value = data.registros; resumen.value = data.resumen; afectacion.value = data.afectacion; consultado.value = true }, loading)
}
function verPartida(partida) {
  detalle.value = null
  pedir(`${base}/api/produccion/revision/partidas/${encodeURIComponent(partida)}`, data => { detalle.value = data }, loadingDetalle)
}
async function descargarInforme() {
  exportando.value = true; error.value = ''
  try {
    const fecha = props.fecha, tramas = props.tramas, snapshot = registros.value.map(row => ({ ...row })), resumenSnapshot = resumen.value ? { ...resumen.value } : null, afectacionSnapshot = afectacion.value ? { ...afectacion.value } : null
    const ranking = await db.getRevisionCQ({ startDate: fecha.slice(0, 8) + '01', endDate: fecha, ranking: '1' })
    const doc = await crearInformeDiarioRevision({ fecha, ranking, incidencias: snapshot, resumen: resumenSnapshot, afectacion: afectacionSnapshot, tramas })
    doc.save(`revision-diaria-${fecha}.pdf`)
  } catch (e) { error.value = e.message || 'No se pudo generar el informe.' }
  finally { exportando.value = false }
}
async function descargarFicha() {
  exportando.value = true; error.value = ''
  try { const seleccion = detalle.value; const doc = await crearFichaTecnicaRevision(seleccion); doc.save(`revision-ficha-${seleccion.partida}.pdf`) }
  catch (e) { error.value = e.message || 'No se pudo generar la ficha.' }
  finally { exportando.value = false }
}
function descargarDetalleCsv() {
  const url = URL.createObjectURL(new Blob([incidenciasCsv(registros.value)], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = `revision-incidencias-${props.fecha}.csv`; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<style scoped>
.incidencias{border:1px solid #cbd5e1;border-radius:12px;background:#fff;margin-bottom:14px;color:#334155;font-size:13px}
summary{cursor:pointer;display:flex;align-items:center;gap:12px;padding:11px 14px;font-weight:700;color:#1e3a5f;list-style:revert}
summary span{font-weight:400;color:#64748b;font-size:12px}.contenido{padding:0 14px 14px}.cabecera,.detalle-cabecera{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}
button{background:#fff;border:1px solid #94a3b8;border-radius:6px;padding:6px 10px;color:#1e3a5f;font-weight:600}button:hover{background:#f1f5f9}button:disabled{opacity:.5;cursor:wait}
.busqueda{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0}.busqueda label{font-weight:600}.busqueda input{border:1px solid #94a3b8;border-radius:6px;padding:6px 9px;max-width:180px}
.afectacion{border:1px solid #cbd5e1;background:#f8fafc;border-radius:8px;padding:8px 11px;margin:10px 0}.afectacion p{margin:3px 0}
.acciones-informe{display:flex;gap:8px;flex-wrap:wrap}
.aviso{background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:9px 11px;color:#713f12}.error{color:#b91c1c}.resumen,.nota{color:#64748b;font-size:12px}.tabla-scroll{overflow:auto;max-height:320px;border:1px solid #e2e8f0;border-radius:8px}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:7px 9px;border-bottom:1px solid #e2e8f0;vertical-align:top}th{background:#f8fafc;position:sticky;top:0;white-space:nowrap}small{display:block;color:#64748b}.alerta{color:#9a3412}.detalle{margin-top:14px;border-top:1px solid #e2e8f0;padding-top:12px}h3{font-size:16px;font-weight:700}h4{font-weight:700;margin:14px 0 6px}
@media(max-width:640px){summary{align-items:flex-start;flex-direction:column;gap:2px}.cabecera button{width:100%}}
</style>
