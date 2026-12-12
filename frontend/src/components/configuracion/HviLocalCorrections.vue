<template>
  <div class="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="hvi-local-title">
    <section class="bg-white rounded-xl shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col">
      <header class="p-4 border-b flex justify-between items-center">
        <h2 id="hvi-local-title" class="text-xl font-semibold">Correcciones locales HVI</h2>
        <button type="button" @click="$emit('close')" class="px-3 py-1 border rounded">Cerrar</button>
      </header>
      <div class="p-4 overflow-auto space-y-4">
        <p class="text-sm text-gray-700">El CSV original se conserva. La corrección se usa en el NFE y en los MIST de la misma muestra que todavía tengan el valor original. Una estimación del laboratorista queda identificada como estimación; no equivale a un ensayo recuperado. El aviso de importación sigue revisando los valores originales para solicitar la corrección en origen.</p>
        <p v-if="message" role="status" class="p-3 rounded bg-blue-50 text-blue-900">{{ message }}</p>
        <form @submit.prevent="findSource" class="flex gap-2 items-end">
          <label class="text-sm">ID del ingreso NFE<input v-model="sampleId" required class="block border p-2 rounded" autocomplete="off"></label>
          <button :disabled="busy" class="bg-blue-700 text-white rounded px-4 py-2">Buscar NFE original</button>
        </form>
        <form v-if="source" @submit.prevent="save" class="border rounded p-3 space-y-3">
          <p class="text-sm font-semibold">ID {{ source.ID }} · {{ source.DATA_MOVIMENTO }} · {{ source.PRODUTOR }} · Lote MP {{ source.LOTE }}</p>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label class="text-sm">Variable<select v-model="form.variable" class="block w-full border rounded p-2"><option v-for="field in fields" :key="field" :value="field">{{ field === 'PLUS_B' ? '+b' : field }}</option></select></label>
            <label class="text-sm">Valor original del CSV<input :value="source[form.variable] || '(vacío)'" readonly class="block w-full border rounded p-2 bg-gray-100"></label>
            <label class="text-sm">Valor propuesto<input v-model="form.correctedValue" required placeholder="Coma decimal, por ejemplo 0,80" class="block w-full border rounded p-2"></label>
            <label class="text-sm">Fundamento<select v-model="form.basis" required class="block w-full border rounded p-2"><option value="">Seleccionar</option><option value="estimated">Estimación del laboratorista</option><option value="documented">Valor recuperado de documento o ensayo</option></select></label>
            <label class="text-sm">Responsable que confirma el valor<input v-model="form.responsible" required maxlength="200" class="block w-full border rounded p-2"></label>
          </div>
          <label class="block text-sm">Motivo y respaldo disponible<textarea v-model="form.reason" required maxlength="1000" class="block w-full border rounded p-2" placeholder="Indicar criterio del laboratorista o referencia al registro original"></textarea></label>
          <button :disabled="busy" class="bg-green-700 text-white rounded px-4 py-2">Registrar corrección local</button>
        </form>
        <h3 class="font-semibold">Historial de correcciones</h3>
        <p v-if="!corrections.length && !busy" class="text-sm">No hay correcciones locales registradas.</p>
        <div v-else class="overflow-auto">
          <table class="w-full text-sm border-collapse">
            <thead><tr class="bg-gray-100"><th v-for="label in ['Muestra NFE', 'Variable', 'Original', 'Local', 'Fundamento', 'Estado', 'Responsable y motivo', 'Acción']" :key="label" class="border p-2 text-left">{{ label }}</th></tr></thead>
            <tbody><tr v-for="c in corrections" :key="c.id">
              <td class="border p-2">{{ c.sample_id }}<br>{{ c.source_date }}<br>{{ c.producer }} / {{ c.material_lot }}</td>
              <td class="border p-2">{{ c.variable === 'PLUS_B' ? '+b' : c.variable }}</td>
              <td class="border p-2">{{ c.original_value || '(vacío)' }}</td><td class="border p-2 font-semibold">{{ c.corrected_value }}</td>
              <td class="border p-2" :class="c.basis === 'estimated' ? 'bg-amber-50' : ''">{{ c.basis === 'estimated' ? 'Estimación del laboratorista' : 'Dato documentado' }}</td>
              <td class="border p-2">{{ states[c.state] || c.state }}</td>
              <td class="border p-2">{{ c.responsible }}<br>{{ c.reason }}<template v-if="!c.active"><br>Retirada por {{ c.withdrawn_by }}: {{ c.withdrawal_reason }}</template></td>
              <td class="border p-2"><button v-if="c.active" type="button" class="border rounded px-2 py-1" @click="withdrawal = c">Retirar</button></td>
            </tr></tbody>
          </table>
        </div>
        <form v-if="withdrawal" @submit.prevent="withdraw" class="border rounded p-3 space-y-2">
          <p class="font-semibold">Retirar corrección de {{ withdrawal.variable }} para ID {{ withdrawal.sample_id }}</p>
          <label class="block text-sm">Responsable<input v-model="withdrawResponsible" required maxlength="200" class="block border rounded p-2"></label>
          <label class="block text-sm">Motivo<input v-model="withdrawReason" required maxlength="1000" class="block w-full border rounded p-2"></label>
          <button :disabled="busy" class="bg-red-700 text-white rounded px-3 py-2">Confirmar retiro</button>
          <button type="button" class="border rounded px-3 py-2 ml-2" @click="withdrawal = null">Cancelar</button>
        </form>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
