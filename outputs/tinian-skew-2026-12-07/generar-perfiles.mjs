import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'outputs/tinian-skew-2026-12-07';
const data = JSON.parse(fs.readFileSync(`${dir}/datos.json`, 'utf8'));
const number = value => value == null || !String(value).trim() ? null : Number(value.includes(',') ? value.replaceAll('.', '').replace(',', '.') : value);
const valid = row => row.aprov === 'A' && number(row['%_SKE']) >= 1 && number(row['%_SKE']) <= 5;
const profile = row => {
  const width = number(row.larg_al);
  assert(width > 120);
  const x = [0, 40, 80, 120, width];
  const y = [0];
  for (let i = 1; i < x.length; i++) {
    const skew = number(row[`%_SK${i}`]);
    assert(skew !== null && Number.isFinite(skew) && skew >= 0);
    y.push(y.at(-1) + skew * (x[i] - x[i - 1]) / 100);
  }
  // Published percentages have two decimals; allow only that rounding error.
  assert(Math.abs(y.at(-1) / width * 100 - number(row['%_SKE'])) <= 0.011);
  return { x, y };
};

const november = data.testes.filter(row => row.dt_prod.slice(3) === '11/2026' && valid(row));
assert.equal(november.length, 16);
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const novemberProfiles = november.map(profile);
const average = {
  x: Array.from({ length: 5 }, (_, i) => mean(novemberProfiles.map(p => p.x[i]))),
  y: Array.from({ length: 5 }, (_, i) => mean(novemberProfiles.map(p => p.y[i])))
};
const series = [];
for (const id of ['0568404', '0568417', '0568402', '1567812']) {
  const matches = data.testes.filter(row => row.partida === id && valid(row));
  assert.equal(matches.length, 1);
  const row = matches[0];
  series.push({ label: `${id} · ${row.dt_prod.slice(0, 5)}${row.reprocesso === 'R' ? ' · reproceso' : ''}`, ...profile(row) });
}
series.push({ label: `Noviembre · media de ${november.length} partidas`, ...average });
const rows = series.flatMap(s => s.x.map((x, i) => [x, s.y[i], s.label]));
assert.equal(rows.length, 25);
assert(rows.every(row => Number.isFinite(row[0]) && Number.isFinite(row[1])));
const config = {
  id: 'tinian-skew-cm-chart',
  title: 'TINIAN · desplazamiento acumulado de skew',
  description: 'Cuadrantes de 40 cm; último tramo hasta el ancho real. Ensayos A y skew global de 1–5%. Noviembre: 16 partidas, incluidos 2 reprocesos; orillo final medio a 175,25 cm. Reconstrucción aproximada desde porcentajes positivos redondeados.',
  height: 430,
  columns: ['posicion_cm', 'desplazamiento_cm', 'partida'],
  rows,
  spec: {
    type: 'line',
    x: 'posicion_cm',
    y: 'desplazamiento_cm',
    series: 'partida',
    xScale: 'linear',
    xLabel: 'Distancia desde el orillo inicial (cm)',
    yLabel: 'Desplazamiento acumulado (cm)',
    xDomain: [0, 180],
    yDomain: [0, 4.5],
    showLegend: true,
    startAtZero: true,
    valueFormat: { style: 'decimal', minimumFractionDigits: 2, maximumFractionDigits: 2 }
  }
};
const target = 'C:/Users/crist/.codex/visualizations/2026/12/07/01a2511d-a1c8-7e30-a546-4b19324f0015/tinian-skew-cm.html';
const fragment = fs.readFileSync(target, 'utf8');
assert(fragment.includes('__TINIAN_CONFIG__'));
fs.writeFileSync(target, fragment.replace('__TINIAN_CONFIG__', JSON.stringify(config, null, 2).replaceAll('<', '\\u003c')));
fs.writeFileSync(`${dir}/perfiles_cm.json`, JSON.stringify({ method: 'Cumulative positive magnitudes; each percentage times its segment length / 100; final segment equals width minus 120 cm. November endpoints averaged per profile, not interpolated onto a shared edge.', novemberIncluded: november.map(row => row.partida), novemberExcluded: data.testes.filter(row => row.dt_prod.slice(3) === '11/2026' && !valid(row)).map(row => row.partida), series }, null, 2));
const csv = ['serie;x_cm;y_acumulado_cm', ...rows.map(([x, y, label]) => `${label};${String(x).replace('.', ',')};${String(y).replace('.', ',')}`)].join('\r\n');
fs.writeFileSync(`${dir}/perfiles_cm.csv`, '\ufeff' + csv);
console.log(JSON.stringify({ series: series.map(s => ({ label: s.label, x: s.x, y: s.y })), novemberIncluded: november.length, novemberExcluded: data.testes.filter(row => row.dt_prod.slice(3) === '11/2026' && !valid(row)).length }, null, 2));
