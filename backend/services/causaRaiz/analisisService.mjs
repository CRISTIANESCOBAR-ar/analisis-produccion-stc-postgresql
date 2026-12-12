/** Análisis operativo semanal de todas las Open End, independiente de los lotes de la tabla. */
import { construirPayloadEvidencia } from './evidencia.mjs';
import { generarLecturaLocal } from './relato.mjs';
import { ventanaSemanalOE, construirQueryEvolucionOE, analizarEvolucionOE } from './evolucionOE.mjs';

export async function procesarAnalisisCausaRaiz({
  query, fechaInicio, fechaFin, codDefecto = '205', base = 'TODAS', roladasData = [], ahora = new Date()
}) {
  try {
    const ventana = ventanaSemanalOE(fechaFin, ahora);
    const { sql, values } = construirQueryEvolucionOE(ventana);
    const resultado = await query(sql, values);
    const oe = analizarEvolucionOE(resultado?.rows || [], ventana);
    const roladas = roladasData.map(r => ({ ...r,
      estado: r.puntos_revision != null ? 'revisada' : 'en_tejeduria'
    }));
    const pendientes = roladas.filter(r => r.estado === 'en_tejeduria').length;
    const evidence = construirPayloadEvidencia({
      ventanas: { ancla: ventana.fin, observacion: [fechaInicio || '', fechaFin || ''], oe: ventana },
      filtros: { defectos: codDefecto.split(','), sector: 'HILANDERIA', base },
      cobertura: { roladasTotales: roladas.length, roladasEnProceso: pendientes,
        pctRevisadas: roladas.length ? Math.round((roladas.length - pendientes) / roladas.length * 100) : 0 },
      oeActivo: oe, firmasDetectadas: [], roladas
    });
    return { success: true, oeAlertas: oe, firmas: [], evidence,
      relato: generarLecturaLocal(evidence), cobertura: evidence.cobertura };
  } catch (error) {
    console.error('Error en procesarAnalisisCausaRaiz:', error);
    return { success: false, error: error.message || 'Error al procesar análisis automatizado' };
  }
}
