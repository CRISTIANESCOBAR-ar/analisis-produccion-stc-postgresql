<template>
  <section class="mt-4 rounded-lg border border-gray-200 bg-white p-4 text-sm" aria-label="Resultado de Romaneos/Entregas">
    <h3 class="font-semibold text-gray-800">Romaneos/Entregas</h3>
    <p class="text-xs text-gray-500">Última carga aplicada: {{ lastImport ? new Date(lastImport).toLocaleString('es-AR') : 'Sin carga aplicada' }}</p>
    <p class="mt-2" data-testid="delivery-counts">Nuevos: {{ report.new || 0 }} · Actualizados: {{ report.updated || 0 }} · Sin cambios: {{ report.unchanged || 0 }} · Rechazados: {{ report.rejected || 0 }}</p>
    <p v-if="report.notApplied" class="text-red-700">La carga fue revertida o rechazada. Líneas sin aplicar: {{ report.notApplied }}.</p>
    <p v-if="report.reconciled" class="text-green-700">Conciliado por romaneo y pedido: {{ report.rows?.toLocaleString('es-AR') }} líneas · {{ report.pieces?.toLocaleString('es-AR') }} códigos de pieza · {{ report.meters?.toLocaleString('es-AR', { maximumFractionDigits: 4 }) }} metros de pieza.</p>
    <p v-if="report.csvWarning" class="text-amber-700">{{ report.csvWarning }}</p>
    <details v-if="report.errors?.length" class="mt-2 text-red-700">
      <summary>Errores ({{ report.errors.length }})</summary>
      <p v-for="(error, i) in report.errors.slice(0,100)" :key="i">{{ error.line || error.source_row ? `Fila ${error.line || error.source_row}: ` : '' }}{{ error.message || 'Identidad de pieza en conflicto' }}</p>
    </details>
    <details v-if="report.warnings?.length" class="mt-2 text-amber-800">
      <summary>Diferencias entre total declarado y metros de pieza ({{ report.warnings.length }})</summary>
      <p>Se conservan los valores de origen. El total entregado suma únicamente METROS de pieza.</p>
      <p v-for="(warning, i) in report.warnings.slice(0,100)" :key="i">Romaneo {{ warning.romaneo }}: declarado {{ warning.documentTotal }}, piezas {{ warning.pieceMeters }}.</p>
    </details>
    <p class="mt-2 text-xs text-gray-500">El detalle descargable incluye todas las conciliaciones por romaneo y pedido, errores, advertencias y huella del archivo.</p>
    <button class="mt-2 rounded border border-blue-300 px-3 py-1 text-blue-700" @click="download">Descargar control de carga</button>
  </section>
</template>

<script setup>
const props = defineProps({ report: { type: Object, required: true }, lastImport: { type: String, default: null } })
function download() {
  const url=URL.createObjectURL(new Blob([JSON.stringify(props.report,null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='control-romaneos-entregas.json';a.click();URL.revokeObjectURL(url)
}
</script>
