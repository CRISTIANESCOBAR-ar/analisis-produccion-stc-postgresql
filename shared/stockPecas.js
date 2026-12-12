export const stockDefaults = () => ({ quality: '1', directions: ['', '70'], minLength: 50, confeMax: 20, mayoMin: 21, top: false, topMax: 15, blocked: 'all', search: '' })
export const pieceKey = r => JSON.stringify([r.EMP, r.ARTIGO, r.PARTIDA, r.SEQ].map(v => String(v ?? '').trim()))
export function stockNumber(value) {
  const s = String(value ?? '').trim()
  if (!s) return null
  const n = Number(s.includes(',') ? s.replaceAll('.', '').replace(',', '.') : s)
  return Number.isFinite(n) ? n : null
}
export function normalizeStock(rows, decisions = {}) {
  return rows.filter(r => r.EMP !== 'EMP' && r.ARTIGO !== 'ARTIGO').map(r => {
    const raw = Object.fromEntries(Object.entries(r).map(([k,v]) => [k, String(v ?? '').trim()]))
    const key = pieceKey(raw), article = raw.ARTIGO || ''
    return { ...raw, key, article, base: article.slice(0,10), color: article.slice(10), name: raw.NOME_MERCADO,
      rolada: raw.PARTIDA?.slice(-6,-2), meters: stockNumber(raw.METROS), points: stockNumber(raw.PONT),
      blocked: raw.BLOQ?.toUpperCase() === 'S', decision: decisions[key] || {} }
  })
}
export function validateStockFilters(f) {
  if ([f.minLength,f.confeMax,f.mayoMin,f.topMax].some(v => v === '' || v == null || !Number.isFinite(Number(v)) || Number(v) < 0)) return 'Indica límites numéricos mayores o iguales a cero.'
  if (Number(f.confeMax) >= Number(f.mayoMin)) return 'El mínimo de Mayo debe superar el máximo de Confe.'
  if (f.top && Number(f.topMax) > Number(f.confeMax)) return 'El límite Top debe ser menor o igual al de Confe.'
  return ''
}
export function suggestedCategory(row, f) {
  if (row.meters == null || row.meters < Number(f.minLength) || row.points == null || row.points < 0) return null
  if (f.top && row.points <= Number(f.topMax)) return 'TOP'
  if (row.points <= Number(f.confeMax)) return 'CONFE'
  if (row.points >= Number(f.mayoMin)) return 'MAYO'
  return null
}
export function filterStock(rows, f) {
  const search = String(f.search || '').trim().toLowerCase()
  return rows.filter(r => (!f.quality || r.QLD === f.quality)
    && (f.directions === null || f.directions.includes(r.DIREC || ''))
    && r.meters != null && r.meters >= Number(f.minLength)
    && (!f.top || (r.points != null && r.points >= 0 && r.points <= Number(f.topMax)))
    && (f.blocked === 'all' || (f.blocked === 'yes' ? r.blocked : !r.blocked))
    && (!search || [r.article,r.name,r.PARTIDA,r.rolada,r.NUANCE].some(v => String(v || '').toLowerCase().includes(search))))
}
export function stockTotals(rows, f) {
  return rows.reduce((a,r) => {
    const meters = r.meters || 0, category = r.decision.category || suggestedCategory(r,f)
    a.pieces++; a.meters += meters
    if(r.blocked) { a.blockedPieces++; a.blocked += meters }
    else if(category) a.potential += meters
    if(category === 'CONFE' || category === 'TOP') a.confe += meters
    if(category === 'MAYO') a.mayo += meters
    if(!category) a.unclassified += meters
    if(!r.blocked && r.decision.category && ['CONFORME','FUERA_PATRON'].includes(r.decision.color)) a.confirmed += meters
    if(!r.decision.color || r.decision.color === 'PENDIENTE') a.pending++
    return a
  },{pieces:0,meters:0,blockedPieces:0,blocked:0,potential:0,confe:0,mayo:0,unclassified:0,confirmed:0,pending:0})
}
export function groupStock(rows, keyFn, f) {
  const groups = new Map()
  for(const r of rows) { const key=keyFn(r); if(!groups.has(key)) groups.set(key,{key,first:r,rows:[]}); groups.get(key).rows.push(r) }
  return [...groups.values()].map(g=>({...g,...stockTotals(g.rows,f)}))
}
// One row per full article/color code and quality. Direction 70 has its own column.
export function stockArticleGroups(rows, f) {
  return groupStock(rows, r => JSON.stringify([r.article, r.QLD]), f).map(group => {
    const undirected = stockTotals(group.rows.filter(r => !r.DIREC), f)
    return { ...group,
      partCount: new Set(group.rows.map(r => r.PARTIDA)).size,
      confeUndirected: undirected.confe,
      mayoUndirected: undirected.mayo,
      direction70: group.rows.filter(r => r.DIREC === '70').reduce((sum,r) => sum + (r.meters || 0), 0)
    }
  }).sort((a,b) => a.first.name.localeCompare(b.first.name) || a.first.article.localeCompare(b.first.article) || a.first.QLD.localeCompare(b.first.QLD))
}
export function stockWorkText(rows, f, sourceDate) {
  const fmt = n => n.toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2})
  const lines=['SANTANA TEXTILES | STOCK PARA CABINA DE TONOS','Stock: '+(sourceDate || 'sin fecha'), 'Calidad: '+(f.quality||'Todas')+' | Direcciones: '+(f.directions?.map(v=>v||'Sin direccionar').join(', ')||'Todas'),
    'Longitud mínima: '+f.minLength+' m | Confe <= '+f.confeMax+' | Mayo >= '+f.mayoMin+(f.top?' | Top <= '+f.topMax:''), 'Cantidades candidatas; evaluación de color y bloqueos indicados por rollo.','']
  for(const article of groupStock(rows,r=>r.article,f).sort((a,b)=>a.first.name.localeCompare(b.first.name))) {
    lines.push(article.first.article+' | '+article.first.name)
    for(const part of groupStock(article.rows,r=>r.PARTIDA,f).sort((a,b)=>a.key.localeCompare(b.key))) {
      lines.push('Rolada '+part.first.rolada+' | Partida '+part.key)
      lines.push('OK | SEQ | NUANCE | PTS/100m2 | METROS | ANCHO | EMPALME | DIREC | BLOQUEO | CATEGORIA | COLOR')
      for(const r of [...part.rows].sort((a,b)=>a.SEQ.localeCompare(b.SEQ,undefined,{numeric:true}))) lines.push(['[ ]',r.SEQ,r.NUANCE,r.PONT,fmt(r.meters),r.LARGURA,r.EMEND,r.DIREC,r.blocked?'BLOQUEADO':'',r.decision.category||suggestedCategory(r,f)||'REVISAR',r.decision.color||'PENDIENTE'].join(' | '))
      lines.push('Subtotal: '+part.pieces+' piezas | '+fmt(part.meters)+' m','')
    }
    lines.push('TOTAL ARTICULO: '+fmt(article.meters)+' m','')
  }
  const total=stockTotals(rows,f)
  lines.push('TOTAL: '+total.pieces+' piezas | '+fmt(total.meters)+' m | Bloqueados: '+fmt(total.blocked)+' m')
  return lines.join('\r\n')
}
