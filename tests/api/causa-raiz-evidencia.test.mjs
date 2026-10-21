import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { construirPayloadEvidencia, validarPayloadEvidencia } from '../../backend/services/causaRaiz/evidencia.mjs';

describe('Capa 1 & 2: Contrato causa-raiz-evidence-v1', () => {
  it('construye payload completo con estructura acordada', () => {
    const rawData = {
      filtros: { defectos: ['205'], sector: 'HILANDERIA', base: 'TODAS' },
      ventanas: {
        ancla: '2026-10-20',
        observacion: ['2026-09-22', '2026-10-20'],
        referenciaNoble: ['2025-01-01', '2025-10-31'],
        madurezDias: 9
      },
      cobertura: {
        roladasTotales: 15,
        roladasEnProceso: 4,
        pctRevisadas: 73.3
      },
      oeActivo: [
        { maquina: '03', lado: 'A', titulo: '12.5', rpm: 90000, cortesKg: 0.52, zona: 'roja', z: 4.2 }
      ],
      firmasDetectadas: [
        { id: 'OE-POSICION', confianza: 'alta', diagnostico: 'Causa local OE-03' }
      ],
      roladas: [
        { rolada: '5640', base: 'U12.5-4760', estado: 'en_tejeduria', riesgo: 'alto', cortes_oe: 0.52 }
      ]
    };

    const payload = construirPayloadEvidencia(rawData);

    assert.equal(payload.version, 'causa-raiz-evidence-v1');
    assert.equal(payload.zonas.verdeMax, 0.38);
    assert.equal(payload.zonas.amarillaMax, 0.49);
    assert.equal(payload.zonas.rojaMin, 0.50);
    assert.equal(payload.cobertura.roladasEnProceso, 4);
    assert.equal(payload.oe[0].zona, 'roja');

    // Validación de esquema y contrato
    const validacion = validarPayloadEvidencia(payload);
    assert.equal(validacion.valido, true);
  });

  it('rechaza payloads corruptos o sin versión requerida', () => {
    assert.equal(validarPayloadEvidencia(null).valido, false);
    assert.equal(validarPayloadEvidencia({}).valido, false);
    assert.equal(validarPayloadEvidencia({ version: 'otra-version' }).valido, false);
  });
});
