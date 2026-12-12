import express from 'express'
import { hilanderiaOptions, hilanderiaQueries, buildHilanderiaReport } from '../services/hilanderiaRevision.mjs'
import { panoramaOptions, panoramaQueries, buildPanorama } from '../services/hilanderiaPanorama.mjs'

export default function hilanderiaRevisionRoutes(pool) {
  const router = express.Router()
  router.get('/panorama', async (req,res)=>{
    let options,client
    try {options=panoramaOptions(req.query)}catch(e){return res.status(400).json({error:e.message})}
    try {
      client=await pool.connect()
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      await client.query("SET LOCAL statement_timeout = '30s'")
      const sources={}
      for(const [key,query] of Object.entries(panoramaQueries(options))){
        await client.query('SAVEPOINT panorama_source')
        try {sources[key]=await client.query(query)}catch(e){
          await client.query('ROLLBACK TO SAVEPOINT panorama_source');sources[key]={rows:[],error:true}
          console.error(`hilanderia-panorama ${key}:`,e.message)
        }
        await client.query('RELEASE SAVEPOINT panorama_source')
      }
      if(Object.values(sources).every(s=>s.error))throw new Error('Ninguna fuente disponible')
      const report=buildPanorama(sources,options)
      await client.query('COMMIT')
      res.set('Cache-Control','no-store').json(report)
    }catch(e){
      if(client)await client.query('ROLLBACK').catch(()=>{})
      console.error('hilanderia-panorama:',e.message)
      res.status(503).json({error:'No se pudo consultar el panorama de hilandería. Intenta nuevamente.'})
    }finally{client?.release()}
  })
  router.get('/', async (req, res) => {
    let options
    try { options = hilanderiaOptions(req.query) } catch (e) { return res.status(400).json({ error: e.message }) }
    let client
    try {
      client = await pool.connect()
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      await client.query("SET LOCAL statement_timeout = '30s'")
      const sources = {}
      for (const [key, query] of Object.entries(hilanderiaQueries(options))) {
        await client.query('SAVEPOINT source_query')
        try { sources[key] = await client.query(query) }
        catch (error) {
          await client.query('ROLLBACK TO SAVEPOINT source_query')
          sources[key] = { rows: [], error: true }
          console.error(`hilanderia-revision ${key}:`, error.message)
        }
        await client.query('RELEASE SAVEPOINT source_query')
      }
      if (Object.values(sources).every(s => s.error)) throw new Error('Ninguna fuente disponible')
      const report = buildHilanderiaReport(sources, options)
      await client.query('COMMIT')
      res.set('Cache-Control', 'no-store').json(report)
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {})
      console.error('hilanderia-revision:', error.message)
      res.status(503).json({ error: 'No se pudo consultar el seguimiento de hilandería. Intenta nuevamente.' })
    } finally { client?.release() }
  })
  return router
}
