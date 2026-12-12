import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'outputs/tinian-0568714-2026-12-11';
const d = JSON.parse(fs.readFileSync(`${dir}/datos.json`, 'utf8'));
const number = value => value == null || !String(value).trim() ? 0 : Number(value.includes(',') ? value.replaceAll('.', '').replace(',', '.') : value);
const legacy = [
  { partida: '0568418', seq: '03', width: 174, cumulativeCm: [0, 1.3, 3.3, 6], percentages: [0, 3.25, 5, 5], general: 3.45, screenTime: '09/12/2026 10:14', attachment: 'codex-clipboard-825719ba-c0df-4b1c-b731-d931d646eb16.png' },
  { partida: '0568408', seq: '01', width: 174, cumulativeCm: [0, 1.1, 3, 5.8], percentages: [0, 2.75, 4.75, 5.19], general: 3.33, screenTime: '09/12/2026 11:08', attachment: 'codex-clipboard-363f3866-cef6-4fd4-abcd-9c4fcded0859.png' },
  { partida: '0568706', seq: '01', width: 174, cumulativeCm: [0, 1, 3, 5.3], percentages: [0, 2.5, 5, 4.26], general: 3.05, screenTime: '09/12/2026 12:22', attachment: 'codex-clipboard-729baf29-4543-40d2-80f8-b201228ba40f.png' }
];
const correctedProfiles = legacy.map(r => {
  const cumulative = [0, ...r.cumulativeCm.map(v => v * 10)];
  const mm = cumulative.slice(1).map((v, i) => v - cumulative[i]);
  const reconstructed = cumulative.at(-1) / r.width * 10;
  assert(Math.abs(reconstructed - r.general) <= .0051);
  return { ...r, x: [0, 40, 80, 120, r.width], mm, cumulative, reconstructed };
});
const latestApproved = ids => ids.map(id => {
  const matches = d.testes.filter(r => r.partida === id && r.aprov === 'A').sort((a, b) => Number(a['SEQ TESTE']) - Number(b['SEQ TESTE']));
  assert(matches.length);
  return matches.at(-1);
});
const profile = row => {
  const correction = correctedProfiles.find(r => r.partida === row.partida && r.seq === row['SEQ TESTE']);
  if (correction) return correction;
  const width = number(row.larg_al);
  const x = [0, 40, 80, 120, width];
  const mm = [1, 2, 3, 4].map(i => number(row[`%_SK${i}`]) * (x[i] - x[i - 1]) / 10);
  const cumulative = [0, ...mm.map((_, i) => mm.slice(0, i + 1).reduce((a, b) => a + b, 0))];
  return { partida: row.partida, seq: row['SEQ TESTE'], width, x, mm, cumulative, general: number(row['%_SKE']) };
};
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const ids = {
  'Noviembre · 16 partidas': [...new Set(d.testes.filter(r => r.dt_prod.slice(3) === '11/2026' && r.aprov === 'A').map(r => r.partida))],
  '05/12 · 2 partidas': ['0568404', '0568417'],
  '09/12 · 5 partidas · corregido Legacy': ['0568418', '0568408', '0568706', '1568418', '2568402'],
  '11/12 · 0568714': ['0568714']
};
const groups = Object.entries(ids).map(([label, values]) => {
  const profiles = latestApproved(values).map(profile);
  return { label, n: profiles.length, profiles,
    x: [0, 1, 2, 3, 4].map(i => mean(profiles.map(p => p.x[i]))),
    cumulative: [0, 1, 2, 3, 4].map(i => mean(profiles.map(p => p.cumulative[i]))),
    mm: [0, 1, 2, 3].map(i => mean(profiles.map(p => p.mm[i]))),
    general: mean(profiles.map(p => p.general)) };
});
const target = groups.at(-1).profiles[0];
assert(Math.abs(target.cumulative.at(-1) / target.width * 10 - target.general) < .0051);
assert.deepEqual(target.mm.slice(0, 3), [8, 7, 8]);
assert(target.mm.every((v, i) => v >= 0 && v <= (i === 3 ? (target.width - 120) * .6 : 24)));
const idx = d.produccion.findIndex(r => r.PARTIDA === '0568714');
assert(idx > 0);
const previous = d.produccion[idx - 1];
assert.equal(previous.PARTIDA, '1567907');
fs.writeFileSync(`${dir}/analisis.json`, JSON.stringify({ consulta: '2026-12-11', legacyReadings: correctedProfiles, target, groups, previousPartida: previous.PARTIDA, recordedGapMinutes: 83, reviewRowsAvailable: d.calidad.length, defectRowsAvailable: d.defectos.length, paradas165001AvailableUntil: '2026-12-07', interpretation: 'Pliegues/marcas sin rotura, confirmado por el usuario. Las capturas demuestran SK1 cero y SK2 positivo omitido en el exportado de tres ensayos del 09/12. La suma corregida coincide con el general. No se modifican los datos importados ni la aplicación.' }, null, 2));
const colors = ['#596579', '#8c4dac', '#c14810', '#1762b5'];
const datasets = groups.map((g, i) => ({ label: g.label, data: g.x.map((x, j) => ({ x, y: g.cumulative[j] })), borderColor: colors[i], backgroundColor: colors[i], borderWidth: i === 3 ? 3.5 : 2.5, borderDash: i === 0 ? [9, 5] : i === 1 ? [3, 4] : [], pointStyle: ['star', 'rectRot', 'triangle', 'circle'][i], pointRadius: 5, tension: 0, fill: false }));
const template = fs.readFileSync('outputs/tinian-skew-2026-12-07/grafico-imagen.html', 'utf8');
const html = template
  .replace(/<h1>[\s\S]*?<\/h1>/, '<h1>TINIAN 0568714 · Perfil de skew y antecedentes corregidos</h1>')
  .replace(/<p>Últimas partidas[\s\S]*?<\/p>/, '<p>Integrada: 11/12/2026, 03:20–04:16 · Desplazamiento acumulado en milímetros.</p>')
  .replace(/<p class="note">[\s\S]*?<\/p>/, '<p class="note">Solo ensayos aprobados; último ensayo aprobado por partida. Las referencias son medias simples por partida.<br>09/12: SK2 corregido a 3,25%, 2,75% y 2,50% según las capturas Legacy; SK1 = 0%.<br>El punto final medio usa el ancho medio de su grupo. Las magnitudes positivas no determinan la dirección del arqueo.</p>')
  .replace(/const profiles =[\s\S]*?const labels=/, `const colors=${JSON.stringify(colors)};\nconst datasets=${JSON.stringify(datasets)};\nconst labels=`)
  .replace('const offsets=[0,-13,0,15,0]', 'const offsets=[14,0,0,-13]')
  .replace("+' cm'", "+' mm'")
  .replace('d.data.at(-1).y.toFixed(2)', 'd.data.at(-1).y.toFixed(1)')
  .replace("+' cm'}}", "+' mm'}}")
  .replace('y:{min:0,max:4.5,ticks:{stepSize:.5', 'y:{min:0,max:60,ticks:{stepSize:10')
  .replace('Desplazamiento acumulado · Y (cm)', 'Desplazamiento acumulado · Y (mm)')
  .replace('Comparación del desplazamiento acumulado de las cuatro partidas y el promedio de noviembre', 'Skew acumulado de 0568714 y referencias históricas corregidas con las capturas Legacy');
fs.writeFileSync(`${dir}/skew-corregido.html`, html);
console.log(JSON.stringify({ legacyCorrections: correctedProfiles.map(p => ({ partida: p.partida, sk2: p.percentages[1], totalMm: p.cumulative.at(-1), general: p.general, reconstructed: p.reconstructed })), target, groups: groups.map(({label,n,mm,general,cumulative})=>({label,n,mm,general,cumulative})), previous: previous.PARTIDA, gapMinutes: 83 }, null, 2));