const props = defineProps({ apiUrl: { type: String, required: true } })
defineEmits(['close'])
const busy = ref(false), message = ref(''), sampleId = ref(''), source = ref(null)
const fields = ref([]), corrections = ref([]), withdrawal = ref(null), withdrawResponsible = ref(''), withdrawReason = ref('')
const form = ref({ variable: 'MAT', correctedValue: '', basis: '', responsible: '', reason: '' })
watch(() => form.value.variable, () => { form.value.correctedValue = ''; form.value.basis = ''; form.value.reason = '' })
const states = { applied: 'Aplicada al valor original', source_corrected: 'NFE corregido en origen; protege MIST antiguos', conflict: 'En conflicto: no se aplica', missing_source: 'NFE ausente: no se aplica', withdrawn: 'Retirada' }
async function request(suffix = '', options = {}) {
  const response = await fetch(`${props.apiUrl}/hvi-corrections${suffix}`, options)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación')
  return data
}
async function load() {
  const data = await request()
  fields.value = data.fields
  corrections.value = data.corrections
}
async function findSource() {
  busy.value = true; source.value = null; message.value = ''
  try {
    const { rows } = await request(`/source?id=${encodeURIComponent(sampleId.value.trim())}`)
    if (rows.length !== 1) throw new Error(rows.length ? 'El ID tiene más de un NFE: requiere revisar la identidad antes de corregir.' : 'No se encontró ese NFE.')
    source.value = rows[0]; form.value.correctedValue = ''; form.value.reason = ''; form.value.basis = ''
  } catch (error) { message.value = error.message }
  finally { busy.value = false }
}
async function save() {
  busy.value = true; message.value = ''
  try {
    await request('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form.value, sampleId: source.value.ID, sourceDate: source.value.DATA_MOVIMENTO, originalValue: source.value[form.value.variable] ?? '' }) })
    await load(); source.value = null
    message.value = 'Corrección registrada. Los cálculos usan el valor local en NFE y MIST compatibles; el CSV original no se modificó. Recarga los análisis que ya estaban abiertos.'
  } catch (error) { message.value = error.message }
  finally { busy.value = false }
}
async function withdraw() {
  busy.value = true
  try {
    await request(`/${withdrawal.value.id}/withdraw`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ responsible: withdrawResponsible.value, reason: withdrawReason.value }) })
    withdrawal.value = null; withdrawReason.value = ''; await load()
    message.value = 'Corrección retirada. Se vuelve a utilizar el valor original donde se aplicaba.'
  } catch (error) { message.value = error.message }
  finally { busy.value = false }
}
onMounted(async () => { busy.value = true; try { await load() } catch (error) { message.value = error.message } finally { busy.value = false } })
</script>
