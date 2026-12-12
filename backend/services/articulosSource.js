import XLSX from 'xlsx'
import { createHash } from 'node:crypto'
import { parse } from 'csv-parse/sync'
export const hash = value => createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value)).digest('hex')
export const clean = value => value==null?null:String(value).trim()||null
export const fieldKey = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'')
const num=(v,name,optional=false)=>{
  if(v==null||String(v).trim()==='') {if(optional)return null;throw Error(`${name}: falta un número.`)}
  let s=String(v).trim()
  if(s.includes(',')) {if(!/^\d+(?:\.\d{3})*,\d+$/.test(s))throw Error(`${name}: número inválido.`);s=s.replaceAll('.','').replace(',','.')}
  if(!/^\d+(?:\.\d+)?$/.test(s)||!Number.isFinite(Number(s))||Number(s)>=1e12)throw Error(`${name}: número inválido.`)
  return Number(s)
}
export function parseRecipeFile(bytes,file) {
  let matrix
  if(/\.xlsx$/i.test(file)) {
    const w=XLSX.read(bytes,{type:'buffer',dense:true,cellDates:false})
    const sheet=w.Sheets.rptReceitasPadroes
    if(!sheet)throw Error('Falta la hoja rptReceitasPadroes.')
    if(sheet.some(row=>row?.slice(23).some(cell=>clean(cell?.v)!==null)))throw Error('Hay columnas adicionales en el archivo; revisar el formato antes de importar.')
    // The Legacy export sometimes declares dimension A1 despite containing all rows.
    matrix=Array.from({length:sheet.length},(_,i)=>Array.from({length:23},(_,j)=>{
      const c=sheet[i]?.[j]
      if(i&&[16,18].includes(j)&&c?.t==='n') {
        const d=XLSX.SSF.parse_date_code(c.v)
        if(!d)throw Error(`Fila ${i+1}: fecha Excel inválida.`)
        return `${String(d.y).padStart(4,'0')}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')} ${String(d.H).padStart(2,'0')}:${String(d.M).padStart(2,'0')}:${String(d.S).padStart(2,'0')}`
      }
      return c?.t==='n'?c.v:c?.v??null
    }))
  } else if(/\.csv$/i.test(file)) {
    let content
    try {content=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{content=new TextDecoder('windows-1252').decode(bytes)}
    const first=content.replace(/^\uFEFF/,'').split(/\r?\n/)[0]
    matrix=parse(content,{bom:true,delimiter:first.includes(';')?';':',',skip_empty_lines:true})
  } else throw Error('Elegí un archivo XLSX o CSV de recetas.')
  const required=['FILIAL','ARTIGO','DESC_NM_MERC','SEQ','PROCESSO','DESC_PROCESSO','COD_MAQUIINA','DESC_MAQUINA','INSUMO','DESC_ITEM','CONCENTRAC','UM','VOLUME','LOTE_PADRAO','QUANTIDADE','UM','DT INCLUSAO','USUARIO INCLUSAO','DT ALTERACAO','USUARIO ALTERACAO','ENC URD TEC','ENC URD ACAB','ESTICAMENTO']
  if(matrix[0]?.length!==23||required.some((h,i)=>fieldKey(matrix[0][i])!==fieldKey(h)))throw Error('Las 23 columnas de recetas no coinciden con el formato de Legacy (incluidas ambas UM).')
  const groups=new Map(),identities=new Set()
  for(let i=1;i<matrix.length;i++) {
    const r=matrix[i];if(r.every(v=>clean(v)===null))continue
    const text=j=>clean(r[j])
    for(const j of [0,1,3,4,5,6,8,11,15])if(!text(j))throw Error(`Fila ${i+1}: falta ${required[j]}.`)
    const scope=text(0),article=text(1),key=JSON.stringify([scope,article]),sequence=text(3)
    const line={sequence,process:text(4),processName:text(5),machine:text(6),machineName:text(7),item:text(8),itemName:text(9),concentration:num(r[10],'CONCENTRAC',true),concentrationUnit:text(11).toUpperCase(),volume:num(r[12],'VOLUME',true),batchMeters:num(r[13],'LOTE_PADRAO'),quantity:num(r[14],'QUANTIDADE',true),quantityUnit:text(15).toUpperCase(),encTec:num(r[20],'ENC URD TEC',true),encAcab:num(r[21],'ENC URD ACAB',true),stretch:num(r[22],'ESTICAMENTO',true)}
    if(line.batchMeters<=0)throw Error(`Fila ${i+1}: lote patrón debe ser positivo.`)
    if(line.concentrationUnit==='G/L'&&line.concentration!==null&&line.quantity!==null&&(!(line.volume>0)||line.quantityUnit!=='KG'||Math.abs(line.concentration*line.volume/1000-line.quantity)>Math.max(.0001,line.quantity*.00001)))throw Error(`Fila ${i+1}: concentración, volumen, cantidad o unidades inconsistentes.`)
    const identity=JSON.stringify([scope,article,line.process,line.machine,line.item])
    if(identities.has(identity))throw Error(`Fila ${i+1}: insumo duplicado en proceso/máquina; no se puede determinar una correspondencia única.`)
    identities.add(identity)
    if(!groups.has(key))groups.set(key,{scope,article,technical:{name:text(2),lines:[]},metadata:[]})
    const g=groups.get(key);g.technical.lines.push(line)
    g.metadata.push({key:identity,included:text(16),includedBy:text(17),modified:text(18),modifiedBy:text(19)})
  }
  if(!groups.size)throw Error('Archivo sin recetas. Se conserva el estado actual.')
  for(const g of groups.values()) {g.technical.lines.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));g.metadata.sort((a,b)=>a.key.localeCompare(b.key))}
  return [...groups.values()]
}
// Normalize objects for hashing only. Preserve full original ficha values in payload.
const numericFicha = /^(PESO|OZ|GM2|LARG|ENC|VARSTR|SKEW|LAV|STRET|CONS|BATIDA|NERESULTANTE|QTFIOS|PONTOS)/
export function fichaRecords(rows) {
  const seen=new Set()
  return rows.map(row=>{
    const article=clean(row['ARTIGO CODIGO']);if(!article)throw Error('Ficha sin ARTIGO CODIGO.')
    if(seen.has(article))throw Error(`Ficha duplicada: ${article}.`);seen.add(article)
    const technical={},original={}
    for(const k of Object.keys(row).sort()) {
      const v=clean(row[k]);original[k]=v
      let canonical=v
      if(v!==null&&numericFicha.test(fieldKey(k))) {
        let n=v.includes(',')?v.replaceAll('.','').replace(',','.'):v
        if(/^-?\d+(?:\.\d+)?$/.test(n))canonical=Number(n)
      }
      technical[k]=canonical
    }
    return {scope:'STC',article,technical,metadata:{},original}
  })
}
