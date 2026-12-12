import express from 'express'
import fs from 'node:fs/promises'
import { parse } from 'csv-parse/sync'
import { buildFibraOverview } from '../services/fibraOverview.js'
import { generateFibraReport } from '../services/fibraReport.js'
import { loadStockProjection } from '../services/fibraStock.js'

export default function fibraOverviewRouter(pool) {
  const router = express.Router()
  router.get('/stock', async (req, res) => {
    res.set('Cache-Control', 'no-store')
    try { res.json(await loadStockProjection(pool)) }
    catch (error) { console.error('Stock fibra:', error.name); res.status(500).json({ error: 'No se pudo consultar el stock y la mezcla vigente.' }) }
  })
  router.post('/report', async (req, res) => {
    res.set('Cache-Control', 'no-store')
    try {
      const demo = req.query.demo === '1'
      let overview
      if (demo) {
        const content = await fs.readFile(new URL('../../docs/Calidad_Fibra_Modelo.txt', import.meta.url), 'utf8')
        overview = buildFibraOverview(parse(content, { delimiter: '\t', columns: true, skip_empty_lines: true, bom: true }), Date.now(), { includeRegistered: true })
      } else {
        const { rows } = await pool.query(`SELECT * FROM vw_calidad_fibra_efectiva WHERE btrim("TIPO_MOV") IN ('NFE', 'MIST')`)
        overview = buildFibraOverview(rows, Date.now(), { includeRegistered: true })
        const metadata = await pool.query(`SELECT last_import_date FROM tb_import_metadata WHERE lower(table_name) = 'tb_calidad_fibra'`).catch(() => ({ rows: [] }))
        overview.importedAt = metadata.rows[0]?.last_import_date ?? null
      }
      try {
        const version = (await pool.query('SELECT version_nombre FROM tb_config_hilos ORDER BY created_at DESC LIMIT 1')).rows[0]?.version_nombre || 'Estándar 2026'
        const rules = (await pool.query('SELECT * FROM tb_config_tolerancias WHERE version_nombre = $1 ORDER BY id ASC', [version])).rows
        overview.standards = { version, rules: rules.filter((r, index) => rules.findIndex(other => other.parametro === r.parametro) === index) }
      } catch { overview.standards = null }
      res.json(await generateFibraReport(overview, { demo, useAi: req.query.ai === '1' }))
    } catch (error) { console.error('Informe fibra:', error.name); res.status(500).json({ error: 'No se pudo preparar el informe de fibra.' }) }
  })
  router.get('/', async (req, res) => {
    res.set('Cache-Control', 'no-store')
    try {
      if (req.query.demo === '1') {
        const content = await fs.readFile(new URL('../../docs/Calidad_Fibra_Modelo.txt', import.meta.url), 'utf8')
        return res.json({ ...buildFibraOverview(parse(content, { delimiter: '\t', columns: true, skip_empty_lines: true, bom: true })), mode: 'demo', importedAt: null })
      }
      const { rows } = await pool.query(`SELECT * FROM vw_calidad_fibra_efectiva WHERE btrim("TIPO_MOV") IN ('NFE', 'MIST')`)
      const metadata = await pool.query(`SELECT last_import_date FROM tb_import_metadata WHERE lower(table_name) = 'tb_calidad_fibra'`).catch(() => ({ rows: [] }))
      res.json({ ...buildFibraOverview(rows), mode: 'live', importedAt: metadata.rows[0]?.last_import_date ?? null })
    } catch (error) { console.error('Resumen fibra:', error); res.status(500).json({ error: 'No se pudo consultar calidad de fibra. Verifica la conexión y las importaciones.' }) }
  })
  return router
}
