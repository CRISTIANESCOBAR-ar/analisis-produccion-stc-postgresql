const fmt = (v,d=1) => v == null ? '—' : Number(v).toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d})
const ratio = (a,b) => Number(b)>0 ? Number(a)*100/Number(b) : null
const metrics = r => ({...r, Pts_100m2:ratio(r.puntos,r.area), Perc_Sin_Pts:ratio(r.Rollos_Sin_Pts,r.Rollos_1era)})
export function rankingPeriod(data,periodo) {
  const rows=data.filter(r=>r.periodo===periodo && r.Mts_Total>0).map(metrics)
    .sort((a,b)=>b.Mts_Total-a.Mts_Total || a.Revisor.localeCompare(b.Revisor,'es'))
  const sums={}
  for(const k of ['Mts_Total','area','puntos','Rollos_1era','Rollos_Sin_Pts','partidas','repro'])
    sums[k]=rows.reduce((s,r)=>s+Number(r[k]),0)
  return {rows,total:metrics(sums)}
}

export function drawRanking(doc,fecha,mes,dia,logo,logoWidth) {
  const navy=[30,51,77], teal=[14,116,144], muted=[71,85,105]
  function text(value,x,y,size=10,bold=false,color=navy,align='left',width=280){
    doc.setFont('Ubuntu',bold?'bold':'normal')
    doc.setFontSize(size)
    doc.setTextColor(...color)
    const string=String(value)
    if(doc.getTextWidth(string)>width)doc.setFontSize(size*width/doc.getTextWidth(string))
    doc.text(string,x,y,{align})
  }
  const date=fecha.split('-').reverse().join('/')
  doc.addImage(logo,'JPEG',10,6,logoWidth,19,'santana-logo')
  text('SANTANA STC / REVISIÓN CQ',logoWidth+15,10,8,true,teal)
  text('Ranking de revisores',logoWidth+15,20,20,true)
  text('Corte al '+date,287,19,11,true,navy,'right')
  const cards=[['Metros del día',fmt(dia.total.Mts_Total,0)],['Metros del mes',fmt(mes.total.Mts_Total,0)],
    ['Pts/100 m² del día',fmt(dia.total.Pts_100m2)],['Primera sin puntos · día',dia.total.Perc_Sin_Pts==null?'—':fmt(dia.total.Perc_Sin_Pts)+' %']]
  cards.forEach(([title,val],i)=>{
    const x=10+70*i
    doc.setFillColor(241,245,249);doc.roundedRect(x,29,67,18,1.5,1.5,'F')
    text(title,x+3,35,10,true,muted);text(val,x+3,43,16,true)
  })
  const count=Math.max(mes.rows.length,dia.rows.length)
  const h=Math.min(8.8,89/(count+1))
  if(h<4)throw new Error('El ranking supera el espacio disponible para una página legible.')
  function table(x,period,title,totalLabel){
    text(title,x,56,13,true,teal)
    const widths=[8,34,20,17,19,18,19]
    function row(vals,y,height,header=false,total=false){
      if(header||total){
        doc.setFillColor(...(total?[224,242,245]:[236,241,246]))
        doc.rect(x,y,135,height,'F')
      }
      let at=x
      vals.forEach((val,i)=>{
        const w=widths[i], lines=String(val).split('\n')
        lines.forEach((line,k)=>text(line,i===1?at+1:at+w-1.2,y+height/2+1.1+(k-(lines.length-1)/2)*3.6,
          header?9:Math.min(total?11:i===2?10.5:10,h*1.95),header||total||i===2,total?teal:navy,i===1?'left':'right',w-2))
        at+=w
      })
      doc.setDrawColor(215,226,234);doc.setLineWidth(.15);doc.line(x,y+height,x+135,y+height)
    }
    row(['Nº','Revisor','Metros','Pts/100\nm²','Sin pts\n%','Repro\nm','Partidas\n≠ N'],59,11,true)
    const cells=r=>[fmt(r.Mts_Total,0),fmt(r.Pts_100m2),fmt(r.Perc_Sin_Pts),fmt(r.repro,0),fmt(r.partidas,0)]
    period.rows.forEach((r,i)=>row([i+1,r.Revisor,...cells(r)],70+i*h,h))
    row(['',totalLabel,...cells(period.total)],70+period.rows.length*h,h,false,true)
  }
  table(10,mes,'Acumulado del 01/'+date.slice(3,5)+' al '+date,'TOTAL MES')
  table(152,dia,'Día '+date,'TOTAL DÍA')
  const peak=(rows,k)=>rows.filter(r=>r[k]!=null).sort((a,b)=>b[k]-a[k])[0]
  const leader=dia.rows[0], clean=peak(dia.rows,'Perc_Sin_Pts'), points=peak(dia.rows,'Pts_100m2')
  const monthly=peak(mes.rows,'Pts_100m2'), rework=peak(mes.rows,'repro')
  const base=mes.rows.find(r=>r.Revisor===clean?.Revisor)
  const y=70+(count+1)*h+9
  const amber=[174,82,8], green=[4,120,87]
  const strong=(value,color=navy)=>({value,color})
  function notes(x,title,lines){
    text(title,x,y,12,true,teal)
    lines.filter(Boolean).forEach((line,i)=>{
      const runs=line.map(part=>{
        const bold=typeof part!=='string'
        const value=bold?part.value:part
        doc.setFont('Ubuntu',bold?'bold':'normal')
        doc.setFontSize(10.5)
        return {value,bold,color:bold?part.color:navy,width:doc.getTextWidth(value)}
      })
      const scale=Math.min(1,135/runs.reduce((sum,r)=>sum+r.width,0))
      let at=x
      for(const run of runs){
        text(run.value,at,y+6.5+i*6.2,10.5*scale,run.bold,run.color)
        at+=run.width*scale
      }
    })
  }
  notes(10,'Seguimiento mensual',[
    [strong(fmt(mes.total.repro,0)+' m',mes.total.repro>0?amber:green),' de reproceso',
      ...(rework.repro>0?[' · ',strong(rework.Revisor),' concentra ',strong(fmt(rework.repro,0)+' m',amber)]:[])],
    monthly && [strong(monthly.Revisor),' · Mayor puntaje del mes, ',strong(fmt(monthly.Pts_100m2)+' pts/100 m²',teal),' sobre ',strong(fmt(monthly.Mts_Total,0)+' m')]
  ])
  notes(152,'Desempeño diario',[
    [strong(leader.Revisor),' lidera el volumen con ',strong(fmt(leader.Mts_Total,0)+' m',green)],
    clean && [strong(clean.Revisor),' · ',strong(fmt(clean.Perc_Sin_Pts)+' %',base?.Perc_Sin_Pts!=null && clean.Perc_Sin_Pts>base.Perc_Sin_Pts?amber:teal),' sin puntos en primera',
      ...(base?.Perc_Sin_Pts!=null?[' frente a ',strong(fmt(base.Perc_Sin_Pts)+' %'),' del mes']:[])],
    points && [strong(points.Revisor),' · ',strong(fmt(points.Pts_100m2)+' pts/100 m²',points.Pts_100m2>dia.total.Pts_100m2?amber:teal),' frente a ',strong(fmt(dia.total.Pts_100m2)),' del conjunto']
  ])
  text('Sin pts % sobre rollos de primera. Partidas con ST IND distinto de N contadas por revisor. Se excluyen retalhos.',10,195,8,false,muted)
  text('Página 1 de '+(dia.rows.length+1),287,204,9,false,muted,'right')
}
