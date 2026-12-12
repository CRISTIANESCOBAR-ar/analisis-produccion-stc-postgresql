import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRangoRoladasRow,
  buildRangoRoladasQuery,
  formatRangoRoladasText
} from '../../backend/services/partidaTejeduriaService.mjs';

describe('Partida Tejeduria Service - Capa 1: Tests Unitarios Exhaustivos (TDD)', () => {
  describe('parseRangoRoladasRow', () => {
    it('debe parsear correctamente un registro válido de la base de datos', () => {
      const raw = {
        min_rolada: '4875',
        max_rolada: '5649',
        total_roladas: '774',
        fecha_min_inicio: '08/01/2024',
        fecha_min_fin: '10/01/2024',
        fecha_max_inicio: '16/10/2026',
        fecha_max_fin: '17/10/2026'
      };

      const result = parseRangoRoladasRow(raw);

      assert.deepEqual(result, {
        roladaMinima: '4875',
        roladaMaxima: '5649',
        totalRoladas: 774,
        fechasMinima: {
          inicio: '08/01/2024',
          fin: '10/01/2024'
        },
        fechasMaxima: {
          inicio: '16/10/2026',
          fin: '17/10/2026'
        }
      });
    });

    it('debe manejar valores nulos o fila vacía devolviendo valores por defecto seguros', () => {
      const result = parseRangoRoladasRow(null);

      assert.equal(result.roladaMinima, null);
      assert.equal(result.roladaMaxima, null);
      assert.equal(result.totalRoladas, 0);
      assert.deepEqual(result.fechasMinima, { inicio: null, fin: null });
      assert.deepEqual(result.fechasMaxima, { inicio: null, fin: null });
    });

    it('debe manejar campos faltantes o indefinidos con fallback a null', () => {
      const raw = { min_rolada: '4875' };
      const result = parseRangoRoladasRow(raw);

      assert.equal(result.roladaMinima, '4875');
      assert.equal(result.roladaMaxima, null);
      assert.equal(result.totalRoladas, 0);
    });
  });

  describe('formatRangoRoladasText', () => {
    it('debe formatear texto descriptivo con fechas completas', () => {
      const data = {
        roladaMinima: '4875',
        roladaMaxima: '5649',
        totalRoladas: 774,
        fechasMinima: { inicio: '08/01/2024', fin: '10/01/2024' },
        fechasMaxima: { inicio: '16/10/2026', fin: '17/10/2026' }
      };

      const text = formatRangoRoladasText(data);

      assert.match(text, /4875/);
      assert.match(text, /08\/01\/2024/);
      assert.match(text, /5649/);
      assert.match(text, /17\/10\/2026/);
    });

    it('debe formatear cuando inicio y fin de una rolada son la misma fecha', () => {
      const data = {
        roladaMinima: '4875',
        roladaMaxima: '5649',
        totalRoladas: 774,
        fechasMinima: { inicio: '08/01/2024', fin: '08/01/2024' },
        fechasMaxima: { inicio: '17/10/2026', fin: '17/10/2026' }
      };

      const text = formatRangoRoladasText(data);
      assert.match(text, /08\/01\/2024/);
    });

    it('debe retornar mensaje de indisponibilidad si no hay roladas', () => {
      const text = formatRangoRoladasText(null);
      assert.match(text, /No hay roladas registradas/i);
    });
  });

  describe('buildRangoRoladasQuery', () => {
    it('debe contener CTEs y filtro para SELETOR = INDIGO', () => {
      const query = buildRangoRoladasQuery();
      assert.match(query, /"?SELETOR"?\s*=\s*'INDIGO'/i);
      assert.match(query, /tb_produccion/i);
      assert.match(query, /MIN\("ROLADA"::bigint\)/i);
      assert.match(query, /MAX\("ROLADA"::bigint\)/i);
    });
  });
});

describe('Partida Tejeduria Service - Capa 2: Tests de Aceptación (Integración con Mock DB)', () => {
  it('debe ejecutar la consulta y procesar correctamente los datos desde un pool mockeado', async () => {
    const mockDb = {
      query: async (sql) => {
        assert.match(sql, /tb_produccion/i);
        return {
          rows: [{
            min_rolada: '4875',
            max_rolada: '5649',
            total_roladas: '774',
            fecha_min_inicio: '08/01/2024',
            fecha_min_fin: '10/01/2024',
            fecha_max_inicio: '16/10/2026',
            fecha_max_fin: '17/10/2026'
          }]
        };
      }
    };

    const { getRangoRoladasIndigo } = await import('../../backend/services/partidaTejeduriaService.mjs');
    const res = await getRangoRoladasIndigo(mockDb);

    assert.equal(res.success, true);
    assert.equal(res.data.roladaMinima, '4875');
    assert.equal(res.data.roladaMaxima, '5649');
    assert.equal(res.data.totalRoladas, 774);
  });

  it('debe capturar errores de base de datos sin propagar excepciones no controladas', async () => {
    const mockDbError = {
      query: async () => {
        throw new Error('Database connection failed');
      }
    };

    const { getRangoRoladasIndigo } = await import('../../backend/services/partidaTejeduriaService.mjs');
    const res = await getRangoRoladasIndigo(mockDbError);

    assert.equal(res.success, false);
    assert.match(res.error, /Database connection failed/);
  });
});

describe('Partida Tejeduria Service - Capa 3: Preparación para Mutation Testing', () => {
  it('mutante: si se altera el operador o fallback de totalRoladas, debe fallar', () => {
    const raw = { total_roladas: '0' };
    const parsed = parseRangoRoladasRow(raw);
    assert.equal(parsed.totalRoladas, 0);

    const rawNull = { total_roladas: null };
    const parsedNull = parseRangoRoladasRow(rawNull);
    assert.equal(parsedNull.totalRoladas, 0);
  });

  it('mutante: si formatRangoRoladasText omite el rango de fechas cuando inicio != fin', () => {
    const data = {
      roladaMinima: '4875',
      roladaMaxima: '5649',
      totalRoladas: 774,
      fechasMinima: { inicio: '08/01/2024', fin: '10/01/2024' },
      fechasMaxima: { inicio: '16/10/2026', fin: '17/10/2026' }
    };
    const text = formatRangoRoladasText(data);
    assert.ok(text.includes('08/01/2024 al 10/01/2024'), 'Debe mostrar "al" para rango de fechas distintas');
  });

  it('mutante: si formatRangoRoladasText muestra fecha única cuando inicio === fin', () => {
    const data = {
      roladaMinima: '4875',
      roladaMaxima: '5649',
      totalRoladas: 774,
      fechasMinima: { inicio: '08/01/2024', fin: '08/01/2024' },
      fechasMaxima: { inicio: '16/10/2026', fin: '16/10/2026' }
    };
    const text = formatRangoRoladasText(data);
    assert.ok(!text.includes('08/01/2024 al 08/01/2024'), 'No debe repetir fecha si inicio === fin');
  });
});
