import express from 'express'
import { revisionOptions, revisionQueries, buildRevision } from '../services/telaresRevision.mjs'

export default function telaresRevisionRoutes(pool) {
  const router = express.Router()
  router.get('/', async (req, res) => {
    let options
    try { options = revisionOptions(req.query) }
    catch (error) { return res.status(400).json({ error: error.message }) }
    let client
    try {
      client = await pool.connect()
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      await client.query("SET LOCAL statement_timeout = '45s'")
      const queries = revisionQueries(options)
      const production = await client.query(queries.production)
      const quality = await client.query(queries.quality)
      const report = buildRevision(production.rows, quality.rows, options)
      await client.query('COMMIT')
      res.set('Cache-Control', 'no-store').json(report)
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {})
      console.error('telares-revision:', error.message)
      res.status(503).json({ error: 'No se pudo consultar la tendencia de telares. Intenta nuevamente.' })
    } finally { client?.release() }
  })
  return router
}
