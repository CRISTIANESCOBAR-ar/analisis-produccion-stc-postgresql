import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { procesarAnalisisCausaRaiz } from '../../backend/services/causaRaiz/analisisService.mjs';

describe('Capa 1 & 2: Servicio de Orquestación de Análisis Causa Raíz', () => {
  it('vincula las alertas OE y las roladas con la lectura priorizada', async () => {
    // Mock de query runner
    const mockQuery = async (sql, values) => {
      if (sql.includes('tb_produccion_oe')) {
        assert.deepEqual(values, ['2026-10-14', '2026-10-20']);
        // Retornar datos mock de OE
        return {
          rows: [
            { fecha: '2026-10-20', maquina: '03', lado: 'A', lote: '132', cortes_nat: '260', prod_kg: '500' },
            { fecha: '2026-10-20', maquina: '07', lado: 'U', lote: '133', cortes_nat: '80', prod_kg: '1000' }
          ]
        };
      }
      if (sql.includes('tb_paradas')) {
        return { rows: [{ eventos_401: '1', duracion_min: '30' }] };
      }
      if (sql.includes('tb_calidad_fibra')) {
        return { rows: [{ LOTE_FIAC: '129', peso: '500', UI: '83.2', SF: '7.9', MIC: '4.2' }] };
      }
      return { rows: [] };
    };

    const resultado = await procesarAnalisisCausaRaiz({
      query: mockQuery,
      fechaInicio: '2026-09-22',
      fechaFin: '2026-10-20',
      ahora: new Date('2026-10-21T12:00:00Z'),
      codDefecto: '205',
      roladasData: [
        { rolada: '5640', base: 'U12.5-4760', lotes_oe: '129', maq_oe: '3, 7', puntos_revision: 12 }
      ]
    });

    assert.equal(resultado.success, true);
    assert.ok(resultado.evidence);
    assert.equal(resultado.evidence.version, 'causa-raiz-evidence-v1');
    assert.ok(resultado.relato);
    assert.equal(resultado.relato.nivel, 'roja');
    assert.match(resultado.relato.detalleAlertas[0], /OE 03 Lado A/);
    assert.match(resultado.relato.secciones.find(s => s.id === 'impacto').contenido, /5640/);
    assert.ok(resultado.oeAlertas.some(a => a.zona === 'roja'));
    assert.equal(resultado.evidence.ventanas.oe.fin, '2026-10-20');
    assert.match(resultado.relato.detalleAlertas[0], /20\/10\/2026.*Historial insuficiente/);
    assert.equal(resultado.firmas.length, 0);
  });
});
