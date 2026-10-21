import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { procesarAnalisisCausaRaiz } from '../../backend/services/causaRaiz/analisisService.mjs';

describe('Capa 1 & 2: Servicio de Orquestación de Análisis Causa Raíz', () => {
  it('procesa correctamente roladas, detecta semáforos OE y genera diagnóstico de 5 secciones', async () => {
    // Mock de query runner
    const mockQuery = async (sql, values) => {
      if (sql.includes('tb_produccion_oe')) {
        // Retornar datos mock de OE
        return {
          rows: [
            { maquina: '03', lado: 'A', titulo: '12.5', rpm: '90000', cortes_nat: '260', prod_kg: '500' }, // 0.52 -> Roja
            { maquina: '07', lado: 'U', titulo: '10', rpm: '80000', cortes_nat: '80', prod_kg: '1000' }   // 0.08 -> Verde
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
      codDefecto: '205',
      roladasData: [
        { rolada: '5640', base: 'U12.5-4760', lotes_oe: '129', maq_oe: '3, 7', puntos_revision: 12 }
      ]
    });

    assert.equal(resultado.success, true);
    assert.ok(resultado.evidence);
    assert.equal(resultado.evidence.version, 'causa-raiz-evidence-v1');
    assert.ok(resultado.relato);
    assert.equal(resultado.relato.secciones.length, 5);
    assert.ok(resultado.oeAlertas.some(a => a.zona === 'roja'));
  });
});
