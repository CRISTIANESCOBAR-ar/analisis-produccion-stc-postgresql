<template>
  <article class="spot-card" :id="'pieza-' + piece.seq" :aria-label="'Pieza ' + piece.seq">
    <div class="card-halves">
      <section class="reviewer-half" aria-label="Penalizaciones del revisor">
        <div class="piece-meta">
          <div><span>Sec.:</span><strong>{{ Number(piece.seq) }}</strong><span>Etiq.:</span><strong>{{ piece.etiqueta }}</strong></div>
          <div><span>Fecha:</span><strong>{{ date(piece.date) }}</strong><span>Metros:</span><strong>{{ fmt(piece.meters) }}</strong></div>
          <div><span>Ancho:</span><strong>{{ fmt(piece.width) }}</strong><span>NU:</span><strong>{{ piece.nuance }}</strong><span class="em">Em: <b>{{ piece.emend }}</b></span></div>
        </div>
        <h2>PENALIZACIONES DEL REVISOR</h2>
        <table class="defects-table original"><colgroup><col class="code-col"><col><col class="points-col"></colgroup>
          <thead><tr><th>CÓD.</th><th>DEFECTO</th><th>PTS.</th></tr></thead>
          <tbody><tr v-for="d in piece.defects" :key="d.id"><td>{{ d.code }}</td><td>{{ d.description }}</td><td><strong>{{ fmt(d.points) }}</strong></td></tr></tbody>
        </table>
        <div class="original-spacer" />
        <div class="piece-metrics">
          <div><span>Puntos revisor:</span><strong>{{ fmt(piece.points) }}</strong></div>
          <div><span>Pts/100 m² revisor:</span><strong>{{ fmt(piece.density, 2) }}</strong></div>
          <div class="reviewer-name"><span>Revisor:</span><strong>{{ piece.reviewer || '—' }}</strong></div>
        </div>
      </section>
      <section class="auditor-half" aria-label="Hallazgos del auditor">
        <div class="piece-meta">
          <div><span>Sec.:</span><strong>{{ Number(piece.seq) }}</strong><span>Etiq.:</span><strong>{{ piece.etiqueta }}</strong></div>
          <div><label :for="id('date')">Fecha:</label><input :id="id('date')" aria-label="Fecha de auditoría" type="date" v-model="audit.date" :disabled="readonly" @input="changed"><label :for="id('meters')">Metros:</label><input :id="id('meters')" aria-label="Metros auditados" inputmode="decimal" v-model="audit.meters" :disabled="readonly" @input="changed"></div>
          <div><label :for="id('width')">Ancho:</label><input :id="id('width')" aria-label="Ancho auditado en centímetros" inputmode="decimal" v-model="audit.width" :disabled="readonly" @input="changed"><label :for="id('nuance')">NU:</label><input :id="id('nuance')" v-model="audit.nuance" :disabled="readonly" @input="changed"><label class="em">Em: <input :id="id('emend')" :aria-label="'Empalme pieza ' + piece.seq" v-model="audit.emend" :disabled="readonly" @input="changed"></label></div>
        </div>
        <h2>HALLAZGOS DEL AUDITOR</h2>
        <table class="defects-table auditor-table" @keydown="navigateFindings"><colgroup><col class="code-col"><col><col class="points-col"><col class="action-col"></colgroup>
          <thead><tr><th>CÓD.</th><th>DEFECTO</th><th>PTS.</th><th class="screen-only"><span class="sr-only">Quitar</span></th></tr></thead>
          <tbody><tr v-for="(d, i) in audit.defects" :key="d.id">
            <td><input :aria-label="'Código hallazgo ' + (i + 1) + ' pieza ' + piece.seq" data-field="code" :list="id('codes')" v-model="d.code" maxlength="3" inputmode="numeric" :disabled="readonly" @input="codeChanged(d, $event)"></td>
            <td><input :aria-label="'Descripción hallazgo ' + (i + 1) + ' pieza ' + piece.seq" data-field="description" v-model="d.description" maxlength="500" :disabled="readonly" @input="changed"></td>
            <td><input :aria-label="'Puntos hallazgo ' + (i + 1) + ' pieza ' + piece.seq" data-field="points" inputmode="decimal" v-model="d.points" :disabled="readonly" @input="changed"></td>
            <td class="screen-only"><button class="remove-row" :aria-label="'Quitar hallazgo ' + (i + 1) + ' pieza ' + piece.seq" :disabled="readonly" @click="remove(i)">×</button></td>
          </tr></tbody>
        </table>
        <datalist :id="id('codes')"><option v-for="d in catalog" :key="d.code + d.description" :value="d.code">{{ d.description }}</option></datalist>
        <div class="row-actions screen-only"><button :disabled="readonly" @click="add">+ Agregar defecto</button><label><input type="checkbox" v-model="audit.cleanConfirmed" :disabled="readonly" @change="changed"> Revisada sin penalizaciones</label></div>
        <div class="piece-metrics">
          <div><span>Puntos auditor:</span><strong>{{ metric(metrics.points) }}</strong></div>
          <div><span>Pts/100 m² auditor:</span><strong>{{ metric(metrics.density, 2) }}</strong></div>
          <div><span>Desvío pts:</span><strong>{{ metric(metrics.delta) }}</strong><span class="variation" title="Variación respecto de los puntos originales del revisor">{{ metrics.variation === 'Sin base' ? 'Sin base' : metrics.variation === null ? '—' : fmt(metrics.variation, 1) + '%' }}</span></div>
        </div>
        <div class="completion"><span>Estado:</span><strong :class="{complete:metrics.ready}">{{ audit.status }}</strong><button class="screen-only" :disabled="readonly" @click="toggleComplete">{{ audit.status === 'Completa' ? 'Reabrir pieza' : 'Completar pieza' }}</button></div>
        <p v-if="issue" class="piece-error screen-only" role="alert">{{ issue }}</p>
      </section>
    </div>
    <label class="observations">Observaciones:<textarea v-model="audit.observations" rows="1" maxlength="4000" :disabled="readonly" :aria-label="'Observaciones pieza ' + piece.seq" @input="changed" /></label>
    <div class="signatures"><div>Firma Revisor</div><div>Firma Auditor</div></div>
  </article>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { spotPieceMetrics, spotPieceIssue } from '@shared/spotCheck.js'
