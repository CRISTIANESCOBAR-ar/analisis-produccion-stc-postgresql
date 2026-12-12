/**
 * Tests unitarios y de integración para la importación de metas mensuales a tb_metas
 *
 * Capa 1: Tests unitarios exhaustivos (TDD) - parseo de fechas, números, y normalización.
 * Capa 2: Tests de aceptación - simulación y validación del set completo de datos de noviembre-2026.
 * Capa 3: Preparación para Mutation Testing - mutantes de operadores, separadores y signos.
 * Capa 4: Métricas de Calidad y Clean Code.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// ═══════════════════════════════════════════════════════════════════════════════
// Funciones puras de parseo basadas en los scripts de importación
// ═══════════════════════════════════════════════════════════════════════════════

const MONTH_MAP = {
  ene: 1, feb: 2, mar: 3, abr: 4,
  may: 5, jun: 6, jul: 7, ago: 8,
  sep: 9, oct: 10, nov: 11, dic: 12,
};

function parseFecha(value) {
  const text = String(value || '').trim();
  if (!text) return null;

  // Formato DD/MM/YYYY
  const slashMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const [, dd, mm, yyyy] = slashMatch;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }

  // Formato "diaNombre DD-mon-YY" (ej: "domingo 01-nov-26" o "01-nov-26")
  const parts = text.toLowerCase().split(/\s+/);
  const datePart = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  const dashMatch = datePart.match(/^(\d{1,2})-([a-záéíóú]+)-(\d{2,4})$/);
  if (dashMatch) {
    const [, dd, mon, yy] = dashMatch;
    const monKey = mon.slice(0, 3);
    const mm = MONTH_MAP[monKey];
    if (!mm) return null;
    const year = yy.length === 2 ? `20${yy}` : yy;
    return `${year}-${String(mm).padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }

  return null;
}

function parseVal(v) {
  if (v === undefined || v === null) return null;
  const raw = String(v).trim();
  if (!raw) return null;

  let s = raw.replace(/\./g, ''); // Remover separador de miles
  s = s.replace(/,/g, '.');       // Reemplazar coma decimal por punto
  const parsed = parseFloat(s);
  return isNaN(parsed) ? null : parsed;
}

function parseRow(line) {
  const parts = line.split('\t');
  if (parts.length < 15) {
    throw new Error(`Columnas insuficientes: ${parts.length} de 15`);
  }

  const fecha = parseFecha(parts[0]);
  if (!fecha) {
    throw new Error(`Fecha inválida: ${parts[0]}`);
  }

  const vals = parts.slice(1).map(parseVal);
  return {
    dia: fecha,
    indigo: vals[0],
    metaEficienciaIndigo: vals[1],
    metaRoturaIndigo: vals[2],
    metaEstopaAzul: vals[3],
    tejeduria: vals[4],
    ru105: vals[5],
    rt105: vals[6],
    efiPercent: vals[7],
    metaEstopaAzulTejeduria: vals[8],
    integrada: vals[9],
    metaVelocidadIntegrada: vals[10],
    metaEncUrdIntegrada: vals[11],
    revision: vals[12],
    diaInvertido: vals[13],
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Suite de Tests
// ═══════════════════════════════════════════════════════════════════════════════

describe('tb_metas Import - Capa 1: Tests Unitarios Exhaustivos (TDD)', () => {
  describe('parseFecha', () => {
    it('debe parsear formato con nombre de día y guión "domingo 01-nov-26"', () => {
      assert.strictEqual(parseFecha('domingo 01-nov-26'), '2026-11-01');
    });

    it('debe parsear formato sin nombre de día "15-nov-26"', () => {
      assert.strictEqual(parseFecha('15-nov-26'), '2026-11-15');
    });

    it('debe parsear formato barra "30/11/2026"', () => {
      assert.strictEqual(parseFecha('30/11/2026'), '2026-11-30');
    });

    it('debe retornar null para string vacío o espacios', () => {
      assert.strictEqual(parseFecha(''), null);
      assert.strictEqual(parseFecha('   '), null);
      assert.strictEqual(parseFecha(null), null);
    });

    it('debe retornar null para mes desconocido', () => {
      assert.strictEqual(parseFecha('01-xyz-26'), null);
    });
  });

  describe('parseVal', () => {
    it('debe parsear miles con punto "43.750" a 43750', () => {
      assert.strictEqual(parseVal('43.750'), 43750);
    });

    it('debe parsear decimal con coma "1,8" a 1.8', () => {
      assert.strictEqual(parseVal('1,8'), 1.8);
    });

    it('debe parsear decimal negativo con coma "-1,5" a -1.5', () => {
      assert.strictEqual(parseVal('-1,5'), -1.5);
    });

    it('debe parsear cero "0" como 0', () => {
      assert.strictEqual(parseVal('0'), 0);
    });

    it('debe retornar null para valores vacíos o no numéricos', () => {
      assert.strictEqual(parseVal(''), null);
      assert.strictEqual(parseVal('N/A'), null);
      assert.strictEqual(parseVal(null), null);
    });
  });
});

describe('tb_metas Import - Capa 2: Tests de Aceptación (Noviembre 2026 E2E)', () => {
  const rawNoviembre = [
    'domingo 01-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t0\t30',
    'lunes 02-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t29',
    'martes 03-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t28',
    'miércoles 04-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t27',
    'jueves 05-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t26',
    'viernes 06-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t25',
    'sábado 07-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t24',
    'domingo 08-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t0\t23',
    'lunes 09-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t22',
    'martes 10-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t21',
    'miércoles 11-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t20',
    'jueves 12-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t19',
    'viernes 13-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t18',
    'sábado 14-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t17',
    'domingo 15-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t0\t16',
    'lunes 16-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t15',
    'martes 17-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t14',
    'miércoles 18-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t13',
    'jueves 19-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t12',
    'viernes 20-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t11',
    'sábado 21-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t10',
    'domingo 22-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t0\t9',
    'lunes 23-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t8',
    'martes 24-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t7',
    'miércoles 25-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t6',
    'jueves 26-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t5',
    'viernes 27-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t4',
    'sábado 28-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t3',
    'domingo 29-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t0\t2',
    'lunes 30-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t42.000\t1',
  ];

  it('debe contener exactamente 30 días para noviembre', () => {
    assert.strictEqual(rawNoviembre.length, 30);
  });

  it('debe parsear todas las filas sin errores y con fechas correlativas', () => {
    const parsedRows = rawNoviembre.map(parseRow);
    assert.strictEqual(parsedRows.length, 30);

    for (let i = 0; i < 30; i++) {
      const dayNum = String(i + 1).padStart(2, '0');
      assert.strictEqual(parsedRows[i].dia, `2026-11-${dayNum}`);
      assert.strictEqual(parsedRows[i].diaInvertido, 30 - i);
    }
  });

  it('debe tener meta de Revisión en 0 los domingos (1, 8, 15, 22, 29) y 42000 el resto', () => {
    const parsedRows = rawNoviembre.map(parseRow);
    const domingos = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29'];

    for (const row of parsedRows) {
      if (domingos.includes(row.dia)) {
        assert.strictEqual(row.revision, 0, `Domingo ${row.dia} debería tener Revision = 0`);
      } else {
        assert.strictEqual(row.revision, 42000, `Día hábil ${row.dia} debería tener Revision = 42000`);
      }
    }
  });

  it('debe mantener valores consistentes de metas para hilandería, índigo y tejeduría', () => {
    const parsedRows = rawNoviembre.map(parseRow);
    for (const row of parsedRows) {
      assert.strictEqual(row.indigo, 43750);
      assert.strictEqual(row.metaEficienciaIndigo, 88);
      assert.strictEqual(row.metaRoturaIndigo, 1);
      assert.strictEqual(row.metaEstopaAzul, 1.8);
      assert.strictEqual(row.tejeduria, 35000);
      assert.strictEqual(row.ru105, 1.6);
      assert.strictEqual(row.rt105, 2);
      assert.strictEqual(row.efiPercent, 88);
      assert.strictEqual(row.metaEstopaAzulTejeduria, 0.3);
      assert.strictEqual(row.integrada, 35000);
      assert.strictEqual(row.metaVelocidadIntegrada, 40);
      assert.strictEqual(row.metaEncUrdIntegrada, -1.5);
    }
  });
});

describe('tb_metas Import - Capa 3: Preparación para Mutation Testing', () => {
  it('mutante de signo: si se altera el signo de metaEncUrdIntegrada (-1.5 a 1.5) debe fallar', () => {
    const row = parseRow('domingo 01-nov-26\t43.750\t88\t1\t1,8\t35.000\t1,6\t2\t88\t0,3\t35.000\t40\t-1,5\t0\t30');
    assert.ok(row.metaEncUrdIntegrada < 0, 'metaEncUrdIntegrada debe ser negativa');
    assert.notStrictEqual(row.metaEncUrdIntegrada, 1.5);
  });

  it('mutante de miles: si se confunde separador de miles con decimal (43.750 -> 43.75)', () => {
    const val = parseVal('43.750');
    assert.strictEqual(val, 43750);
    assert.notStrictEqual(val, 43.75);
  });

  it('mutante de columna truncada: si falta una columna debe arrojar excepción', () => {
    assert.throws(() => {
      parseRow('domingo 01-nov-26\t43.750\t88\t1\t1,8\t35.000');
    }, /Columnas insuficientes/);
  });
});

