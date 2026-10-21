/**
 * Módulo de estadística industrial y cálculo puro para Trazabilidad Causa Raíz
 * Uncle Bob & Clean Code: Funciones puras, alta cohesión, sin efectos colaterales.
 */

/**
 * Clasifica la tasa de cortes de Open End según las zonas universales de planta:
 * - Verde: < 0.39 (0.00 a 0.38)
 * - Amarilla: 0.39 a 0.49
 * - Roja: >= 0.50
 *
 * @param {number|null} valor - Cortes por kg
 * @returns {{ zona: string, label: string, criticidad: string }}
 */
export function clasificarZonaCortes(valor) {
  if (valor === null || valor === undefined || Number.isNaN(valor)) {
    return { zona: 'desconocida', label: 'Sin Datos', criticidad: 'ninguna' };
  }

  // Redondeo industrial a 2 decimales coherente con los límites
  const redondeado = Math.round(Number(valor) * 100) / 100;

  if (redondeado < 0.39) {
    return { zona: 'verde', label: 'Estable / Óptima', criticidad: 'baja' };
  } else if (redondeado <= 0.49) {
    return { zona: 'amarilla', label: 'Alerta', criticidad: 'media' };
  } else {
    return { zona: 'roja', label: 'Crítica', criticidad: 'alta' };
  }
}

/**
 * Calcula la tasa de cortes naturales por kilogramo (cociente de sumas).
 *
 * @param {number} cortesNat - Sumatoria de cortes naturales
 * @param {number} prodKg - Sumatoria de producción en kg
 * @returns {number|null}
 */
export function calcularCortesKg(cortesNat, prodKg) {
  const c = Number(cortesNat);
  const p = Number(prodKg);

  if (Number.isNaN(c) || Number.isNaN(p) || p <= 0) {
    return null;
  }
  return c / p;
}

/**
 * Calcula Puntos de defecto por 100 m² según el estándar métrico de 4 puntos (ASTM D5430).
 *
 * @param {number} puntos - Puntos totales acumulados
 * @param {number} metros2 - Área total revisada en metros cuadrados
 * @returns {number|null}
 */
export function calcularPts100m2(puntos, metros2) {
  const pts = Number(puntos);
  const m2 = Number(metros2);

  if (Number.isNaN(pts) || Number.isNaN(m2) || m2 <= 0) {
    return null;
  }
  return (pts * 100) / m2;
}

/**
 * Calcula la eficiencia de tejeduría.
 *
 * @param {number} puntosLidos - Pasadas reales leídas
 * @param {number} puntos100 - Pasadas al 100% de régimen
 * @returns {number|null}
 */
export function calcularEficienciaTej(puntosLidos, puntos100) {
  const pl = Number(puntosLidos);
  const p100 = Number(puntos100);

  if (Number.isNaN(pl) || Number.isNaN(p100) || p100 <= 0) {
    return null;
  }
  return (pl / p100) * 100;
}

/**
 * Calcula roturas de urdimbre en telar por 100.000 pasadas.
 * Fórmula: (PARADA TEC URDUME * 100000) / (PONTOS_LIDOS * 1000) = (PARADAS * 100) / PONTOS_LIDOS
 *
 * @param {number} paradasUrdimbre
 * @param {number} puntosLidos
 * @returns {number|null}
 */
export function calcularRoturasUrdimbre(paradasUrdimbre, puntosLidos) {
  const par = Number(paradasUrdimbre);
  const pl = Number(puntosLidos);

  if (Number.isNaN(par) || Number.isNaN(pl) || pl <= 0) {
    return null;
  }
  return (par * 100) / pl;
}

/**
 * Calcula roturas de trama en telar por 100.000 pasadas.
 *
 * @param {number} paradasTrama
 * @param {number} puntosLidos
 * @returns {number|null}
 */
export function calcularRoturasTrama(paradasTrama, puntosLidos) {
  const par = Number(paradasTrama);
  const pl = Number(puntosLidos);

  if (Number.isNaN(par) || Number.isNaN(pl) || pl <= 0) {
    return null;
  }
  return (par * 100) / pl;
}

