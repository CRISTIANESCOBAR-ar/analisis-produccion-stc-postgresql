import {oeTraceColor} from './oeTraceColors.js'
import {cardasMetrics,compactCardasRows,trialValue,trialDeliveryText,traceDeliveryText} from './cardasParte.js'
import {loadHilanderiaPdfAssets} from './hilanderiaPdfAssets.js'
import {hilanderiaPdfObservations,cardasPdfObservations,layoutObservation} from './hilanderiaPdfObservations.js'

const COLORS={critical:[220,38,38],warning:[180,83,9],good:[4,120,87],muted:[148,163,184],neutral:[51,65,85]}
const clean=v=>String(v??'').replace(/[\u2010-\u2015\u2212]/g,'-').replace(/→/g,'->').replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/α/g,'Alfa').replace(/\s+/g,' ').trim()
const n=(v,d=2)=>v==null?'-':Number(v).toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d})
const date=v=>v?.split('-').reverse().join('/')||'Sin fecha'
const fields=[['rpm','RPM',0,52],['alpha','Alfa',1,28],['efficiency','Efic. %',1,42],['cutsKg','Cortes/kg',2,44],['cc','CC',0,38],['joins','J',0,38],['cardaKgH','kg/h cardas',1,44],['cvm','CVm %',2,44],['neps','Neps +200/km',0,44],['preparationSamples','Muest. prep.',0,46],['tenacity','Tenac. cN/tex',2,46],['elongation','Elong. %',2,44]]
const dailyLab=key=>['cvm','neps','tenacity','elongation'].includes(key)
export const pdfTraceGroups=detail=>detail.map(row=>({row,lines:[{label:'Día',turn:null},...['A','B','C'].map(label=>({label,turn:row.turnRows?.find(t=>t.shift===label),missing:!row.turnRows?.some(t=>t.shift===label)}))]}))

export function panoramaPdfOptions(report,selection={}){
  if(!report?.options?.end||!Array.isArray(report.detail)||!report.cardas)throw new Error('Actualizá el panorama antes de generar el PDF.')
  const metric=selection.metric||'cvm',limit=Number(selection.limit??report.cardas.defaultCvmLimit??4)
  if(!cardasMetrics.some(m=>m.key===metric)||!Number.isFinite(limit)||limit<=0)throw new Error('Revisá el indicador y la referencia de la matriz.')
  const compact=compactCardasRows(report.cardas)
  if(report.detail.length>28||compact.rows.length>23)throw new Error('Esta consulta no cabe en dos páginas con texto legible. Elegí otro día o compartí las tablas como imagen.')
  return {metric,limit,compact}
}

export async function createHilanderiaPdf(report,selection={},assets=null){
  const options=panoramaPdfOptions(report,selection)
  const {jsPDF}=await import('jspdf')
  assets??=await loadHilanderiaPdfAssets()
  const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a3',compress:true,putOnlyUsedFonts:true})
  for(const [style,data] of [['normal',assets.regular],['bold',assets.bold]]){
    const filename=`Ubuntu-${style}.ttf`
    doc.addFileToVFS(filename,data);doc.addFont(filename,'Ubuntu',style)
  }
  renderHilanderiaPdf(doc,report,{...options,font:'Ubuntu',logo:assets.logo})
  return doc
}
export async function downloadHilanderiaPdf(report,selection={}){
  const generatedAt=new Date()
  const doc=await createHilanderiaPdf(report,selection)
  doc.save(hilanderiaPdfFilename(report.options.end,generatedAt))
}
export function hilanderiaPdfFilename(day,generatedAt=new Date()){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(generatedAt).map(p=>[p.type,p.value]))
  return `hilanderia-${day}_generado-${parts.year}-${parts.month}-${parts.day}_${parts.hour}-${parts.minute}-${parts.second}-${String(generatedAt.getUTCMilliseconds()).padStart(3,'0')}.pdf`
}
export function matrixDeliveryLayout(doc,delivery,width,font){
  if(!delivery)return {lines:[],size:10}
  doc.setFont(font,'normal');doc.setFontSize(10)
  const value=clean(delivery),available=width-1.5
  const singleSize=Math.min(10,10*available/doc.getTextWidth(value))
  if(singleSize>=9.5)return {lines:[value],size:singleSize}
  const lines=value.split(/ (?=kg\/h$|m\/min$)/)
  const size=Math.min(10,...lines.map(line=>10*available/doc.getTextWidth(line)))
  if(size<9.5||lines.length>2)throw new Error('La entrega de la matriz no cabe con texto legible.')
  return {lines,size}
}

