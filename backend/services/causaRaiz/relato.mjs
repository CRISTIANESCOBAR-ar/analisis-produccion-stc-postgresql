/** Lectura por excepción: observaciones y comprobaciones pendientes. */
export function generarLecturaLocal(payload = {}) {
  const oe = payload.oe || [];
  const roladas = payload.roladas || [];
  const cobertura = payload.cobertura || {};
  const alertas = oe.filter(m => m.relevante ?? ['roja', 'amarilla'].includes(m.zona))
    .sort((a, b) => Number(b.cortesKg) - Number(a.cortesKg));
  const rojas = alertas.filter(m => m.zona === 'roja');
  const numero = n => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 2 });
  const detalleAlertas = alertas.map(m =>
    `OE ${m.maquina}${m.lado && m.lado !== 'U' ? ` Lado ${m.lado}` : ''}: ${numero(m.cortesKg)} cortes/kg — Lote ${m.lote || 'sin informar'}${m.fecha ? ` — ${m.fecha.split('-').reverse().join('/')}` : ''}${m.lectura ? `. ${m.lectura}` : ''}`);
  const total = Number(cobertura.roladasTotales || 0);
  const pendientes = Number(cobertura.roladasEnProceso || 0);
  const conDefectos = roladas.filter(r => r.puntos_revision != null && Number(r.puntos_revision) > 0);
  const top = [...conDefectos].sort((a, b) => Number(b.puntos_revision) - Number(a.puntos_revision)).slice(0, 3);
  const nivel = !oe.length ? 'sin_datos' : rojas.length ? 'roja' : alertas.length ? 'amarilla' : 'verde';
  const titulo = !oe.length ? 'Falta información de hilatura' :
    alertas.length ? 'Open End con desvíos en la semana' : 'Sin alertas en el indicador de cortes OE';
  const resumen = !oe.length ? 'No hay producción OE válida informada para la semana evaluada.' :
    alertas.length ? '' :
    'Los Open End informados no presentan desvíos detectados en la semana. Este resultado por sí solo no confirma la estabilidad del resto del proceso.';
  const avisoProceso = pendientes ? `${pendientes} ${pendientes === 1 ? 'rolada en proceso' : 'roladas en proceso'}` : null;
  const focos = [];
  if (top.length) focos.push({ id: 'impacto', titulo: 'Dónde empezar en la tabla', contenido:
    `Revisá primero ${top.map(r => `rolada ${r.rolada} (${numero(r.puntos_revision)} puntos${r.maq_oe ? `, OE ${r.maq_oe}` : ''}${r.base ? `, base ${r.base}` : ''})`).join('; ')}. Son los mayores acumulados; compará también el volumen revisado antes de concluir cuál tiene mayor incidencia.`,
    roladas: top.map(r => ({ rolada: r.rolada, maquinas: r.maq_oe || '', puntos: Number(r.puntos_revision), base: r.base || '' })) });
  if (alertas.length) focos.push({ id: 'verificar', titulo: 'Qué comprobar', contenido:
    'Empezá por las Open End con desvíos repetidos o tendencia creciente. Contrastá los cortes naturales y los kilos diarios; verificá cambios de lote y condiciones de marcha. Después cruzá los lotes y las fechas con las roladas con defectos. Son líneas de investigación, no causas confirmadas.' });
  if (!focos.length && total) focos.push({ id: 'revision', titulo: 'Próximo paso', contenido:
    'Revisá en la tabla la cobertura de inspección y los indicadores de cada etapa antes de cerrar el análisis.' });
  const ventana = payload.ventanas?.oe;
  const periodo = ventana ? `Evolución OE: ${ventana.inicio.split('-').reverse().join('/')} al ${ventana.fin.split('-').reverse().join('/')} · Día evaluado: ${ventana.fin.split('-').reverse().join('/')}` : '';
  const faltantes = ventana ? oe.filter(m => m.fecha !== ventana.fin).length : 0;
  const coberturaOE = ventana && oe.length ? `${oe.filter(m => m.fecha === ventana.fin).length} Open End/lados con producción informada el día evaluado.${faltantes ? ` ${faltantes} sin dato de ese día; no se asume que estén normalizados.` : ''}` : '';
  const alcance = 'Fuente: tb_produccion_oe, todas las Open End, sin filtrar por los lotes de la tabla. Se suman cortes naturales y kilos por día, máquina y lado; cortes/kg = suma de cortes / suma de kilos. Se evalúan 7 días cerrados hasta ayer (hora argentina), o hasta la fecha final del filtro si es anterior. Un pico requiere al menos 3 días previos, subir al menos 50% sobre su mediana y 0,05 cortes/kg. Tendencia creciente: 3 días calendario consecutivos, con alzas de al menos 0,02 por día y 0,08 en total. Repetición: 2 o más días en alerta (desde 0,39 cortes/kg). “Primer desvío” se limita a esta semana. Los días sin producción válida no se computan como cero. No se atribuyen causas eléctricas ni defectos de tejido sin comprobar su coincidencia temporal.';
  return { origen: 'local_determinista', generadoEn: new Date().toISOString(), nivel, titulo, resumen, periodo, coberturaOE, detalleAlertas, avisoProceso, alcance, evolucionOE: alertas.filter(m => m.serie?.length), secciones: focos };
}
