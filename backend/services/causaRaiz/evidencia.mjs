/**
 * Generador y validador del contrato causa-raiz-evidence-v1
 * Limpio, estructurado y listo para el análisis determinístico y narrativa IA.
 */

export function construirPayloadEvidencia(input = {}) {
  const ancla = input.ventanas?.ancla || new Date().toISOString().slice(0, 10);

  return {
    version: 'causa-raiz-evidence-v1',
    generadoEn: new Date().toISOString(),
    ventanas: {
      ancla,
      observacion: input.ventanas?.observacion || [],
      oe: input.ventanas?.oe || null,
      referenciaNoble: input.ventanas?.referenciaNoble || ['2025-01-01', '2025-10-31'],
      madurezDias: input.ventanas?.madurezDias || 9
    },
    zonas: {
      verdeMax: 0.38,
      amarillaMax: 0.49,
      rojaMin: 0.50,
      criterio: 'universal_cortes_kg'
    },
    filtros: {
      defectos: input.filtros?.defectos || ['205'],
      sector: input.filtros?.sector || 'HILANDERIA',
      base: input.filtros?.base || 'TODAS'
    },
    cobertura: {
      roladasTotales: input.cobertura?.roladasTotales || 0,
      roladasEnProceso: input.cobertura?.roladasEnProceso || 0,
      pctRevisadas: input.cobertura?.pctRevisadas || 0
    },
    oe: input.oeActivo || [],
    firmas: input.firmasDetectadas || [],
    roladas: input.roladas || []
  };
}

export function validarPayloadEvidencia(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valido: false, error: 'Payload nulo o no es un objeto' };
  }

  if (payload.version !== 'causa-raiz-evidence-v1') {
    return { valido: false, error: 'Versión de evidencia no soportada' };
  }

  if (!payload.zonas || payload.zonas.rojaMin !== 0.50) {
    return { valido: false, error: 'Definición de zonas inválida' };
  }

  return { valido: true };
}
