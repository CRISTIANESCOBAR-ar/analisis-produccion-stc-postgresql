const number = value => value === null || value === undefined || String(value).trim() === '' || !Number.isFinite(Number(value)) ? null : Number(value)

// Match the optimizer's component classification. Blend-average targets do not
// constitute individual-lot limits, and simulation checkbox choices are local.
export function hviReference(value, metric, standards) {
  const parameter = metric === 'UHML' ? 'LEN' : metric === 'PLUS_B' ? '+b' : metric
  const rule = standards?.rules?.find(r => r.parametro === parameter)
  if (!rule) return { className: '', symbol: '', tooltip: 'Sin parámetro de referencia disponible para esta variable.' }
  const min = number(rule.limite_min_absoluto), max = number(rule.limite_max_absoluto)
  const tolMin = number(rule.rango_tol_min), tolMax = number(rule.rango_tol_max)
  const description = [`Referencia del optimizador: ${standards.version}.`,
    min !== null ? `Límite mínimo: ${min}.` : '', max !== null ? `Límite máximo: ${max}.` : '',
    tolMin !== null && tolMax !== null ? `Zona de tolerancia: ${tolMin} a ${tolMax}, inclusive.` : '',
    'Los objetivos de promedio de mezcla no se aplican como límites de cada lote.'].filter(Boolean).join(' ')
  const x = number(value)
  if (x === null) return { className: '', symbol: '', tooltip: `Sin valor HVI válido. ${description}` }
  if ((min !== null && x < min) || (max !== null && x > max)) return { className: 'hvi-outside', symbol: '!', tooltip: `Fuera del límite absoluto configurado. ${description}` }
  if (tolMin !== null && tolMax !== null && x >= tolMin && x <= tolMax) return { className: 'hvi-tolerance', symbol: '~', tooltip: `Dentro de la zona de tolerancia configurada. ${description}` }
  return { className: '', symbol: '', tooltip: `Sin desvío de los límites y la zona de tolerancia evaluados. ${description}` }
}
