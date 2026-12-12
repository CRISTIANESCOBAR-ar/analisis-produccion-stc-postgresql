import express from 'express'
import path from 'node:path'
import { parseRecipeFile,hash } from '../services/articulosSource.js'
import { ensureArticulosSchema,currentState,stateToken,planVersions,applyVersions,captureCurrentFichas,HISTORY_LOCK } from '../services/articulosHistory.js'
import { compareArticles,versionDiff } from '../../shared/articulosComparison.js'

const validId = id => /^\d+$/.test(String(id))&&Number(id)>0
const actor = body => String(body.actor??'Operador STC').trim().slice(0,120)||'Operador STC'
function upload(body) {
  if(typeof body.file!=='string'||!/^.+\.(xlsx|csv)$/i.test(body.file)||typeof body.base64!=='string'||body.base64.length>28_000_000||!body.base64.length||!/^[A-Za-z0-9+/]*={0,2}$/.test(body.base64))throw Error('Archivo inválido; máximo 20 MB, XLSX o CSV.')
  const bytes=Buffer.from(body.base64,'base64'),file=path.basename(body.file)
  const records=parseRecipeFile(bytes,file)
  const coverage=body.coverage??'partial'
  if(!['partial','complete'].includes(coverage))throw Error('Alcance inválido.')
  return {source:{file,bytes},records,coverage,scope:String(body.scope??'05').trim(),actor:actor(body)}
}
export async function buildComparison(db,body) {
  const names=['baseFichaId','devFichaId','baseRecipeId','devRecipeId']
  if(names.some(n=>!validId(body[n])))throw Error('Seleccioná las cuatro versiones de ficha y receta.')
  const versions=(await db.query('SELECT * FROM tb_articulos_versiones WHERE id=ANY($1::bigint[])',[names.map(n=>String(body[n]))])).rows
  const picked=names.map(n=>versions.find(v=>String(v.id)===String(body[n])))
  if(picked.some(v=>!v))throw Error('No se encontró una de las versiones seleccionadas.')
  const [bf,df,br,dr]=picked
  if(bf.kind!=='ficha'||df.kind!=='ficha'||br.kind!=='receta'||dr.kind!=='receta'||bf.articulo!==br.articulo||df.articulo!==dr.articulo)throw Error('Las fichas y recetas seleccionadas no corresponden al mismo artículo en cada lado.')
  const settings={mode:body.settings?.mode,tolerance:body.settings?.tolerance,baseMeters:body.settings?.baseMeters,devMeters:body.settings?.devMeters}
  const result=compareArticles(bf.payload.technical,df.payload.technical,br.payload.technical.lines,dr.payload.technical.lines,settings)
  return {result,settings,versions:picked.map(v=>({id:v.id,kind:v.kind,scope:v.scope,articulo:v.articulo,import_id:v.import_id,created_at:v.created_at}))}
}
export default function articulosDesarrollosRouter(pool) {
  const router=express.Router()
  const handle = fn => async(req,res)=>{try{await ensureArticulosSchema(pool);await fn(req,res)}catch(e){res.status(e.status??400).json({error:e.message})}}
  router.get('/catalogo',handle(async(_req,res)=>{
    const rows=(await pool.query(`SELECT a.kind,a.scope,a.articulo,a.present,a.version_id,a.last_seen_import_id,v.created_at,v.payload->'technical' AS data
      FROM tb_articulos_actuales a JOIN tb_articulos_versiones v ON v.id=a.version_id ORDER BY a.articulo,a.kind,a.scope`)).rows
    res.json({rows,pendingFichas:!rows.some(r=>r.kind==='ficha')})
  }))
  router.post('/capturar-fichas',handle(async(req,res)=>res.json(await captureCurrentFichas(pool,actor(req.body)))))
  router.post('/recetas/preview',handle(async(req,res)=>{
    const input=upload(req.body),current=await currentState(pool,'receta')
    const plan=planVersions(input.records,current,input.coverage,input.scope)
    const sourceHash=hash(input.source.bytes)
    res.json({token:hash([stateToken(current),sourceHash,input.coverage,input.scope]),sha256:sourceHash,report:plan.report,articles:input.records.length,lines:input.records.reduce((s,r)=>s+r.technical.lines.length,0),changes:plan.changes.filter(r=>r.type).map(r=>({article:r.article,scope:r.scope,type:r.type,differences:versionDiff('receta',current.find(v=>v.scope===r.scope&&v.articulo===r.article)?.payload.technical,r.technical)}))})
  }))
  router.post('/recetas/importar',handle(async(req,res)=>{
    const input=upload(req.body)
    if(typeof req.body.token!=='string'||req.body.token.length!==64||hash(input.source.bytes)!==req.body.sha256)throw Error('Primero previsualizá este archivo y su alcance.')
    const c=await pool.connect()
    try {
      await c.query('BEGIN');await c.query(`SELECT pg_advisory_xact_lock(${HISTORY_LOCK})`)
      const expectedToken=stateToken(await currentState(c,'receta'))
      if(hash([expectedToken,hash(input.source.bytes),input.coverage,input.scope])!==req.body.token)throw Object.assign(Error('La base o el alcance cambió. Volvé a previsualizar el archivo.'),{status:409})
      const result=await applyVersions(c,{kind:'receta',...input,expectedToken})
      await c.query('COMMIT');res.json(result)
    }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
  }))
  router.get('/versiones',handle(async(req,res)=>{
    const article=String(req.query.article??'').trim()
    if(!article)throw Error('Falta el código del artículo.')
    res.json({rows:(await pool.query(`SELECT v.*,i.source_file,i.actor,i.coverage,i.source_mtime,
      a.version_id=v.id AS current,a.present FROM tb_articulos_versiones v
      JOIN tb_articulos_importaciones i ON i.id=v.import_id
      LEFT JOIN tb_articulos_actuales a ON a.kind=v.kind AND a.scope=v.scope AND a.articulo=v.articulo
      WHERE v.articulo=$1 ORDER BY v.id DESC`,[article])).rows})
  }))
  router.get('/importaciones',handle(async(_req,res)=>res.json({rows:(await pool.query('SELECT id,kind,created_at,source_file,source_sha256,source_mtime,actor,coverage,report FROM tb_articulos_importaciones ORDER BY id DESC LIMIT 100')).rows})))
  router.get('/importaciones/:id/archivo',handle(async(req,res)=>{
    if(!validId(req.params.id))throw Error('Importación inválida.')
    const r=(await pool.query('SELECT source_file,source_bytes FROM tb_articulos_importaciones WHERE id=$1',[req.params.id])).rows[0]
    if(!r)return res.status(404).json({error:'Archivo no encontrado.'})
    res.attachment(r.source_file.replace(/[\r\n]/g,'_'));res.send(r.source_bytes)
  }))
  router.post('/comparar',handle(async(req,res)=>res.json(await buildComparison(pool,req.body))))
  router.post('/comparaciones',handle(async(req,res)=>{
    const title=String(req.body.title??'').trim(),observations=String(req.body.observations??'')
    if(!title||title.length>200||observations.length>15000)throw Error('Indicá un título de hasta 200 caracteres y observaciones de hasta 15.000.')
    const comparison=await buildComparison(pool,req.body)
    const id=(await pool.query(`INSERT INTO tb_articulos_comparaciones(title,actor,base_ficha_id,dev_ficha_id,base_receta_id,dev_receta_id,settings,observations,result)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,[title,actor(req.body),...['baseFichaId','devFichaId','baseRecipeId','devRecipeId'].map(n=>req.body[n]),JSON.stringify(comparison.settings),observations,JSON.stringify(comparison)])).rows[0].id
    res.json({id,...comparison})
  }))
  router.get('/comparaciones',handle(async(_req,res)=>res.json({rows:(await pool.query(`SELECT c.*,
    EXISTS (SELECT 1 FROM tb_articulos_actuales a JOIN tb_articulos_versiones v USING(kind,scope,articulo)
      WHERE v.id IN(c.base_ficha_id,c.dev_ficha_id,c.base_receta_id,c.dev_receta_id) AND (a.version_id<>v.id OR NOT a.present)) AS newer_available
    FROM tb_articulos_comparaciones c ORDER BY c.id DESC LIMIT 100`)).rows})))
  return router
}
