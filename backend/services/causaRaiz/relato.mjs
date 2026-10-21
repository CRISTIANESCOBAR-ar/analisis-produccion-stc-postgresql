/**
 * Módulo de generación de narrativa técnica industrial.
 * Redacción clara, ejecutiva y en vocabulario textil rioplatense.
 * Directo al grano: Señal de Alerta -> Impacto -> Hipótesis Técnica -> Acción Inmediata.
 */

export function generarLecturaLocal(payload = {}) {
  const oe = payload.oe || [];
  const cobertura = payload.cobertura || {};
  const firmas = payload.firmas || [];
  const roladasTop = payload.roladasTop || [];
  const lotes = payload.lotesConsultados || [];

  const rojas = oe.filter(m => m.zona === 'roja');
  const amarillas = oe.filter(m => m.zona === 'amarilla');
  const enProceso = cobertura.roladasEnProceso || 0;

  // 1. Diagnóstico Ejecutivo & Anticipación
  let sec1 = '';
  if (rojas.length > 0) {
    sec1 = `Alerta Crítica en Hilandería: ${rojas.map(r => `OE-${r.maquina}${r.lado || ''} (${r.cortesKg} cort/kg)`).join(', ')} supera el límite máximo de 0,50 cortes/kg. `;
  } else if (amarillas.length > 0) {
    sec1 = `Alerta Preventiva en Hilandería: ${amarillas.map(r => `OE-${r.maquina}${r.lado || ''} (${r.cortesKg} cort/kg)`).join(', ')} opera en zona amarilla (0,39 a 0,49 cort/kg). `;
  } else {
    sec1 = `Hilandería Estable: Las máquinas de Open End asociadas operan por debajo de 0,38 cortes/kg sin desvíos críticos. `;
  }

  if (enProceso > 0) {
    sec1 += `Anticipación: Hay ${enProceso} roladas en tránsito o en proceso de tejeduría producidas con estos hilos; monitorear su llegada a inspección física antes del cierre de partida.`;
  }

  // 2. Hilandería Open End y Materia Prima
  let sec2 = '';
  if (rojas.length > 0 || amarillas.length > 0) {
    const desvios = [...rojas, ...amarillas];
    sec2 = `Se identifican desvíos en ${desvios.length} posición(es): ${desvios.map(m => `OE-${m.maquina}${m.lado || ''} a ${m.rpm || '-'} rpm (título Ne ${m.titulo || '-'}, lote ${m.lote || '-'})`).join('; ')}. `;
  } else {
    sec2 = `Régimen normal en las posiciones de hilatura vinculadas a los lotes ${lotes.join(', ') || 'en curso'}. `;
  }

  const firmaPosicion = firmas.find(f => f.id === 'OE-POSICION');
  const firmaMezcla = firmas.find(f => f.id === 'MP-MEZCLA');
  if (firmaPosicion) {
    sec2 += `Hipótesis local: El desvío se concentra en esta máquina mientras el resto del lote hila estable, lo que apunta a desgaste de rotor, desbrozador o purgador.`;
  } else if (firmaMezcla) {
    sec2 += `Hipótesis de mezcla: Los cortes afectan a varias posiciones del mismo lote, sugiriendo menor resistencia o mayor contenido de fibra corta en la mezcla de algodón.`;
  }

  // 3. Urdido e Índigo
  let sec3 = '';
  const firmaUrdido = firmas.find(f => f.id === 'URD-HILANDERIA');
  const firmaNeps = firmas.find(f => f.id === 'HILO-NEPS');

  if (firmaUrdido) {
    sec3 = `${firmaUrdido.diagnostico}. El defecto de bobinado se manifiesta como paradas en urdidora. `;
  } else {
    sec3 = `Urdido sin concentración anormal de roturas de hilatura en los lotes trazados. `;
  }
  if (firmaNeps) {
    sec3 += `Alerta de teñido: Neps de hilatura elevados con micronaire bajo aumentan el riesgo de puntos claros en las cajas de índigo.`;
  }

  // 4. Tejeduría y Línea Eléctrica
  let sec4 = '';
  const firmaEnergia = firmas.find(f => f.id === 'OE-ENERGIA-LINEA');
  if (firmaEnergia) {
    sec4 = `Disrupción de línea eléctrica: Se registraron paradas 401 en telares. Dado que tejeduría y Open End comparten acometida, parte del incremento de cortes en hilatura corresponde a microcortes o reanudación de línea y no a defecto de fibra.`;
  } else {
    sec4 = `Suministro eléctrico estable en telares (sin eventos 401 que traslapen a Open End). `;
  }
  if (roladasTop.length > 0) {
    sec4 += ` Concentración de defectos observada principalmente en: ${roladasTop.join(', ')}.`;
  }

  // 5. Conclusión y Prioridades del Turno
  let sec5 = '';
  if (firmas.length > 0) {
    sec5 = firmas.map((f, i) => `${i + 1}) ${f.accionSugerida}`).join(' ');
  } else {
    sec5 = `Mantener régimen de marcha estándar y controlar la inspección de las roladas en curso.`;
  }

  return {
    origen: 'local_determinista',
    generadoEn: new Date().toISOString(),
    secciones: [
      { id: 'sec-1', titulo: '1. Diagnóstico Ejecutivo & Anticipación', contenido: sec1 },
      { id: 'sec-2', titulo: '2. Hilandería Open End y Materia Prima', contenido: sec2 },
      { id: 'sec-3', titulo: '3. Urdido e Índigo', contenido: sec3 },
      { id: 'sec-4', titulo: '4. Tejeduría y Línea Eléctrica', contenido: sec4 },
      { id: 'sec-5', titulo: '5. Acciones y Prioridades del Turno', contenido: sec5 }
    ]
  };
}
