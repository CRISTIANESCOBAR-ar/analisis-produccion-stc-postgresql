/**
 * Catálogo de Firmas de Causa Raíz para Hilandería, Urdido, Índigo y Tejeduría.
 * Uncle Bob: Lógica determinística e interpretable. Hipótesis estructuradas.
 */

/**
 * Evalúa las firmas técnicas de causa raíz dado un contexto de hilatura y proceso.
 *
 * @param {object} ctx
 * @param {string} ctx.lote
 * @param {string} [ctx.maquinaEvaluada]
 * @param {number} [ctx.cortesMaquina]
 * @param {number[]} [ctx.cortesOtrasMaquinasLote]
 * @param {number} [ctx.eventosEnergia401]
 * @param {number} [ctx.duracionEnergiaMin]
 * @param {object} [ctx.hvi]
 * @param {number} [ctx.hvi.sf]
 * @param {number} [ctx.hvi.ui]
 * @param {number} [ctx.hvi.str]
 * @param {number} [ctx.hvi.mic]
 * @param {object} [ctx.uster]
 * @param {number} [ctx.uster.neps200]
 * @param {number} [ctx.roturasUrdidoFiacao]
 * @param {string[]} [ctx.motivosRotura]
 * @returns {Array<{ id: string, diagnostico: string, accionSugerida: string, confianza: string, apoyo: string[], contra: string[] }>}
 */
export function evaluarFirmasCausaRaiz(ctx) {
  const firmas = [];

  // 1. Firma OE-ENERGIA-LINEA: Traspolación de parada 401 de telares a la hilatura OE
  if (ctx.eventosEnergia401 && ctx.eventosEnergia401 > 0) {
    firmas.push({
      id: 'OE-ENERGIA-LINEA',
      diagnostico: 'Disrupción eléctrica de planta (parada 401 en telares compartiendo línea de alimentación con Open End). El salto de roturas responde al microcorte o reanudación, no a falla de hilatura.',
      accionSugerida: 'Verificar estabilidad de línea y no penalizar ni modificar parámetros de hilatura en ese turno.',
      confianza: 'alta',
      apoyo: [`Parada 401 registrada en telar (${ctx.eventosEnergia401} evento/s, ${ctx.duracionEnergiaMin || 0} min)`],
      contra: []
    });
  }

  // 2. Firma OE-POSICION: Desvío concentrado en una sola máquina/lado OE
  if (ctx.cortesMaquina !== undefined && ctx.cortesMaquina >= 0.39) {
    const otras = ctx.cortesOtrasMaquinasLote || [];
    const otrasSonBajas = otras.length > 0 && otras.every(c => c < 0.30);

    if (otrasSonBajas) {
      firmas.push({
        id: 'OE-POSICION',
        diagnostico: `Causa local de hilatura en máquina ${ctx.maquinaEvaluada || ''}: mientras el lote ${ctx.lote} hila normal en otras posiciones, esta máquina concentra los cortes.`,
        accionSugerida: 'Inspeccionar estado del rotor, cilindro desbrozador, canal de alimentación y calibración del purgador.',
        confianza: 'alta',
        apoyo: [
          `Cortes en máquina ${ctx.maquinaEvaluada}: ${ctx.cortesMaquina.toFixed(2)} cortes/kg`,
          `Otras máquinas del lote ${ctx.lote}: ${otras.map(o => o.toFixed(2)).join(', ')} cortes/kg`
        ],
        contra: []
      });
    }
  }

  // 3. Firma MP-MEZCLA: Desvío generalizado en varias máquinas con la misma mezcla
  if (ctx.cortesMaquina !== undefined && ctx.cortesMaquina >= 0.39) {
    const otras = ctx.cortesOtrasMaquinasLote || [];
    const otrasTambienAltas = otras.length > 0 && otras.some(c => c >= 0.38);
    const fibraCritica = ctx.hvi && (ctx.hvi.sf >= 10.0 || ctx.hvi.ui < 80.5 || (ctx.hvi.str && ctx.hvi.str < 27.5));

    if (otrasTambienAltas || fibraCritica) {
      firmas.push({
        id: 'MP-MEZCLA',
        diagnostico: `Mezcla de algodón con menor nobleza o mayor variabilidad afectando en simultáneo a varias máquinas que procesan el lote ${ctx.lote}.`,
        accionSugerida: 'Revisar la secuencia de fardos en blendomat y los parámetros de apertura y limpieza en sala de preparación.',
        confianza: 'alta',
        apoyo: [
          `Cortes generalizados en máquinas del lote: ${[ctx.cortesMaquina, ...otras].map(c => c.toFixed(2)).join(', ')} cortes/kg`,
          ...(ctx.hvi?.sf ? [`Fibra corta (SF): ${ctx.hvi.sf}%`] : []),
          ...(ctx.hvi?.ui ? [`Uniformidad (UI): ${ctx.hvi.ui}%`] : [])
        ],
        contra: []
      });
    }
  }

  // 4. Firma HILO-NEPS: Neps altos con micronaire bajo (riesgo de puntos claros)
  if (ctx.uster?.neps200 && ctx.uster.neps200 >= 150 && ctx.hvi?.mic && ctx.hvi.mic <= 3.6) {
    firmas.push({
      id: 'HILO-NEPS',
      diagnostico: 'Neps de hilatura elevados combinados con micronaire bajo (algodón inmaduro). Alto riesgo de manifestación de puntos claros que no fijan índigo en teñido.',
      accionSugerida: 'Verificar guarnición de cardas y regularidad del desbrozador; alertar al sector de teñido sobre posible falta de absorción.',
      confianza: 'media',
      apoyo: [
        `Neps +200%: ${ctx.uster.neps200}/km`,
        `Micronaire: ${ctx.hvi.mic}`
      ],
      contra: []
    });
  }

  // 5. Firma URD-HILANDERIA: Roturas en urdido con imputación a hilandería
  if (ctx.roturasUrdidoFiacao && ctx.roturasUrdidoFiacao >= 3) {
    firmas.push({
      id: 'URD-HILANDERIA',
      diagnostico: `Roturas en urdidora imputadas a hilatura (${ctx.roturasUrdidoFiacao} paradas). Confirma aguas abajo la debilidad o fallas en el bobinado del hilo OE.`,
      accionSugerida: 'Revisar tensión de bobinado en OE y verificar ensayo Tensorapid para descartar puntos débiles.',
      confianza: 'alta',
      apoyo: (ctx.motivosRotura || []).map(m => `Motivo: ${m}`),
      contra: []
    });
  }

  return firmas;
}
