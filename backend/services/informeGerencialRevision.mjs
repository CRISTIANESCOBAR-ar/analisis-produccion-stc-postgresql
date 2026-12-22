import { scNumber, scText } from '../../shared/spotCheck.js'
import { machineInfo } from '../../shared/plantaLabels.js'
import { getSectorByCodDef } from '../utils/defectosSectores.mjs'
import { mapearTramos } from './incidenciasRevision.mjs'

const number = value => { const n = scNumber(value); return Number.isFinite(n) ? n : null }
const sector = row => {
  const recorded = scText(row.GRP_DEF).toUpperCase()
  return ({ FIACAO: 'HILANDERIA', HILANDERIA: 'HILANDERIA', TECELAGEM: 'TEJEDURIA', TEJEDURIA: 'TEJEDURIA', INDIGO: 'INDIGO', ACABMTO: 'ACABAMENTO', ACABAMENTO: 'ACABAMENTO', ACABAMENRO: 'ACABAMENTO' })[recorded] || (recorded ? 'OTROS / POR VERIFICAR' : getSectorByCodDef(row.COD_DE))
}
const add = (map, key, init) => { if (!map.has(key)) map.set(key, init()); return map.get(key) }

// DAT_PROD es el día operativo de la fuente; la repetición no establece causalidad.
export function construirInformeGerencial(rows, fecha, tramas = 'Todas') {
  const mapped = mapearTramos(rows)
  const actual = rows.map((raw, i) => ({ raw, ...mapped[i] })).filter(r => r.raw.dia === fecha)
  const valid = r => r.metros !== null && r.metros >= 0
  const articleMap = new Map(), groups = new Map(), wefts = new Map()
  for (const r of actual) {
    const a = add(articleMap, r.articulo || 'Sin artículo', () => ({ articulo: r.articulo || 'Sin artículo', nombres: new Set(), tramas: new Set(), primera: 0, segunda: 0, invalido: false, pieces: new Map() }))
    if (r.nombre) a.nombres.add(r.nombre)
    if (r.trama) a.tramas.add(r.trama)
    if (!valid(r) || r.posibleDuplicado || !r.pieza) a.invalido = true
    const calidad = r.calidad.toUpperCase()
    if (calidad === 'PRIMEIRA' || calidad === 'SEGUNDA') {
      if (valid(r)) a[calidad === 'PRIMEIRA' ? 'primera' : 'segunda'] += r.metros
      const w = add(wefts, r.trama || 'Sin trama', () => ({ trama: r.trama || 'Sin trama', metros: 0, defectos: new Map(), invalido: false }))
      if (!valid(r) || r.posibleDuplicado) w.invalido = true
      else w.metros += r.metros
      if (calidad === 'SEGUNDA') {
        const key = JSON.stringify([sector(r.raw), r.codigo, r.defecto])
        const g = add(groups, key, () => ({ sector: sector(r.raw), codigo: r.codigo, defecto: r.defecto || 'Sin descripción', metros: 0, registros: 0, candidatos: 0, invalido: false, telares: new Map() }))
        g.registros++; if (r.requiereMuestras) g.candidatos++
        if (!valid(r) || r.posibleDuplicado) g.invalido = true
        else { g.metros += r.metros; w.defectos.set(key, (w.defectos.get(key) || 0) + r.metros) }
        if (r.telar) {
          const info = machineInfo(r.telar, 'telar')
          const t = add(g.telares, r.telar, () => ({ raw: r.telar, label: info.label, trama: r.trama, registros: 0 }))
          t.registros++
        }
      } else {
        const pieza = add(a.pieces, r.pieza, () => ({ metros: 0, puntos: [], ancho: number(r.raw.ancho_ficha), invalido: false }))
        const pts = number(r.raw.PONTUACAO)
        if (!valid(r) || (pts !== null && pts < 0) || pieza.ancho === null || pieza.ancho <= 0 || Number(r.raw.fichas) !== 1) pieza.invalido = true
        else { pieza.metros += r.metros; if (pts !== null) pieza.puntos.push(pts) }
      }
    }
  }
  const articulos = [...articleMap.values()].map(a => {
    let puntos = 0, area = 0, invalid = a.invalido, piezasSinPuntos = 0
    for (const p of a.pieces.values()) { if (p.invalido) invalid = true; else { if (p.puntos.length) puntos += p.puntos.reduce((x, y) => x + y, 0) / p.puntos.length; else piezasSinPuntos++; area += p.metros * p.ancho / 100 } }
    const total = a.primera + a.segunda
    return { articulo: a.articulo, nombre: [...a.nombres].join(' / '), trama: [...a.tramas].join(' / '), primera: a.invalido ? null : a.primera, segunda: a.invalido ? null : a.segunda, primeraPct: !a.invalido && total ? a.primera * 100 / total : null, pts100: !invalid && area > 0 ? puntos * 100 / area : null, piezasSinPuntos, basePuntos: invalid ? null : puntos, areaPrimera: invalid ? null : area }
  }).sort((a, b) => ((b.primera || 0) + (b.segunda || 0)) - ((a.primera || 0) + (a.segunda || 0)))
  const completa = articulos.length > 0 && articulos.every(a => a.primera !== null && a.segunda !== null)
  const puntosCompletos = completa && articulos.every(a => a.basePuntos !== null && a.areaPrimera !== null)
  const primeraTotal = completa ? articulos.reduce((sum, a) => sum + a.primera, 0) : null
  const segundaTotal = completa ? articulos.reduce((sum, a) => sum + a.segunda, 0) : null
  const areaTotal = puntosCompletos ? articulos.reduce((sum, a) => sum + a.areaPrimera, 0) : null
  const total = {
    cantidadArticulos: new Set(articulos.filter(a => a.articulo !== 'Sin artículo').map(a => a.articulo.slice(0, 10))).size,
    variantes: articulos.length,
    primera: primeraTotal, segunda: segundaTotal,
    primeraPct: completa && primeraTotal + segundaTotal > 0 ? primeraTotal * 100 / (primeraTotal + segundaTotal) : null,
    pts100: areaTotal > 0 ? articulos.reduce((sum, a) => sum + a.basePuntos, 0) * 100 / areaTotal : null,
    piezasSinPuntos: articulos.reduce((sum, a) => sum + a.piezasSinPuntos, 0),
  }
  const prioridades = [...groups.values()].map(g => {
    const telares = [...g.telares.values()].map(t => {
      const history = rows.filter(r => r.dia && r.dia < fecha && scText(r.TEAR) === t.raw && scText(r.COD_DE) === g.codigo && sector(r) === g.sector && scText(r.QUALIDADE).toUpperCase() === 'SEGUNDA')
      return { ...t, diasAnteriores: new Set(history.map(r => r.dia)).size, partidasAnteriores: new Set(history.map(r => scText(r.PARTIDA)).filter(Boolean)).size }
    }).sort((a, b) => b.registros - a.registros || b.diasAnteriores - a.diasAnteriores)
    return { ...g, metros: g.invalido ? null : g.metros, telares, continuidad: 'no_verificada', tramas: [...wefts.values()].filter(w => w.defectos.has(JSON.stringify([g.sector, g.codigo, g.defecto]))).map(w => ({ trama: w.trama, metros: w.invalido ? null : w.metros, defectos: w.invalido ? null : w.defectos.get(JSON.stringify([g.sector, g.codigo, g.defecto])), porcentaje: !w.invalido && w.metros > 0 ? 100 * w.defectos.get(JSON.stringify([g.sector, g.codigo, g.defecto])) / w.metros : null })) }
  }).sort((a, b) => b.candidatos - a.candidatos || (b.metros ?? -1) - (a.metros ?? -1))
  return { fecha, tramas, criterioFecha: 'DAT_PROD', articulos, totalArticulos: total, prioridades, registros: actual.length }
}
