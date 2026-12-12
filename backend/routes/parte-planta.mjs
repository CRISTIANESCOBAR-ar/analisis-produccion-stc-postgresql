import { buildCardasOverview } from '../services/cardasParte.mjs'
import express from 'express'
import { loadPartePlanta, validDate, buildQueries, sourceVersionQuery, sourceVersion } from '../services/partePlanta.mjs'
import { prepareAiEvidence } from '../services/partePlantaAI.mjs'

export default function partePlantaRouter(pool) {
  const router = express.Router()
  router.use((req,res,next)=>{res.set('Cache-Control','no-store');next()})
  router.get('/version',async(req,res)=>{
    try {res.json({version:sourceVersion((await pool.query(sourceVersionQuery)).rows)})}
    catch {res.status(503).json({error:'No se pudo comprobar la actualización de las fuentes.'})}
  })
  router.get('/cardas',async(req,res)=>{
    if(!validDate(req.query.date))return res.status(400).json({error:'Fecha inválida; usa YYYY-MM-DD.'})
    const queries=buildQueries(req.query.date)
    const results=await Promise.allSettled([pool.query(queries.cardas.sql,queries.cardas.values),pool.query(queries.cardasLab.sql,queries.cardasLab.values)])
    res.json(buildCardasOverview(req.query.date,results[0].status==='fulfilled'?results[0].value.rows:[],results[1].status==='fulfilled'?results[1].value.rows:[],{productionError:results[0].status==='rejected',labError:results[1].status==='rejected'}))
  })
  router.get('/',async(req,res)=>{
    if (!validDate(req.query.date)) return res.status(400).json({error:'Fecha inválida; usa YYYY-MM-DD.'})
    try { res.json(await loadPartePlanta(pool,req.query.date)) }
    catch { res.status(500).json({error:'No se pudo preparar el parte de planta.'}) }
  })
  router.post('/preparar-ia',async(req,res)=>{
    if (!validDate(req.body?.date)) return res.status(400).json({error:'Fecha inválida; usa YYYY-MM-DD.'})
    try {
      const report = await loadPartePlanta(pool,req.body.date)
      if (req.body.hash !== report.hash) return res.status(409).json({error:'Los datos cambiaron. Actualiza y revisa la nueva versión.'})
      res.json(prepareAiEvidence(report))
    } catch { res.status(500).json({error:'No se pudo preparar la evidencia. El borrador local sigue disponible.'}) }
  })
  return router
}
