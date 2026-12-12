// Display names only: database identifiers stay unchanged for joins.
export function shortCode(value) {
  const raw = String(value ?? '').trim()
  return /^\d+$/.test(raw) ? raw.replace(/^0+(?=\d)/, '') : raw
}
// The registry describes display identity, never a database join or a process merge.
// 125001 and 125010 are the same physical machine but DIFFERENT process codes.
export const MACHINE_CATALOG = Object.freeze({
  '125010': Object.freeze({ name: 'Mercerizadora', sector: 'acabado', status: 'vigente' }),
  '125001': Object.freeze({ name: 'Mercerizadora', sector: 'acabado', status: 'en_desuso', warning: 'Código en desuso; verificar proceso' }),
  '165001': Object.freeze({ name: 'Integrada', sector: 'acabado', status: 'vigente' })
})

const sectorKey = value => String(value ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** rawCode is always preserved. Pass a sector for short codes (57, 5057, OR07).
 * Optional { lado: 'A' | 'B' | 'U' } is displayed only for Open End machines.
 */
export function machineInfo(value, sector = '', { lado = '' } = {}) {
  const rawCode = String(value ?? '').trim()
  const context = sectorKey(sector)
  const numeric = /^\d+$/.test(rawCode)
  const code = numeric && rawCode.length <= 6 ? rawCode.padStart(6, '0') : rawCode
  const result = { rawCode, code, name: '', label: '', number: null, sector: context, recognized: false, status: 'sin_identificar', warning: '', lado: '' }
  if (!rawCode || (numeric && Number(rawCode) === 0)) return { ...result, name: 'Máquina sin identificar', label: 'Máquina sin identificar' }
  const known = MACHINE_CATALOG[code]
  if (known) {
    Object.assign(result, known, { recognized: true, warning: known.warning || '' })
  } else {
    let family = '', number = null, suffix = ''
    if (/^(?:035|053)\d{3}$/.test(code)) { family = 'telar'; number = Number(code.slice(-3)) }
    else if (/^0504\d{2}$/.test(code)) { family = 'oe'; number = Number(code.slice(-2)) }
    else if (/^0502\d{2}$/.test(code)) { family = 'carda'; number = Number(code.slice(-2)) }
    else if (/^(telar|telares|tecelagem|tejeduria)$/.test(context)) {
      const short = shortCode(rawCode)
      if (/^\d{1,3}$/.test(short)) { family = 'telar'; number = Number(short) }
      // tb_calidad.TEAR uses 5001…5088; this is not a generic last-digits rule.
      else if (/^5\d{3}$/.test(short)) { family = 'telar'; number = Number(short.slice(1)) }
    } else if (/^(oe|open end|openend|fiacao|hilatura)$/.test(context)) {
      const match = rawCode.match(/^(?:OR)?0*(\d{1,2})(?:\s+(LP))?$/i)
      if (match) { family = 'oe'; number = Number(match[1]); suffix = match[2] ? ' (LP)' : '' }
    } else if (/^(carda|cardas)$/.test(context) && /^\d{1,2}$/.test(shortCode(rawCode))) {
      family = 'carda'; number = Number(rawCode)
    }
    if (family && number > 0) {
      result.number = number
      result.sector = family
      result.recognized = true
      result.status = 'identificada'
      result.name = `${family === 'telar' ? 'Telar' : family === 'oe' ? 'OE' : 'Carda'} ${number}${suffix}`
    } else {
      result.name = `Máquina ${rawCode}`
      result.warning = 'Código sin equivalencia validada'
    }
  }
  result.label = result.name
  if (result.sector === 'oe' && String(lado).trim()) {
    result.lado = String(lado).trim().toUpperCase()
    result.label += ` · lado ${result.lado === 'U' ? 'único' : result.lado}`
  }
  if (result.status === 'en_desuso') result.label += ' (código en desuso; verificar proceso)'
  return result
}

export function machineLabel(value, sector = '', options = {}) {
  return machineInfo(value, sector, options).label
}
export const lotLabel = value => shortCode(value) ? `Lote ${shortCode(value)}` : 'Lote sin informar'
