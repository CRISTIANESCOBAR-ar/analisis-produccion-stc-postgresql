import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluarFirmasCausaRaiz } from '../../backend/services/causaRaiz/firmas.mjs';

describe('Catálogo de Firmas de Causa Raíz e Hipótesis Industriales', () => {
  it('detecta OE-POSICION: cortes altos en una sola máquina OE mientras el mismo lote es estable en otras', () => {
    const contexto = {
      lote: '129',
      maquinaEvaluada: '03A',
      cortesMaquina: 0.52, // Roja
      cortesOtrasMaquinasLote: [0.08, 0.09], // Verdes
      roturasUrdidoFiacao: 0,
      eventosEnergia401: 0,
      hvi: { sf: 7.8, ui: 83.5 }
    };

    const firmas = evaluarFirmasCausaRaiz(contexto);
    const firmaOE = firmas.find(f => f.id === 'OE-POSICION');

    assert.ok(firmaOE);
    assert.equal(firmaOE.confianza, 'alta');
    assert.ok(firmaOE.diagnostico.includes('Causa local de hilatura'));
    assert.ok(firmaOE.accionSugerida.includes('rotor'));
  });

  it('detecta OE-ENERGIA-LINEA: salto de cortes de hilatura coincidente con parada 401 en telares', () => {
    const contexto = {
      lote: '130',
      maquinaEvaluada: '07U',
      cortesMaquina: 0.45,
      eventosEnergia401: 2, // 2 microcortes o cortes en telares en ese turno
      duracionEnergiaMin: 45
    };

    const firmas = evaluarFirmasCausaRaiz(contexto);
    const firmaEnergia = firmas.find(f => f.id === 'OE-ENERGIA-LINEA');

    assert.ok(firmaEnergia);
    assert.equal(firmaEnergia.confianza, 'alta');
    assert.ok(firmaEnergia.diagnostico.includes('Disrupción eléctrica de planta'));
    assert.ok(firmaEnergia.apoyo.some(a => a.includes('Parada 401')));
  });

  it('detecta MP-MEZCLA: cortes altos generalizados en varias máquinas que comparten el mismo lote', () => {
    const contexto = {
      lote: '135',
      maquinaEvaluada: '03A',
      cortesMaquina: 0.42,
      cortesOtrasMaquinasLote: [0.44, 0.40], // Todas en alerta
      hvi: { sf: 11.5, ui: 79.2, str: 26.5 } // Fibra corta alta, uniformidad baja
    };

    const firmas = evaluarFirmasCausaRaiz(contexto);
    const firmaMezcla = firmas.find(f => f.id === 'MP-MEZCLA');

    assert.ok(firmaMezcla);
    assert.equal(firmaMezcla.confianza, 'alta');
    assert.ok(firmaMezcla.diagnostico.includes('Mezcla de algodón'));
    assert.ok(firmaMezcla.accionSugerida.includes('secuencia de fardos'));
  });

  it('detecta HILO-NEPS: neps elevados con micronaire bajo (riesgo de puntos claros en índigo)', () => {
    const contexto = {
      lote: '141',
      uster: { neps200: 185 },
      hvi: { mic: 3.4 } // Algodón inmaduro
    };

    const firmas = evaluarFirmasCausaRaiz(contexto);
    const firmaNeps = firmas.find(f => f.id === 'HILO-NEPS');

    assert.ok(firmaNeps);
    assert.ok(firmaNeps.diagnostico.includes('puntos claros'));
  });

  it('detecta URD-HILANDERIA: roturas en urdidora atribuidas a defectos de bobina/hilatura', () => {
    const contexto = {
      lote: '129',
      maquinaOE: '07',
      roturasUrdidoFiacao: 6,
      motivosRotura: ['PONTO FRACO FIM DA BOBINA', 'ESTOPA NA BOBINA']
    };

    const firmas = evaluarFirmasCausaRaiz(contexto);
    const firmaUrdido = firmas.find(f => f.id === 'URD-HILANDERIA');

    assert.ok(firmaUrdido);
    assert.equal(firmaUrdido.confianza, 'alta');
    assert.ok(firmaUrdido.apoyo.some(a => a.includes('PONTO FRACO')));
  });
});
