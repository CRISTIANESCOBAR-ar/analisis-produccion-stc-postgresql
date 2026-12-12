import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'outputs/tinian-skew-2026-12-10';
const d = JSON.parse(fs.readFileSync(`${dir}/datos.json`, 'utf8'));
const number = value => value == null || !String(value).trim() ? 0 : Number(value.includes(',') ? value.replaceAll('.', '').replace(',', '.') : value);
const approvedLatest = ids => ids.map(id => {
  const rows = d.testes.filter(r => r.partida === id && r.aprov === 'A');
  assert(rows.length > 0);
  return rows.sort((a, b) => Number(a['SEQ TESTE']) - Number(b['SEQ TESTE'])).at(-1);
});
const profile = row => {
  assert.equal(row.aprov, 'A');
  const width = number(row.larg_al);
  const x = [0, 40, 80, 120, width];
  const mm = [1, 2, 3, 4].map(i => number(row[`%_SK${i}`]) * (x[i] - x[i - 1]) / 10);
  const cumulative = [0, ...mm.map((_, i) => mm.slice(0, i + 1).reduce((a, b) => a + b, 0))];
  const reconstructed = cumulative.at(-1) / width * 10;
  const reported = number(row['%_SKE']);
  const localLimits = [24, 24, 24, (width - 120) * .6];
  return { partida: row.partida, seq: row['SEQ TESTE'], width, x, mm, cumulative, reported, reconstructed, difference: reported - reconstructed, withinLimits: mm.every((v, i) => v >= 0 && v <= localLimits[i]) && reported >= 1 && reported <= 5 };
};
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const ids = {
  'Noviembre · 16 partidas': [...new Set(d.testes.filter(r => r.dt_prod.slice(3) === '11/2026' && r.aprov === 'A').map(r => r.partida))],
  '04/12 · 2 partidas': ['0568402', '1567812'],
  '05/12 · 2 partidas': ['0568404', '0568417'],
  '09/12 · 5 partidas': ['0568418', '0568408', '0568706', '1568418', '2568402']
};
const groups = Object.entries(ids).map(([label, partIds]) => {
  const profiles = approvedLatest(partIds).map(profile);
  return {
    label, n: profiles.length, profiles,
    mm: [0, 1, 2, 3].map(i => mean(profiles.map(p => p.mm[i]))),
    x: [0, 1, 2, 3, 4].map(i => mean(profiles.map(p => p.x[i]))),
    cumulative: [0, 1, 2, 3, 4].map(i => mean(profiles.map(p => p.cumulative[i]))),
    reportedMean: mean(profiles.map(p => p.reported))
  };
});
assert.deepEqual(groups.map(g => g.n), [16, 2, 2, 5]);
assert(groups.every(g => g.profiles.every(p => p.withinLimits)));
assert(groups[3].profiles.slice(0, 3).every(p => p.mm[0] === 0 && p.mm[1] === 0));
assert.equal(groups[3].profiles[0].seq, '03');
assert(groups[3].profiles.slice(0, 3).every(p => p.difference > .5));
fs.writeFileSync(`${dir}/comparacion_tandas_aprobadas.json`, JSON.stringify({ consulta: '2026-12-10', nullPolicy: 'Vacíos y null son ceros por confirmación del usuario.', selection: 'Solo A; último SEQ TESTE aprobado por partida; media simple por partida; incluye reprocesos aprobados.', groups }, null, 2));

const colors = ['#596579', '#008477', '#8c4dac', '#1762b5'];
const datasets = groups.map((g, i) => ({
  label: g.label,
  data: g.x.map((x, j) => ({ x, y: g.cumulative[j] })),
  borderColor: colors[i], backgroundColor: colors[i],
  borderWidth: i === 3 ? 3.5 : 2.5,
  borderDash: i === 0 ? [9, 5] : i === 1 ? [3, 4] : [],
  pointStyle: ['star', 'triangle', 'rectRot', 'circle'][i],
  pointRadius: 5, tension: 0, fill: false
}));
const template = fs.readFileSync('outputs/tinian-skew-2026-12-07/grafico-imagen.html', 'utf8');
const html = template
  .replace(/<h1>[\s\S]*?<\/h1>/, '<h1>TINIAN · Comparación de las tres últimas tandas y noviembre</h1>')
  .replace(/<p>Últimas partidas[\s\S]*?<\/p>/, '<p>Perfil acumulado reconstruido desde cuadrantes · Solo ensayos aprobados · Vacíos y null = 0.</p>')
  .replace(/<p class="note">[\s\S]*?<\/p>/, '<p class="note">Media simple por partida; se usa el último ensayo aprobado de cada una. Se incluyen los reprocesos aprobados.<br>El punto final de cada promedio corresponde al ancho medio de su grupo. Mediciones siempre positivas.<br>El skew general registrado se informa por separado: no coincide con la suma de cuadrantes en tres ensayos del 09/12.</p>')
  .replace(/const profiles =[\s\S]*?const labels=/, `const colors=${JSON.stringify(colors)};\nconst datasets=${JSON.stringify(datasets)};\nconst labels=`)
  .replace("const offsets=[0,-13,0,15,0]", "const offsets=[16,12,-12,-8]")
  .replace("+' cm'", "+' mm'")
  .replace("d.data.at(-1).y.toFixed(2)", "d.data.at(-1).y.toFixed(1)")
  .replace("+' cm'}}", "+' mm'}}")
  .replace("y:{min:0,max:4.5,ticks:{stepSize:.5", "y:{min:0,max:50,ticks:{stepSize:5")
  .replace('Desplazamiento acumulado · Y (cm)', 'Desplazamiento acumulado · Y (mm)')
  .replace('Comparación del desplazamiento acumulado de las cuatro partidas y el promedio de noviembre', 'Perfil promedio de skew acumulado en milímetros: noviembre y tandas del 04, 05 y 09 de diciembre');
assert(html.includes('max:50'));
assert(!html.includes('const profiles ='));
fs.writeFileSync(`${dir}/comparacion-tres-tandas.html`, html);
console.log(JSON.stringify(groups.map(({label,n,mm,cumulative,reportedMean})=>({label,n,mm,cumulative,reportedMean})), null, 2));
