import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generarLecturaLocal } from '../../backend/services/causaRaiz/relato.mjs';

describe('Capa 1: Generador de Relato y Lectura Técnica Local', () => {
  it('genera un informe técnico estructurado en 5 secciones cerradas', () => {
    const payload = {
      ventanas: { observacion: ['2026-09-22', '2026-10-20'], madurezDias: 9 },
      cobertura: { roladasTotales: 12, roladasEnProceso: 3, pctRevisadas: 75.0 },
      oe: [
        { maquina: '03', lado: 'A', cortesKg: 0.52, zona: 'roja', label: 'Crítica', rpm: 90000, titulo: '12.5' },
        { maquina: '07', lado: 'U', cortesKg: 0.10, zona: 'verde', label: 'Estable', rpm: 80000, titulo: '10' }
      ],
      firmas: [
        { id: 'OE-POSICION', diagnostico: 'Causa local en máquina 03A', accionSugerida: 'Verificar rotor y purgador', confianza: 'alta' }
      ],
      roladas: [
        { rolada: '5640', estado: 'en_tejeduria', riesgo: 'alto' }
      ]
    };

    const relato = generarLecturaLocal(payload);

    assert.equal(relato.secciones.length, 5);
    assert.equal(relato.secciones[0].titulo, '1. Situación General y Anticipación');
    assert.equal(relato.secciones[1].titulo, '2. Hilandería Open End y Materia Prima');
    assert.equal(relato.secciones[2].titulo, '3. Urdido e Índigo');
    assert.equal(relato.secciones[3].titulo, '4. Tejeduría y Línea Eléctrica');
    assert.equal(relato.secciones[4].titulo, '5. Conclusión y Prioridades del Turno');

    // Verificar que menciona la máquina crítica y la rolada en proceso
    assert.ok(relato.secciones[1].contenido.includes('03'));
    assert.ok(relato.secciones[1].contenido.includes('Crítica'));
    assert.ok(relato.secciones[0].contenido.includes('3 roladas se encuentran en proceso'));
  });
});
