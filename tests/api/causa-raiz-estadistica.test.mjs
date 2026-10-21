import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clasificarZonaCortes,
  calcularCortesKg,
  calcularPts100m2,
  calcularEficienciaTej,
  calcularRoturasUrdimbre,
  calcularRoturasTrama,
  calcularPonderadoHVI,
  calcularZRobusto,
  calcularEWMA,
  evaluarAlertaDerivaOE
} from '../../backend/services/causaRaiz/estadistica.mjs';

const closeTo = (actual, expected, precision = 2) => {
  const diff = Math.abs(actual - expected);
  const tolerance = Math.pow(10, -precision) / 2;
  assert.ok(diff <= tolerance, `Expected ${actual} to be close to ${expected} (diff: ${diff})`);
};

describe('Capa 1: Zonificación de Cortes OE (Reglas Universales)', () => {
  it('clasifica zona verde (< 0.39)', () => {
    assert.deepEqual(clasificarZonaCortes(0.0), { zona: 'verde', label: 'Estable / Óptima', criticidad: 'baja' });
    assert.deepEqual(clasificarZonaCortes(0.25), { zona: 'verde', label: 'Estable / Óptima', criticidad: 'baja' });
    assert.deepEqual(clasificarZonaCortes(0.38), { zona: 'verde', label: 'Estable / Óptima', criticidad: 'baja' });
    assert.deepEqual(clasificarZonaCortes(0.384), { zona: 'verde', label: 'Estable / Óptima', criticidad: 'baja' });
  });

  it('clasifica zona amarilla (0.39 a 0.49)', () => {
    assert.deepEqual(clasificarZonaCortes(0.39), { zona: 'amarilla', label: 'Alerta', criticidad: 'media' });
    assert.deepEqual(clasificarZonaCortes(0.45), { zona: 'amarilla', label: 'Alerta', criticidad: 'media' });
    assert.deepEqual(clasificarZonaCortes(0.49), { zona: 'amarilla', label: 'Alerta', criticidad: 'media' });
    assert.deepEqual(clasificarZonaCortes(0.494), { zona: 'amarilla', label: 'Alerta', criticidad: 'media' });
  });

  it('clasifica zona roja (>= 0.50)', () => {
    assert.deepEqual(clasificarZonaCortes(0.495), { zona: 'roja', label: 'Crítica', criticidad: 'alta' });
    assert.deepEqual(clasificarZonaCortes(0.50), { zona: 'roja', label: 'Crítica', criticidad: 'alta' });
    assert.deepEqual(clasificarZonaCortes(0.85), { zona: 'roja', label: 'Crítica', criticidad: 'alta' });
  });

  it('maneja valores nulos o inválidos devolviendo desconocido', () => {
    assert.deepEqual(clasificarZonaCortes(null), { zona: 'desconocida', label: 'Sin Datos', criticidad: 'ninguna' });
    assert.deepEqual(clasificarZonaCortes(undefined), { zona: 'desconocida', label: 'Sin Datos', criticidad: 'ninguna' });
    assert.deepEqual(clasificarZonaCortes(NaN), { zona: 'desconocida', label: 'Sin Datos', criticidad: 'ninguna' });
  });
});

describe('Capa 2: Fórmulas Industriales e Indicadores', () => {
  it('calcula cortes por kg como cociente de sumas evitando division por cero', () => {
    closeTo(calcularCortesKg(150, 1500), 0.1, 4);
    assert.equal(calcularCortesKg(0, 1500), 0);
    assert.equal(calcularCortesKg(150, 0), null);
    assert.equal(calcularCortesKg(150, null), null);
  });

  it('calcula Pts / 100m² según estándar de 4 puntos', () => {
    closeTo(calcularPts100m2(25, 500), 5.0, 2);
    assert.equal(calcularPts100m2(0, 500), 0);
    assert.equal(calcularPts100m2(25, 0), null);
  });

  it('calcula eficiencia de tejeduría (PONTOS_LIDOS / PONTOS_100% * 100)', () => {
    closeTo(calcularEficienciaTej(320, 360), 88.89, 2);
    assert.equal(calcularEficienciaTej(0, 360), 0);
    assert.equal(calcularEficienciaTej(320, 0), null);
  });

  it('calcula roturas de urdimbre y trama por 100.000 pasadas', () => {
    closeTo(calcularRoturasUrdimbre(5, 250), 2.0, 2);
    closeTo(calcularRoturasTrama(10, 250), 4.0, 2);
    assert.equal(calcularRoturasUrdimbre(5, 0), null);
  });

  it('calcula promedio ponderado por PESO para HVI MIST', () => {
    const fardos = [
      { peso: 100, mic: 4.2, ui: 82.0, sf: 8.5 },
      { peso: 300, mic: 4.6, ui: 84.0, sf: 7.5 }
    ];
    const ponderado = calcularPonderadoHVI(fardos);
    closeTo(ponderado.mic, 4.5, 2);
    closeTo(ponderado.ui, 83.5, 2);
    closeTo(ponderado.sf, 7.75, 2);
  });

  it('retorna nulos si no hay pesos válidos en HVI', () => {
    assert.deepEqual(calcularPonderadoHVI([]), { mic: null, ui: null, sf: null });
    assert.deepEqual(calcularPonderadoHVI([{ peso: 0, mic: 4.2 }]), { mic: null, ui: null, sf: null });
  });
});

describe('Capa 3: Estadísticas Robustas y Alertas de Deriva', () => {
  it('calcula z-score robusto con Mediana y MAD', () => {
    assert.equal(calcularZRobusto(10, 10, 2), 0);
    closeTo(calcularZRobusto(12, 10, 2), 0.6745, 3);
    assert.equal(calcularZRobusto(10, 10, 0), 0);
  });

  it('calcula EWMA para detección de tendencia', () => {
    const serie = [10, 12, 15];
    const ewma = calcularEWMA(serie, 0.2);
    closeTo(ewma, 11.32, 2);
  });

  it('detecta alerta de deriva estadística aunque esté en zona verde', () => {
    const evaluacion = evaluarAlertaDerivaOE({
      cortesKg: 0.28,
      medianaRef: 0.09,
      madRef: 0.03,
      ultimosTurnos: [0.22, 0.25, 0.28]
    });
    assert.equal(evaluacion.enDeriva, true);
    assert.ok(evaluacion.zRobusto >= 3.0);
    assert.ok(evaluacion.alerta.includes('Verde en deriva'));
  });

  it('no alerta si el valor se mantiene dentro de la dispersión esperada', () => {
    const evaluacion = evaluarAlertaDerivaOE({
      cortesKg: 0.10,
      medianaRef: 0.09,
      madRef: 0.03,
      ultimosTurnos: [0.09, 0.10, 0.09]
    });
    assert.equal(evaluacion.enDeriva, false);
  });
});
