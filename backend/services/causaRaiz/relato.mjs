/**
 * Módulo de generación de narrativa técnica industrial en 5 secciones.
 * Vocabulario textil (Open End, Urdido, Índigo, Tejeduría).
 * Modo dual: plantilla local estructurada determinística + conector a Gemini AI opcional.
 */

export function generarLecturaLocal(payload = {}) {
  const oe = payload.oe || [];
  const cobertura = payload.cobertura || {};
  const firmas = payload.firmas || [];
  const ventanas = payload.ventanas || {};

  const rojas = oe.filter(m => m.zona === 'roja');
  const amarillas = oe.filter(m => m.zona === 'amarilla');
  const enProceso = cobertura.roladasEnProceso || 0;

  // 1. Situación y Anticipación
  let sec1 = `En la ventana activa analizada se observan ${cobertura.roladasTotales || 0} roladas de producción. `;
  if (enProceso > 0) {
    sec1 += `Actualmente, ${enProceso} roladas se encuentran en proceso en tejeduría o pendientes de cierre de revisión física; su trazabilidad aguas arriba permite anticipar su comportamiento antes de inspección final. `;
  }
  if (rojas.length > 0) {
    sec1 += `Se identifica compromiso crítico en hilandería OE (${rojas.map(r => `OE-${r.maquina}${r.lado || ''}`).join(', ')} con tasa >= 0.50 cortes/kg).`;
  } else if (amarillas.length > 0) {
    sec1 += `Hilandería se mantiene en nivel de alerta en ${amarillas.length} posición(es).`;
  } else {
    sec1 += `Las posiciones de hilandería Open End operan dentro de los parámetros de estabilidad (< 0.39 cortes/kg).`;
  }

  // 2. Hilandería Open End y Materia Prima
  let sec2 = `Evaluación de máquinas y mezclas: `;
  if (oe.length > 0) {
    sec2 += oe.map(m => `Máquina OE-${m.maquina}${m.lado || ''}: ${m.cortesKg ? m.cortesKg.toFixed(2) : '-'} cort/kg (${m.label || m.zona}), régimen ${m.rpm || '-'} rpm, título Ne ${m.titulo || '-'}`).join('. ') + '. ';
  }
  const firmaMezcla = firmas.find(f => f.id === 'MP-MEZCLA');
  const firmaPosicion = firmas.find(f => f.id === 'OE-POSICION');
  if (firmaPosicion) {
    sec2 += `${firmaPosicion.diagnostico} `;
  } else if (firmaMezcla) {
    sec2 += `${firmaMezcla.diagnostico} `;
  }

  // 3. Urdido e Índigo
  let sec3 = `Trazabilidad a urdido y teñido índigo: Los lotes de hilo hilados se trasladan a urdidora con un tiempo de tránsito medio observado de 6 a 11 días. `;
  const firmaUrdido = firmas.find(f => f.id === 'URD-HILANDERIA');
  const firmaNeps = firmas.find(f => f.id === 'HILO-NEPS');
  if (firmaUrdido) {
    sec3 += `${firmaUrdido.diagnostico} `;
  } else {
    sec3 += `No se registran concentraciones críticas de roturas por defecto de hilatura en urdido. `;
  }
  if (firmaNeps) {
    sec3 += `${firmaNeps.diagnostico} `;
  }

  // 4. Tejeduría y Línea Eléctrica
  let sec4 = `Comportamiento en sala de telares: `;
  const firmaEnergia = firmas.find(f => f.id === 'OE-ENERGIA-LINEA');
  if (firmaEnergia) {
    sec4 += `${firmaEnergia.diagnostico} `;
  } else {
    sec4 += `La línea eléctrica se mantuvo estable en el turno sin registros de parada 401 que justifiquen saltos en roturas de Open End. `;
  }

  // 5. Conclusión y Prioridades del Turno
  let sec5 = `Prioridades operativas inmediatas: `;
  if (firmas.length > 0) {
    sec5 += firmas.map((f, i) => `${i + 1}) ${f.accionSugerida}`).join('. ');
  } else {
    sec5 += `Continuar monitoreo habitual del proceso y verificar calidad física de las roladas en curso al ingresar a inspección final.`;
  }

  return {
    origen: 'local_determinista',
    generadoEn: new Date().toISOString(),
    secciones: [
      { id: 'sec-1', titulo: '1. Situación General y Anticipación', contenido: sec1 },
      { id: 'sec-2', titulo: '2. Hilandería Open End y Materia Prima', contenido: sec2 },
      { id: 'sec-3', titulo: '3. Urdido e Índigo', contenido: sec3 },
      { id: 'sec-4', titulo: '4. Tejeduría y Línea Eléctrica', contenido: sec4 },
      { id: 'sec-5', titulo: '5. Conclusión y Prioridades del Turno', contenido: sec5 }
    ]
  };
}