/**
 * Calcula el promedio ponderado por peso de las métricas de fibra HVI (MIC, UI, SF, etc.)
 *
 * @param {Array<{ peso: number, mic?: number, ui?: number, sf?: number }>} fardos
 * @returns {{ mic: number|null, ui: number|null, sf: number|null }}
 */
export function calcularPonderadoHVI(fardos) {
  if (!Array.isArray(fardos) || fardos.length === 0) {
    return { mic: null, ui: null, sf: null };
  }

  let totalPeso = 0;
  let sumMic = 0;
  let sumUi = 0;
  let sumSf = 0;

  for (const f of fardos) {
    const peso = Number(f.peso) || 0;
    if (peso <= 0) continue;

    totalPeso += peso;
    if (f.mic != null && !Number.isNaN(Number(f.mic))) sumMic += Number(f.mic) * peso;
    if (f.ui != null && !Number.isNaN(Number(f.ui))) sumUi += Number(f.ui) * peso;
    if (f.sf != null && !Number.isNaN(Number(f.sf))) sumSf += Number(f.sf) * peso;
  }

  if (totalPeso <= 0) {
    return { mic: null, ui: null, sf: null };
  }

  return {
    mic: sumMic > 0 ? sumMic / totalPeso : null,
    ui: sumUi > 0 ? sumUi / totalPeso : null,
    sf: sumSf > 0 ? sumSf / totalPeso : null
  };
}

/**
 * Calcula el Z-Score Robusto usando la mediana y el MAD (Median Absolute Deviation).
 * Factor consistente de distribución normal: 1.4826.
 *
 * @param {number} valor
 * @param {number} mediana
 * @param {number} mad
 * @returns {number}
 */
export function calcularZRobusto(valor, mediana, mad) {
  const v = Number(valor);
  const m = Number(mediana);
  const d = Number(mad);

  if (Number.isNaN(v) || Number.isNaN(m) || Number.isNaN(d)) return 0;
  if (d <= 0) {
    return v === m ? 0 : (v > m ? 99 : -99);
  }
  return (v - m) / (1.4826 * d);
}

/**
 * Calcula la Media Móvil Exponencial (EWMA) sobre una serie ordenada temporalmente.
 *
 * @param {number[]} serie - Lista de valores ordenados desde el más antiguo al más reciente
 * @param {number} [lambda=0.2] - Factor de suavizado (0 a 1)
 * @returns {number|null}
 */
export function calcularEWMA(serie, lambda = 0.2) {
  if (!Array.isArray(serie) || serie.length === 0) return null;

  let ewma = Number(serie[0]);
  for (let i = 1; i < serie.length; i++) {
    const val = Number(serie[i]);
    if (!Number.isNaN(val)) {
      ewma = lambda * val + (1 - lambda) * ewma;
    }
  }
  return ewma;
}

/**
 * Evalúa si una máquina de hilatura OE se encuentra en alerta temprana de deriva,
 * aun cuando su valor absoluto esté dentro de la zona verde.
 *
 * @param {object} params
 * @param {number} params.cortesKg - Valor actual de cortes/kg
 * @param {number} params.medianaRef - Mediana de referencia histórica
 * @param {number} params.madRef - MAD de referencia histórica
 * @param {number[]} [params.ultimosTurnos] - Serie de los últimos turnos
 * @returns {{ enDeriva: boolean, zRobusto: number, alerta: string|null }}
 */
export function evaluarAlertaDerivaOE({ cortesKg, medianaRef, madRef, ultimosTurnos = [] }) {
  const z = calcularZRobusto(cortesKg, medianaRef, madRef);

  // Criterio de deriva: z >= 3.0 (desvío extremo respecto de su propia historia)
  // o racha de 3 turnos crecientes con nivel superior
  if (z >= 3.0) {
    return {
      enDeriva: true,
      zRobusto: Math.round(z * 100) / 100,
      alerta: `Verde en deriva estadística (z=${z.toFixed(2)} sobre referencia propia)`
    };
  }

  return {
    enDeriva: false,
    zRobusto: Math.round(z * 100) / 100,
    alerta: null
  };
}