export function renderHilanderiaPdf(doc,report,options){
  const {metric,limit,compact,font='Ubuntu',logo}=options,W=420,H=297,L=10,R=410
  doc.setProperties({title:`Hilandería - ${date(report.options.end)}`,subject:'Panorama OE y Matriz de Control Uster',creator:'Santana STC'})
  const text=(value,x,y,size=11,bold=false,color=COLORS.neutral,align='left')=>{
    doc.setFont(font,bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);doc.text(clean(value),x,y,{align})
  }
  const box=(x,y,w,h,fill=[255,255,255])=>{doc.setFillColor(...fill);doc.setDrawColor(218,226,232);doc.setLineWidth(.15);doc.rect(x,y,w,h,'FD')}
  const cell=(value,x,y,w,h,{fill,color=COLORS.neutral,size=10.5,bold=false,align='center'}={})=>{
    box(x,y,w,h,fill)
    doc.setFont(font,bold?'bold':'normal');doc.setFontSize(size)
    const lines=doc.splitTextToSize(clean(value),Math.max(w-2,1))
    if(lines.length*size*.3528>h-1)throw new Error('Una celda excede el espacio disponible en el PDF; no se recortó la información.')
    doc.setTextColor(...color)
    doc.text(lines,align==='left'?x+1:x+w/2,y+(h-lines.length*size*.3528)/2+size*.31,{align})
  }
  const paragraph=(value,x,y,w,size=10)=>{
    doc.setFont(font,'normal');doc.setFontSize(size);doc.setTextColor(...COLORS.neutral)
    const lines=doc.splitTextToSize(clean(value),w);doc.text(lines,x,y)
    return y+lines.length*size*.44
  }
  const header=(title,page)=>{
    if(logo){const image=doc.getImageProperties(logo);doc.addImage(logo,'JPEG',L,9,18,18*image.height/image.width,'santana-logo')}
    text('SANTANA STC / HILANDERÍA',L+24,15,11,true,[14,116,144]);text(title,L+24,27,21,true)
    text(`Día evaluado: ${date(report.options.end)}`,R,15,11,false,COLORS.neutral,'right')
    text(`Evolución OE: ${date(report.options.start)} al ${date(report.options.end)}`,R,25,10.5,false,COLORS.neutral,'right')
    doc.setDrawColor(203,213,225);doc.line(L,36,R,36)
    text(`${page} / 2`,R,H-7,10,false,COLORS.muted,'right')
  }
  header('Panorama OE y trazabilidad',1)
  const x1=L,leftW=110,x2=127,rightW=283
  const notesSize=11.5,notesGap=8,notesWidth=(R-L-2*notesGap)/3
  const observationLayouts=hilanderiaPdfObservations(report).map(paragraphs=>layoutObservation(doc,paragraphs,{font,width:notesWidth,size:notesSize}))
  const notesH=Math.max(...observationLayouts.map(layout=>layout.height))
  const notesY=H-15-notesH
  if(notesY<190)throw new Error('Las observaciones completas no caben en dos páginas con texto legible.')
  const groups=pdfTraceGroups(report.detail),groupGap=.9,traceH=Math.min(8,(notesY-10-75-Math.max(0,groups.length-1)*groupGap)/Math.max(groups.length*4,1))
  if(traceH<5.6)throw new Error('Los tres turnos y sus observaciones no caben en dos páginas con texto legible. Elegí otro día o compartí las tablas como imagen.')
  text('Open End - Cortes naturales/kg',x1,45,13,true)
  const matrix=report.matrix||{fechas:[],filas:[]},colW=(leftW-14)/7,weeklyY=50,rowH=9
  cell('OE',x1,weeklyY,14,rowH,{fill:[241,245,249],bold:true,size:12})
  matrix.fechas.forEach((d,i)=>cell(date(d).slice(0,5),x1+14+i*colW,weeklyY,colW,rowH,{fill:[241,245,249],size:10.5,bold:true}))
  matrix.filas.forEach((row,j)=>{
    const y=weeklyY+(j+1)*rowH;cell(row.etiqueta,x1,y,14,rowH,{bold:true,size:12})
    row.celdas.forEach((c,i)=>{
      const tone=!c.dato?'muted':c.dato.zona==='roja'?'critical':c.dato.zona==='amarilla'?'warning':'good'
      const fill=tone==='critical'?[254,226,226]:tone==='warning'?[254,243,199]:tone==='good'?[236,253,245]:[248,250,252]
      cell(c.dato?n(c.dato.cortesKg):'-',x1+14+i*colW,y,colW,rowH,{fill,color:COLORS[tone],bold:true,size:12})
    })
  })
  const legendY=weeklyY+(matrix.filas.length+1)*rowH+5
  const legendEnd=paragraph('Verde: hasta 0,38 / Ámbar: 0,39-0,49 / Rojo: desde 0,50. - Sin dato.',x1,legendY,leftW,10.5)
  const chartY=legendEnd+10,chartH=notesY-chartY-12
  if(chartH<48)throw new Error('La evolución OE no cabe en la primera página sin recortarse.')
  text('Evolución - Cortes naturales/kg',x1,chartY-3,13,true)
  const cx=x1+10,cw=leftW-13,cy=chartY+5,ch=chartH-15
  const maximum=Math.max(.65,...matrix.filas.flatMap(r=>r.celdas.map(c=>c.dato?.cortesKg??0)))*1.08
  const py=v=>cy+ch-v/maximum*ch
  for(const [lo,hi,fill] of [[0,.39,[236,253,245]],[.39,.5,[255,251,235]],[.5,maximum,[254,242,242]]]){
    doc.setFillColor(...fill);doc.rect(cx,py(hi),cw,py(lo)-py(hi),'F')
  }
  for(const v of [0,.39,.5,maximum]){doc.setDrawColor(203,213,225);doc.line(cx,py(v),cx+cw,py(v));text(n(v),cx-2,py(v)+1,10,false,COLORS.muted,'right')}
  const palette=[[37,99,235],[124,58,237],[8,145,178],[194,65,12],[71,85,105],[190,24,93],[77,124,15],[161,98,7]]
  matrix.filas.forEach((row,j)=>{
    const color=palette[j%palette.length];doc.setDrawColor(...color);doc.setFillColor(...color);doc.setLineWidth(.5)
    row.celdas.forEach((c,i)=>{if(!c.dato)return;const x=cx+i*cw/6,y=py(c.dato.cortesKg),prev=row.celdas[i-1]?.dato
      if(prev)doc.line(cx+(i-1)*cw/6,py(prev.cortesKg),x,y);doc.circle(x,y,.6,'F')})
    text(row.etiqueta,x1+(j%6)*18,chartY+chartH+Math.floor(j/6)*5,10.5,true,color)
  })
  matrix.fechas.forEach((d,i)=>text(date(d).slice(0,5),cx+i*cw/6,cy+ch+5,9.5,false,COLORS.muted,'center'))

  text('Trazabilidad OE - Producción y ensayos',x2,45,13.5,true)
  const widths=[60,45,45,78,45,...fields.map(f=>f[3])].map(v=>v/783*rightW)
  let x=x2,y=50
  for(const [label,count,fill] of [['Identificación',5,[241,245,249]],['OPEN END',6,[239,246,255]],['Cardas + Uster',4,[236,253,245]],['Tensorápido',2,[250,245,255]]]){
    const offset=label==='Identificación'?0:label==='OPEN END'?5:label==='Cardas + Uster'?11:15
    const w=widths.slice(offset,offset+count).reduce((a,b)=>a+b,0);cell(label,x,y,w,9,{fill,bold:true,size:12});x+=w
  }
  const labels=['OE','Lote','Ne / tipo','Alimentación','Turno',...fields.map(f=>f[0]==='neps'?'Neps +200 /km':f[1])]
  y+=9;x=x2;labels.forEach((label,i)=>{cell(label,x,y,widths[i],16,{fill:[248,250,252],size:10.5,bold:true});x+=widths[i]});y+=16
  groups.forEach(({row,lines},groupIndex)=>{
    if(groupIndex)y+=groupGap
    const feeding=row.route==='Con pasador'?'Manuar':row.route==='Directo'?'Rieter':row.route==='Ruta contradictoria'?'Mixta':'Sin dato'
    const identifiers=[row.label.replace('OE ',''),row.lot||'-',`${row.title??'-'} / ${row.kind==='Sin clasificar'?'S/clasif.':row.kind}`,feeding]
    const fill=groupIndex%2?[248,250,252]:[255,255,255]
    x=x2;identifiers.forEach((v,i)=>{cell(v,x,y,widths[i],traceH*4,{size:i===0?14:i===3?10.5:11.5,fill:i===0?[226,235,244]:fill,bold:i<2,color:i===3?[100,116,139]:[30,58,85]});x+=widths[i]})
    lines.forEach(({label,turn,missing},index)=>{
      let at=x2+widths.slice(0,4).reduce((a,b)=>a+b,0)
      cell(label,at,y+index*traceH,widths[4],traceH,{size:index===0?11.5:10.5,bold:true,fill:index===0?[210,224,240]:fill});at+=widths[4]
      fields.forEach(([key,,digits],i)=>{
        const w=widths[i+5],daily=dailyLab(key)
        if(daily&&index>0){at+=w;return}
        const value=daily?row[key]:missing?null:(turn||row)[key]
        const tone=missing&&!daily?'muted':oeTraceColor(row,key,turn||null).tone
        const display=key==='cardaKgH'?(missing?'-':traceDeliveryText(turn||row)):n(value,digits)
        const bold=index===0||tone==='critical'
        let size=daily?12.5:index===0?11.5:10.5
        if(key==='cardaKgH'){doc.setFont(font,bold?'bold':'normal');doc.setFontSize(size);size=Math.max(9.5,Math.min(size,size*(w-2.2)/Math.max(doc.getTextWidth(clean(display)),1)))}
        cell(display,at,y+index*traceH,w,daily?traceH*4:traceH,{size,bold,fill:index===0&&!daily?[229,238,248]:fill,color:COLORS[tone]});at+=w
      })
    })
    doc.setDrawColor(71,99,124);doc.setLineWidth(.45);doc.line(x2,y,R,y)
    y+=traceH*4
  })
  doc.setDrawColor(203,213,225);doc.line(L,notesY-5,R,notesY-5)
  observationLayouts.forEach((layout,i)=>{
    for(const line of layout.lines){let at=L+i*(notesWidth+notesGap)
      for(const run of line.runs){text(run.text,at,notesY+line.y,layout.size,run.bold,COLORS[run.tone]);at+=run.width}
    }
  })

  doc.addPage('a3','landscape');header('Matriz de Control Uster',2)
  const metricLabel=cardasMetrics.find(m=>m.key===metric).label
  text(`${metricLabel} / Referencia CVm: ${n(limit)}% / ${report.cardas.trialCount} ensayos / Turnos A 06-14, B 14-22, C 22-06`,L,46,12)
  const cardasLayouts=cardasPdfObservations(report.cardas,limit).map(paragraphs=>layoutObservation(doc,paragraphs,{font,width:notesWidth,size:12}))
  const readingH=Math.max(...cardasLayouts.map(layout=>layout.height))+16
  const w0=[25,48,40,35],mw=(R-L-w0.reduce((a,b)=>a+b,0))/Math.max(compact.machines.length,1),tableY=52,cardaH=Math.min(17,(H-15-readingH-tableY-12)/Math.max(compact.rows.length,1))
  if(cardaH<9)throw new Error('La matriz no cabe en dos páginas con texto legible.')
  const columns=[...w0,...compact.machines.map(()=>mw)]
  x=L;['Fecha','Turno / Laboratorista','Tipo / Ne','Rango horario',...compact.machines.map(m=>'M-'+m.padStart(3,'0'))].forEach((label,i)=>{cell(label,x,tableY,columns[i],12,{fill:[241,245,249],bold:true,size:11});x+=columns[i]})
  compact.rows.forEach((row,i)=>{
    const at=tableY+12+i*cardaH,fill=row.index>0?[255,251,235]:[255,255,255]
    if(i===0)cell(date(report.options.end),L,at,w0[0],compact.rows.length*cardaH,{size:12})
    if(row.shiftSpan)cell(`${row.shift}\n${row.laboratoristas.join(' / ')}`,L+w0[0],at,w0[1],row.shiftSpan*cardaH,{size:12})
    cell(`${row.family} / Ne ${n(row.nominal,3)}`,L+w0[0]+w0[1],at,w0[2],cardaH,{fill,size:11})
    cell(`${row.index>0?'Reensayo ':''}${row.time}`,L+w0[0]+w0[1]+w0[2],at,w0[3],cardaH,{fill,size:11})
    x=L+w0.reduce((a,b)=>a+b,0)
    compact.machines.forEach(machine=>{
      const trial=row.cells[machine],value=trialValue(trial,metric),outside=metric==='cvm'&&value!=null&&value>limit
      box(x,at,mw,cardaH,outside?[254,242,242]:fill)
      if(trial){
        const delivery=trialDeliveryText(trial,row.isDrawFrame)
        const layout=matrixDeliveryLayout(doc,delivery,mw,font)
        const content=[{value:n(value,metric==='titleAvg'?3:2),size:13,bold:true,color:outside?COLORS.critical:COLORS.neutral},...(trial.additional?[{value:'Adicional',size:9,color:COLORS.muted}]:[]),...layout.lines.map(line=>({value:line,size:layout.size,color:COLORS.muted}))]
        const blockH=content.reduce((h,item)=>h+item.size*.3528,0)+(content.length-1)*.3
        if(blockH>cardaH-1)throw new Error(`El control M-${machine.padStart(3,'0')} del ${date(report.options.end)} no cabe con texto legible.`)
        let baseline=at+(cardaH-blockH)/2
        for(const item of content){text(item.value,x+mw/2,baseline+item.size*.31,item.size,item.bold,item.color,'center');baseline+=item.size*.3528+.3}
      }x+=mw
    })
  })
  doc.setDrawColor(71,99,124);doc.setLineWidth(.7);doc.line(L,tableY+12,R,tableY+12)
  y=tableY+12+compact.rows.length*cardaH+8
  text('Lectura de Cardas',L,y,14,true)
  cardasLayouts.forEach((layout,i)=>{
    for(const line of layout.lines){let at=L+i*(notesWidth+notesGap)
      for(const run of line.runs){text(run.text,at,y+6+line.y,layout.size,run.bold,COLORS[run.tone]);at+=run.width}
    }
  })
  if(y+6+Math.max(...cardasLayouts.map(layout=>layout.height))>H-15)throw new Error('La lectura completa no cabe en dos páginas; no se generó un informe recortado.')
  if(doc.getNumberOfPages()!==2)throw new Error('El informe debe contener exactamente dos páginas.')
  return doc
}