const props = defineProps({ piece: { type: Object, required: true }, audit: { type: Object, required: true }, auditor: { type: String, default: '' }, catalog: { type: Array, default: () => [] }, readonly: Boolean })
const emit = defineEmits(['changed'])
const issue = ref('')
const metrics = computed(() => spotPieceMetrics(props.piece, props.audit, props.auditor))
const id = key => `sc-${props.piece.seq}-${key}`
const fmt = (n, digits = 0) => new Intl.NumberFormat('es-AR', { minimumFractionDigits: digits, maximumFractionDigits: digits || 2 }).format(n)
const metric = (v, digits = 0) => v === null ? '—' : fmt(v, digits)
const date = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : v || '—'
function changed() { props.audit.status = 'Pendiente'; issue.value = ''; emit('changed') }
function codeChanged(d, event) {
  changed()
  d.description = ''
  if (event.isComposing || !/^\d{3}$/.test(String(d.code))) return
  const descriptions = [...new Set(props.catalog.filter(c => Number(c.code) === Number(d.code)).map(c => c.description))]
  // A complete, unambiguous code skips directly to the points in this same row.
  if (descriptions.length !== 1) return
  d.description = descriptions[0]
  const pointsInput = event.target.closest('tr')?.querySelector('input[data-field="points"]')
  pointsInput?.focus()
  pointsInput?.select()
}
async function navigateFindings(event) {
  const keys = ['Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
  if (props.readonly || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || !keys.includes(event.key)) return
  // Shift+arrows remains available for selecting text within a cell.
  if (event.shiftKey && event.key !== 'Enter') return
  const input = event.target.closest('input[data-field]')
  if (!input) return
  const table = event.currentTarget
  const rows = [...table.tBodies[0].rows]
  let row = rows.indexOf(input.closest('tr'))
  let col = [...rows[row].querySelectorAll('input[data-field]')].indexOf(input)
  event.preventDefault()
  if (event.key === 'Enter') {
    col += event.shiftKey ? -1 : 1
    if (col > 2) { row += 1; col = 0 }
    else if (col < 0) { row -= 1; col = 2 }
    // Continue entering findings without having to reach for "Agregar defecto".
    if (row === rows.length && props.audit.defects.length < 1000) {
      add()
      await nextTick()
    }
  } else if (event.key === 'ArrowLeft') col -= 1
  else if (event.key === 'ArrowRight') col += 1
  else if (event.key === 'ArrowUp') row -= 1
  else if (event.key === 'ArrowDown') row += 1
  if (row < 0 || col < 0 || col > 2) return
  const target = table.tBodies[0].rows[row]?.querySelectorAll('input[data-field]')[col]
  target?.focus()
  target?.select()
}
function add() { if (props.audit.defects.length < 1000) { props.audit.defects.push({ id: crypto.randomUUID(), code: '', description: '', points: '' }); changed() } }
function remove(i) { props.audit.defects.splice(i, 1); changed() }
function toggleComplete() {
  if (props.audit.status === 'Completa') { changed(); return }
  props.audit.status = 'Completa'
  issue.value = spotPieceIssue(props.audit, props.auditor)
  if (issue.value) props.audit.status = 'Pendiente'
  else emit('changed')
}
</script>

<style scoped>
.spot-card{border:1px solid #d1d5db;background:#fff;padding:20px 15px 12px;scroll-margin-top:85px;break-inside:avoid;page-break-inside:avoid;color:#1f2937;font-family:'Segoe UI',sans-serif;font-size:13px}
.card-halves{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:42px}.card-halves>section{display:flex;flex-direction:column;min-width:0}.piece-meta{display:grid;gap:5px;margin-bottom:9px}.piece-meta>div{display:grid;grid-template-columns:55px minmax(105px,1fr) 48px minmax(86px,1fr);align-items:center;gap:5px;min-height:25px}.piece-meta>div:last-child{grid-template-columns:55px minmax(80px,1fr) 30px minmax(35px,.5fr) 75px}.piece-meta span,.piece-meta label{color:#6b7280}.piece-meta .em{text-align:right;white-space:nowrap;font-size:12px}.em input{width:32px!important}.piece-meta b,.piece-meta strong{color:#1f2937;font-weight:700}.piece-meta strong{white-space:nowrap}.piece-meta input{width:100%;min-width:0;font-size:12px;padding:2px 3px}h2{font-size:13px;font-weight:700;line-height:1.3;margin:0 0 5px;color:#111827}.defects-table{width:100%;table-layout:fixed;border-collapse:collapse;line-height:1.25}.code-col{width:61px}.points-col{width:49px}.action-col{width:20px}th{background:#f3f4f6;color:#6b7280;border-bottom:1px solid #d1d5db;font-size:12px;font-weight:700;padding:5px 3px;text-align:left}th:first-child,th:nth-child(3),td:first-child,td:nth-child(3){text-align:center}td{height:26px;padding:3px 5px;vertical-align:top;overflow-wrap:anywhere}.original-spacer{flex:1;min-height:12px}.auditor-table td{background:#fff9e6;padding:0;border-bottom:1px solid #d1d5db;vertical-align:middle}.auditor-table input{width:100%;height:26px;min-width:0;border:0;border-radius:0;padding:3px 5px;font-size:12px;background:transparent}.auditor-table td:first-child input,.auditor-table td:nth-child(3) input{text-align:center}.auditor-table td:last-child{background:#fff}.remove-row{border:0;background:none;color:#9ca3af;font-size:18px;padding:0 4px;cursor:pointer}.remove-row:hover{color:#b91c1c}.row-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:33px;font-size:10px}.row-actions button,.completion button{border:0;background:none;color:#334e7c;cursor:pointer;font-size:11px;padding:4px 0}.row-actions label{display:flex;align-items:center;gap:4px;color:#6b7280}.piece-metrics{background:#f9fafb;padding:5px 7px;margin-top:4px;min-height:77px}.piece-metrics>div{display:flex;align-items:center;justify-content:flex-end;gap:20px;min-height:23px}.piece-metrics span{color:#6b7280}.piece-metrics strong{min-width:45px;text-align:center}.piece-metrics .reviewer-name{justify-content:flex-start;gap:8px}.piece-metrics .reviewer-name strong{text-align:left}.variation{margin-left:auto;font-weight:700;color:#1f2937!important}.completion{display:flex;align-items:center;gap:15px;margin-top:7px;color:#6b7280}.completion strong{background:#fff9e6;flex:1;text-align:center;padding:4px;font-size:12px;color:#6b7280}.completion strong.complete{color:#166534;background:#f0fdf4}.piece-error{color:#b91c1c;font-size:11px;margin:6px 0 0}.observations{display:flex;align-items:center;gap:8px;color:#6b7280;margin:16px 0 0;font-size:12px}.observations textarea{flex:1;min-width:0;resize:vertical;border:0;border-bottom:1px solid #d1d5db;background:#fff9e6;padding:3px 5px;font:inherit;color:#1f2937}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:70px;margin:36px 10px 0;text-align:center;font-size:11px;font-weight:700;color:#374151}.signatures>div{border-top:1px dotted #6b7280;padding-top:5px}input{font-family:inherit;color:#1f2937;background:#fff9e6;border:0;border-bottom:1px solid #d1d5db;font-weight:600;outline-offset:1px}input:focus,textarea:focus{outline:2px solid #7c94bc}input:disabled,textarea:disabled{opacity:1;color:#6b7280}button:disabled{opacity:.4;cursor:default}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
.reviewer-half::after{content:'';display:block;height:32px;flex-shrink:0}
@media(max-width:1000px){.card-halves{gap:20px}.piece-meta>div{grid-template-columns:45px 1fr 42px 1fr}.piece-meta>div:last-child{grid-template-columns:45px 1fr 25px .5fr 60px}.piece-meta strong{font-size:12px}.spot-card{padding:14px 10px 10px}.row-actions{flex-wrap:wrap}.piece-metrics>div{gap:10px}}
@media(max-width:680px){.card-halves{grid-template-columns:1fr;gap:24px}.reviewer-half::after{display:none}.original-spacer{min-height:8px}.piece-meta>div{grid-template-columns:50px 1fr 48px 1fr}.piece-meta>div:last-child{grid-template-columns:50px 1fr 30px 1fr 75px}.signatures{gap:30px}.observations{align-items:flex-start}.spot-card{padding:16px 12px}.auditor-half{border-top:1px solid #e5e7eb;padding-top:16px}}
@media print{.screen-only{display:none!important}.spot-card{break-before:page;page-break-before:always;border-color:#bbb;padding:12px 10px;font-size:10px}.spot-card:first-of-type{break-before:auto;page-break-before:auto}.card-halves{grid-template-columns:1fr 1fr!important;gap:24px}.auditor-half{border:0;padding-top:0}.piece-meta strong,.piece-meta input{font-size:10px}.piece-meta>div{grid-template-columns:38px 1fr 38px 1fr}.piece-meta>div:last-child{grid-template-columns:38px 1fr 24px .5fr 60px}.piece-meta .em{font-size:10px}td{height:20px}.auditor-table input{height:20px;font-size:10px}h2,th{font-size:10px}.piece-metrics{min-height:60px}.piece-metrics>div{min-height:19px}.spot-card{print-color-adjust:exact;-webkit-print-color-adjust:exact}input,textarea{color:#1f2937!important}.signatures{margin-top:30px}.observations textarea{resize:none}.piece-error{display:none}}
</style>
