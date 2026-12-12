// Prepare a reviewable payload only. No provider is called from this module.
export function prepareAiEvidence(report) {
  return {
    destination: 'Google Gemini (proveedor configurado en el servidor)',
    enabled: false,
    notice: 'Pendiente de autorización para transmitir datos de planta al proveedor. No se envió información.',
    date: report.date,
    hash: report.hash,
    limitations: report.limitations,
    cardas: report.cardas ? {...report.cardas,matrices:report.cardas.matrices.map(matrix=>({...matrix,shifts:matrix.shifts.map(shift=>({...shift,rounds:shift.rounds.map(round=>({...round,cells:Object.fromEntries(Object.entries(round.cells).map(([id,trial])=>{if(!trial)return [id,null];const {laboratorista,...evidence}=trial;return [id,evidence]}))}))}))}))} : null,
    naming: ['Usar OE 9, Telar 1 y Lote 142; conservar códigos originales solo para relaciones internas.', 'No atribuir causas ni pérdidas monetarias sin evidencia.'],
    evidence: report.sectors.map(s=>({id:s.id,sector:s.title,state:s.state,note:s.note,totalRows:s.rows.length,
      rows:s.rows.slice(0,20).map((row,index)=>s.id==='calidad'?{...row,label:`Revisor ${index+1} (anonimizado)`}:row),omitted:Math.max(0,s.rows.length-20)}))
  }
}
