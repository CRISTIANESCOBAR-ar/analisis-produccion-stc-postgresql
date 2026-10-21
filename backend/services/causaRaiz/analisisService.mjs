/**
 * Servicio integrador de Análisis de Causa Raíz
 * Enfoque de planta: Síntesis ejecutiva por excepción (solo desvíos relevantes),
 * vinculando estrictamente las máquinas OE que alimentaron las roladas filtradas.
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
    // 1. Extraer los lotes y máquinas OE que realmente participan de estas roladas
    const lotesSet = new Set();
    const maquinasUrdSet = new Set();

    for (const r of roladasData) {
      if (r.lotes_oe) {
        r.lotes_oe.split(',').forEach(l => {
          const t = l.trim();
          if (t) lotesSet.add(t);
        });
      }
      if (r.maq_oe) {
        r.maq_oe.split(',').forEach(m => {
          const t = m.trim();
          if (t) maquinasUrdSet.add(t);
        });
      }
    }

    const lotesArray = Array.from(lotesSet);
    const maquinasUrdArray = Array.from(maquinasUrdSet);

    // 2. Extraer comportamiento OE filtrado por los lotes de estas roladas
    let whereOE = 'WHERE "PROD INFORMADA" IS NOT NULL AND "PROD INFORMADA" <> \'\'';
    const paramsOE = [];
    if (lotesArray.length > 0) {
      const placeholders = lotesArray.map((_, i) => `$${i + 1}`).join(', ');
      whereOE += ` AND LTRIM("LOTE PRODUC", '0') IN (${placeholders})`;
      paramsOE.push(...lotesArray);
    }

    const sqlOE = `
      SELECT
        maquina,
        lado,
        "TÍTULO" AS titulo,
        LTRIM("LOTE PRODUC", '0') AS lote,
        rpm,
        SUM(CAST(REPLACE(REPLACE("CORT NAT", '.', ''), ',', '.') AS NUMERIC)) AS cortes_nat,
        SUM(CAST(REPLACE(REPLACE("PROD INFORMADA", '.', ''), ',', '.') AS NUMERIC)) AS prod_kg
      FROM tb_produccion_oe
      ${whereOE}
      GROUP BY maquina, lado, "TÍTULO", LTRIM("LOTE PRODUC", '0'), rpm
    `;
    const resOE = await query(sqlOE, paramsOE);
    const oeRows = resOE?.rows || [];

    // 3. Procesar métricas OE y zonificar
    const todasOE = oeRows.map(r => {
      const cortesKg = calcularCortesKg(r.cortes_nat, r.prod_kg) || 0;
      const zonaObj = clasificarZonaCortes(cortesKg);
      const numMaq = r.maquina ? r.maquina.replace(/[^0-9]/g, '').slice(-2) : 'XX';

      return {
        maquina: numMaq,
        lado: r.lado || '',
        lote: r.lote || '',
        titulo: r.titulo || '',
        rpm: r.rpm || '',
        cortesKg: Math.round(cortesKg * 100) / 100,
        zona: zonaObj.zona,
        label: zonaObj.label,
        criticidad: zonaObj.criticidad
      };
    }).sort((a, b) => b.cortesKg - a.cortesKg);

    // Agrupar por máquina + lado para el semáforo y diagnóstico
    const maqMap = new Map();
    for (const item of todasOE) {
      const key = `${item.maquina}${item.lado ? item.lado : ''}`;
      if (!maqMap.has(key)) {
        maqMap.set(key, { ...item, key });
      } else {
        const exist = maqMap.get(key);
        if (item.cortesKg > exist.cortesKg) {
          maqMap.set(key, { ...item, key });
        }
      }
    }
    const oeAgrupadas = Array.from(maqMap.values()).sort((a, b) => b.cortesKg - a.cortesKg);

    // 4. Paradas por falta de energía (401 en telares) traspoladas a OE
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

    // 5. Evaluar firmas de diagnóstico enfocadas en las máquinas con desvío
    const maquinaCritica = oeAgrupadas.find(a => a.zona === 'roja') || oeAgrupadas.find(a => a.zona === 'amarilla');
    const contextoFirmas = {
      lote: maquinaCritica?.lote || lotesArray[0] || 'Lote en curso',
      maquinaEvaluada: maquinaCritica ? `${maquinaCritica.maquina}${maquinaCritica.lado}` : '',
      cortesMaquina: maquinaCritica?.cortesKg || 0,
      cortesOtrasMaquinasLote: oeAgrupadas.filter(a => a !== maquinaCritica).map(a => a.cortesKg),
      eventosEnergia401: eventos401,
      duracionEnergiaMin: duracionMin
    };
    const firmas = evaluarFirmasCausaRaiz(contextoFirmas);

    // 6. Estado de roladas (en proceso vs revisadas) y roladas con mayor impacto
    const roladasConEstado = (roladasData || []).map(r => {
      const tienePuntos = r.puntos_revision !== null && r.puntos_revision !== undefined && Number(r.puntos_revision) > 0;
      return {
        ...r,
        estado: r.puntos_revision != null ? 'revisada' : 'en_tejeduria',
        riesgo: maquinaCritica?.zona === 'roja' ? 'alto' : 'normal'
      };
    });

    const enProcesoCount = roladasConEstado.filter(r => r.estado === 'en_tejeduria').length;

    // Roladas con mayores puntos de defecto para el relato
    const roladasTopDefectos = [...roladasConEstado]
      .filter(r => Number(r.puntos_revision) > 0)
      .sort((a, b) => Number(b.puntos_revision) - Number(a.puntos_revision))
      .slice(0, 3)
      .map(r => `Rolada ${r.rolada} (${r.puntos_revision} pts, Base ${r.base || '-'})`);

    // 7. Construir evidencia para IA / Contrato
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
      oeActivo: oeAgrupadas,
      firmasDetectadas: firmas,
      roladas: roladasConEstado,
      roladasTop: roladasTopDefectos,
      lotesConsultados: lotesArray
    });

    // 8. Generar relato conciso y técnico
    const relato = generarLecturaLocal(evidence);

    return {
      success: true,
      oeAlertas: oeAgrupadas,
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
