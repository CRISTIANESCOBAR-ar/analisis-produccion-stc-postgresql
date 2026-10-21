/**
 * Servicio integrador de Análisis de Causa Raíz
 * Orquesta la extracción de datos reales, zonificación de OE,
 * cruce de eventos de energía traspolados a OE, evaluación de firmas y generación del relato.
 */

import { clasificarZonaCortes, calcularCortesKg } from './estadistica.mjs';
import { evaluarFirmasCausaRaiz } from './firmas.mjs';
import { construirPayloadEvidencia } from './evidencia.mjs';
import { generarLecturaLocal } from './relato.mjs';

export async function procesarAnalisisCausaRaiz({
  query,
  fechaInicio,
  fechaFin,
  codDefecto = '205',
  base = 'TODAS',
  roladasData = []
}) {
  try {
    // 1. Extraer comportamiento reciente de máquinas Open End
    const sqlOE = `
      SELECT
        maquina,
        lado,
        "TÍTULO" AS titulo,
        rpm,
        SUM(CAST(REPLACE(REPLACE("CORT NAT", '.', ''), ',', '.') AS NUMERIC)) AS cortes_nat,
        SUM(CAST(REPLACE(REPLACE("PROD INFORMADA", '.', ''), ',', '.') AS NUMERIC)) AS prod_kg
      FROM tb_produccion_oe
      WHERE "PROD INFORMADA" IS NOT NULL AND "PROD INFORMADA" <> ''
      GROUP BY maquina, lado, "TÍTULO", rpm
    `;
    const resOE = await query(sqlOE, []);
    const oeRows = resOE?.rows || [];

    // 2. Procesar métricas y zonas universales por máquina OE
    const oeAlertas = oeRows.map(r => {
      const cortesKg = calcularCortesKg(r.cortes_nat, r.prod_kg) || 0;
      const zonaObj = clasificarZonaCortes(cortesKg);
      // Extraer últimos dos dígitos de la máquina si aplica
      const numMaq = r.maquina ? r.maquina.replace(/[^0-9]/g, '').slice(-2) : 'XX';

      return {
        maquina: numMaq,
        lado: r.lado || '',
        titulo: r.titulo || '',
        rpm: r.rpm || '',
        cortesKg: Math.round(cortesKg * 100) / 100,
        zona: zonaObj.zona,
        label: zonaObj.label,
        criticidad: zonaObj.criticidad
      };
    }).sort((a, b) => b.cortesKg - a.cortesKg);

    // 3. Consultar paradas por falta de energía (401 en telares) traspoladas a OE
    const sqlEnergia = `
      SELECT
        COUNT(DISTINCT hora_inicio) AS eventos_401,
        SUM(CAST(REPLACE(duracao, ',', '.') AS NUMERIC)) AS duracion_min
      FROM tb_paradas
      WHERE BTRIM(processo) = 'TEARES' AND CAST(motivo AS INTEGER) = 401
    `;
    const resE = await query(sqlEnergia, []).catch(() => ({ rows: [] }));
    const filaEnergia = resE.rows?.[0] || {};
    const eventos401 = parseInt(filaEnergia.eventos_401 || 0, 10);
    const duracionMin = parseFloat(filaEnergia.duracion_min || 0);

    // 4. Evaluar firmas de diagnóstico
    const maquinaCritica = oeAlertas.find(a => a.zona === 'roja') || oeAlertas[0];
    const contextoFirmas = {
      lote: 'LOTE-ACTIVO',
      maquinaEvaluada: maquinaCritica ? `${maquinaCritica.maquina}${maquinaCritica.lado}` : '',
      cortesMaquina: maquinaCritica?.cortesKg || 0,
      cortesOtrasMaquinasLote: oeAlertas.filter(a => a !== maquinaCritica).map(a => a.cortesKg),
      eventosEnergia401: eventos401,
      duracionEnergiaMin: duracionMin
    };
    const firmas = evaluarFirmasCausaRaiz(contextoFirmas);

    // 5. Detectar estado de roladas (en proceso vs revisadas)
    const roladasConEstado = (roladasData || []).map(r => {
      const tienePuntos = r.puntos_revision !== null && r.puntos_revision !== undefined;
      return {
        ...r,
        estado: tienePuntos ? 'revisada' : 'en_tejeduria',
        riesgo: maquinaCritica?.zona === 'roja' ? 'alto' : 'normal'
      };
    });

    const enProcesoCount = roladasConEstado.filter(r => r.estado === 'en_tejeduria').length;

    // 6. Construir contrato de evidencia
    const evidence = construirPayloadEvidencia({
      ventanas: {
        ancla: new Date().toISOString().slice(0, 10),
        observacion: [fechaInicio || '', fechaFin || ''],
        referenciaNoble: ['2025-01-01', '2025-10-31'],
        madurezDias: 9
      },
      filtros: {
        defectos: [codDefecto],
        sector: 'HILANDERIA',
        base
      },
      cobertura: {
        roladasTotales: roladasConEstado.length,
        roladasEnProceso: enProcesoCount,
        pctRevisadas: roladasConEstado.length > 0
          ? Math.round(((roladasConEstado.length - enProcesoCount) / roladasConEstado.length) * 100)
          : 0
      },
      oeActivo: oeAlertas,
      firmasDetectadas: firmas,
      roladas: roladasConEstado
    });

    // 7. Generar relato estructurado
    const relato = generarLecturaLocal(evidence);

    return {
      success: true,
      oeAlertas,
      firmas,
      evidence,
      relato,
      cobertura: evidence.cobertura
    };
  } catch (error) {
    console.error('Error en procesarAnalisisCausaRaiz:', error);
    return {
      success: false,
      error: error.message || 'Error al procesar análisis automatizado'
    };
  }
}
