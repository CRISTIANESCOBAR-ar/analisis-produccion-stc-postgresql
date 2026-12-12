import express from 'express'
import { correctionState, ensureHviCorrectionsSchema, validateCorrectionInput, HVI_FIELDS } from '../services/hviCorrections.js'

export default function hviCorrectionsRouter(pool) {
  const router = express.Router()
  router.use(async (_req, res, next) => {
    try { await ensureHviCorrectionsSchema(pool); next() }
    catch (error) { res.status(500).json({ error: error.message }) }
  })
  router.get('/', async (_req, res) => {
    try {
      const { rows } = await pool.query('SELECT * FROM tb_hvi_local_corrections ORDER BY created_at DESC, id DESC')
      const sources = rows.length ? (await pool.query(`SELECT f.* FROM tb_calidad_fibra f
        WHERE "TIPO_MOV" = 'NFE' AND btrim("ID") = ANY($1::text[])`, [[...new Set(rows.map(c => c.sample_id))]])).rows : []
      res.json({ fields: HVI_FIELDS, corrections: rows.map(c => ({ ...c, state: correctionState(c, sources) })) })
    } catch (error) { res.status(500).json({ error: error.message }) }
  })
  router.get('/source', async (req, res) => {
    const id = String(req.query.id || '').trim()
    if (!id || id.length > 100) return res.status(400).json({ error: 'Indica un ID NFE válido' })
    try {
      const { rows } = await pool.query(`SELECT * FROM tb_calidad_fibra WHERE "TIPO_MOV" = 'NFE' AND btrim("ID") = $1`, [id])
      res.json({ rows })
    } catch (error) { res.status(500).json({ error: error.message }) }
  })
  router.post('/', async (req, res) => {
    let body
    try { body = validateCorrectionInput(req.body) }
    catch (error) { return res.status(400).json({ error: error.message }) }
    let client
    try {
      client = await pool.connect()
      await client.query('BEGIN')
      await client.query('SELECT pg_advisory_xact_lock(721541)')
      const { rows } = await client.query(`SELECT * FROM tb_calidad_fibra WHERE "TIPO_MOV" = 'NFE' AND btrim("ID") = $1`, [body.sampleId.trim()])
      if (rows.length !== 1 || String(rows[0].DATA_MOVIMENTO || '').trim() !== body.sourceDate.trim()) throw new Error('NFE ausente o ambiguo. No se puede propagar una corrección a sus consumos.')
      const row = rows[0]
      const original = String(row[body.variable] ?? '').trim()
      if (original !== String(body.originalValue ?? '').trim()) throw new Error('El valor original cambió. Vuelve a consultar el NFE.')
      if (original === body.correctedValue) throw new Error('El valor propuesto coincide con el original')
      for (const field of ['ID', 'ITEM', 'LOTE', 'PRODUTOR']) {
        if (!String(row[field] || '').trim()) throw new Error(`El NFE no tiene ${field}: identidad insuficiente`)
      }
      const result = await client.query(`INSERT INTO tb_hvi_local_corrections
        (sample_id, item, material_lot, producer, source_date, variable, original_value, corrected_value, basis, responsible, reason)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [row.ID.trim(), row.ITEM.trim(), row.LOTE.trim(), row.PRODUTOR.trim(), row.DATA_MOVIMENTO.trim(), body.variable, original, body.correctedValue, body.basis, body.responsible, body.reason])
      await client.query('COMMIT')
      res.json({ correction: result.rows[0] })
    } catch (error) {
      if (client) await client.query('ROLLBACK')
      res.status(!client ? 500 : error.code === '23505' ? 409 : 400).json({ error: error.code === '23505' ? 'Ya existe una corrección activa para esta muestra y variable. Retírala antes de registrar otra.' : error.message })
    } finally { client?.release() }
  })
  router.post('/:id/withdraw', async (req, res) => {
    const responsible = String(req.body.responsible || '').trim(), reason = String(req.body.reason || '').trim()
    if (!/^\d+$/.test(req.params.id) || !responsible || !reason || responsible.length > 200 || reason.length > 1000) return res.status(400).json({ error: 'Indica responsable y motivo de retiro' })
    try {
      const { rows } = await pool.query(`UPDATE tb_hvi_local_corrections SET active = FALSE, withdrawn_at = NOW(),
        withdrawn_by = $2, withdrawal_reason = $3 WHERE id = $1 AND active RETURNING id`, [req.params.id, responsible.trim(), reason.trim()])
      if (!rows.length) return res.status(404).json({ error: 'Corrección activa no encontrada' })
      res.json({ success: true })
    } catch (error) { res.status(500).json({ error: error.message }) }
  })
  return router
}
