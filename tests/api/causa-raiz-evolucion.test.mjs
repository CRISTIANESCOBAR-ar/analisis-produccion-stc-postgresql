import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ventanaSemanalOE, construirQueryEvolucionOE, analizarEvolucionOE } from '../../backend/services/causaRaiz/evolucionOE.mjs';

const ventana = { inicio: '2026-10-14', fin: '2026-10-20' };
const rows = valores => valores.flatMap((v, i) => v == null ? [] : [{
  fecha: `2026-10-${14 + i}`, maquina: '050403', lado: 'B', lote: '132', cortes_nat: v * 1000, prod_kg: 1000
}]);
const evaluar = valores => analizarEvolucionOE(rows(valores), ventana)[0];

describe('Evolución diaria OE', () => {
  it('usa ayer en Argentina, 7 días cerrados y permite una fecha histórica', () => {
    const ahora = new Date('2026-10-21T01:00:00Z'); // Argentina: todavía 20/10
    assert.deepEqual(ventanaSemanalOE(undefined, ahora), { inicio: '2026-10-13', fin: '2026-10-19' });
    assert.deepEqual(ventanaSemanalOE('2026-10-10', ahora), { inicio: '2026-10-04', fin: '2026-10-10' });
    assert.equal(ventanaSemanalOE('2026-10-25', ahora).fin, '2026-10-19');
  });
  it('consulta producción OE por día, sin restringirse a lotes de las roladas', () => {
    const { sql, values } = construirQueryEvolucionOE(ventana);
    assert.match(sql, /FROM tb_produccion_oe/);
    assert.match(sql, /dia BETWEEN \$1::date AND \$2::date/);
    assert.match(sql, /GROUP BY dia, maquina, lado/);
    assert.match(sql, /SUM\(cortes\).*cortes_nat/);
    assert.deepEqual(values, ['2026-10-14', '2026-10-20']);
    assert.doesNotMatch(sql, /lote IN/);
  });
  it('distingue un primer evento de la semana', () => {
    const r = evaluar([0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.43]);
    assert.match(r.lectura, /Evento aislado.*primer desvío/);
    assert.equal(r.pico, true);
    assert.equal(r.maquina, '03');
    assert.equal(r.fecha, ventana.fin);
  });
  it('detecta repetición sin llamarla tendencia creciente', () => {
    const r = evaluar([0.42, 0.2, 0.43, 0.2, 0.2, 0.2, 0.43]);
    assert.match(r.lectura, /Desvío repetido.*3 de 7/);
    assert.equal(r.creciente, false);
  });
  it('detecta crecimiento sostenido aunque empiece bajo el límite', () => {
    const r = evaluar([0.2, 0.2, 0.2, 0.2, 0.24, 0.29, 0.34]);
    assert.equal(r.creciente, true);
    assert.equal(r.relevante, true);
    assert.match(r.lectura, /Tendencia creciente/);
  });
  it('detecta un pico respecto de su propia historia aun bajo 0,39', () => {
    const r = evaluar([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.25]);
    assert.equal(r.pico, true);
    assert.equal(r.relevante, true);
  });
  it('no interpreta datos escasos ni días ausentes como estabilidad o tendencia', () => {
    const r = evaluar([null, null, null, null, 0.43, null, null]);
    assert.match(r.lectura, /Historial insuficiente/);
    assert.match(r.lectura, /Falta producción informada del 20\/10\/2026/);
    assert.equal(r.serie.length, 1);
    assert.equal(r.creciente, false);
    assert.equal(analizarEvolucionOE([{ ...rows([0.5])[0], prod_kg: 0 }], ventana).length, 0);
  });
  it('informa recuperación después de alertas previas', () => {
    assert.match(evaluar([0.5, 0.4, 0.2, 0.2, 0.2, 0.2, 0.2]).lectura, /volvió por debajo/);
  });
});
