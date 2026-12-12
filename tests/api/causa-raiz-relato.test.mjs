import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generarLecturaLocal } from '../../backend/services/causaRaiz/relato.mjs';

describe('Lectura del proceso', () => {
  it('prioriza cortes críticos y roladas con mayor acumulado sin afirmar causalidad', () => {
    const relato = generarLecturaLocal({
      cobertura: { roladasTotales: 3, roladasEnProceso: 1 },
      oe: [{ maquina: '07', zona: 'amarilla', cortesKg: 0.41 }, { maquina: '03', lado: 'A', lote: '129', zona: 'roja', cortesKg: 0.52 }],
      roladas: [{ rolada: '10', puntos_revision: 4 }, { rolada: '20', puntos_revision: 12 }, { rolada: '30', puntos_revision: null }]
    });
    assert.equal(relato.nivel, 'roja');
    assert.equal(relato.titulo, 'Open End con desvíos en la semana');
    assert.equal(relato.detalleAlertas[0], 'OE 03 Lado A: 0,52 cortes/kg — Lote 129');
    assert.equal(relato.detalleAlertas[1], 'OE 07: 0,41 cortes/kg — Lote sin informar');
    assert.equal(relato.resumen, '');
    assert.ok(relato.secciones[0].contenido.indexOf('rolada 20') < relato.secciones[0].contenido.indexOf('rolada 10'));
    assert.match(relato.secciones[0].contenido, /volumen revisado/);
    assert.equal(relato.avisoProceso, '1 rolada en proceso');
    assert.match(relato.secciones.find(s => s.id === 'verificar').contenido, /no causas confirmadas/);
  });
  it('no declara estable el proceso cuando faltan datos', () => {
    const relato = generarLecturaLocal();
    assert.equal(relato.nivel, 'sin_datos');
    assert.equal(relato.titulo, 'Falta información de hilatura');
    assert.doesNotMatch(relato.resumen, /estable|normal/i);
  });
  it('distingue ausencia de OE de ausencia de alertas', () => {
    const relato = generarLecturaLocal({ cobertura: { roladasTotales: 1 } });
    assert.equal(relato.nivel, 'sin_datos');
    assert.match(relato.titulo, /Falta información/);
  });
  it('no interpreta cero puntos como revisión pendiente ni garantiza estabilidad global', () => {
    const relato = generarLecturaLocal({ cobertura: { roladasTotales: 1, roladasEnProceso: 0 },
      oe: [{ maquina: '01', zona: 'verde', cortesKg: 0.2 }], roladas: [{ rolada: '1', puntos_revision: 0 }] });
    assert.equal(relato.nivel, 'verde');
    assert.ok(!relato.secciones.some(s => s.id === 'seguimiento'));
    assert.equal(relato.avisoProceso, null);
    assert.match(relato.resumen, /no confirma la estabilidad/);
    assert.match(relato.alcance, /Fuente: tb_produccion_oe/);
  });
});
