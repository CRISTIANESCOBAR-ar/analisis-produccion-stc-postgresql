<template>
  <section v-if="report" class="mb-3 rounded-lg border p-3 shrink-0" :class="report.ready ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'" aria-label="Control previo de tejeduría" data-testid="tecelagem-validation">
    <div class="flex flex-wrap justify-between gap-2">
      <strong>{{ report.ready ? 'Tejeduría completa' : 'Importación bloqueada' }} · {{ report.targetDate }}</strong>
      <span class="text-sm">{{ report.completeMachines || 0 }} / {{ report.expectedMachines || 0 }} telares completos</span>
    </div>
    <p class="text-sm">Día anterior · 1.440 min por telar · 480 min por turno A/B/C. Control sobre el CSV que se importará.</p>
    <template v-if="!report.ready">
      <p class="text-sm mt-1">Complete la información en origen, genere nuevamente el archivo y pulse Refrescar. Forzar no omite este control.</p>
      <ul v-if="report.errors?.length" class="text-sm list-disc pl-5 max-h-24 overflow-auto" role="alert">
        <li v-for="(error, index) in report.errors" :key="index">{{ error }}</li>
      </ul>
      <div v-if="report.issues?.length" class="max-h-44 overflow-auto mt-2">
        <table class="w-full text-sm text-left">
          <thead class="sticky top-0 bg-red-100"><tr><th>Filial</th><th>Telar</th><th>Turno</th><th>Estado</th><th>Informados / esperados</th><th>Faltan</th></tr></thead>
          <tbody><tr v-for="issue in report.issues" :key="`${issue.filial}-${issue.machine}-${issue.turn}`">
            <td>{{ issue.filial }}</td><td>{{ issue.machine }}</td><td>{{ issue.turn }}</td><td>{{ labels[issue.status] || issue.status }}</td>
            <td>{{ issue.receivedMinutes }} / {{ issue.expectedMinutes }} min</td><td>{{ issue.missingMinutes }} min</td>
          </tr></tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup>
defineProps({ report: Object })
const labels = { MACHINE_ABSENT: 'Telar ausente', TURN_ABSENT: 'Turno ausente', INCOMPLETE: 'Incompleto', EXCESS: 'Exceso de minutos' }
</script>
