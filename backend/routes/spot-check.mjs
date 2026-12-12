import express from 'express'
import { randomUUID } from 'node:crypto'
import { loadSpotSnapshot } from '../services/spotCheck.mjs'
import { normalizeSpotPartida, emptySpotDraft, validateSpotDraft } from '../../shared/spotCheck.js'

export default function spotCheckRouter(pool) {
  const router = express.Router()
  let schema
  const ensure = () => schema ||= pool.query(`CREATE TABLE IF NOT EXISTS tb_spot_check_auditorias (
    id UUID PRIMARY KEY, partida TEXT NOT NULL, snapshot JSONB NOT NULL, draft JSONB NOT NULL,
    version INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`).catch(e => { schema = null; throw e })
  const respondError = (res, e) => res.status(e.status || 500).json({ error: e.status ? e.message : 'No se pudo consultar o guardar el Spot Check. Intente nuevamente.' })
  const validId = id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  router.get('/partidas/:partida', async (req, res) => {
    try { res.json(await loadSpotSnapshot(pool, req.params.partida)) }
    catch (e) { if (!/^\d{1,8}$/.test(String(req.params.partida).replace(/[-.]/g, ''))) e.status = 400; respondError(res, e) }
  })
  router.get('/catalogo', async (_req, res) => {
    try {
      const result = await pool.query(`SELECT DISTINCT btrim("COD_DEF") AS code,btrim("DESC_DEFEITO") AS description
        FROM tb_defectos WHERE btrim("COD_DEF") ~ '^[0-9]{1,3}$' AND btrim("DESC_DEFEITO") NOT IN ('','--') ORDER BY code,description`)
      res.json(result.rows)
    } catch (e) { respondError(res, e) }
  })
  router.get('/auditorias', async (req, res) => {
    try {
      let partida
      try { partida = normalizeSpotPartida(req.query.partida) } catch (e) { e.status = 400; throw e }
      await ensure()
      const r = await pool.query(`SELECT id,partida,version,created_at,updated_at,draft->>'auditor' AS auditor,
        snapshot->>'name' AS name FROM tb_spot_check_auditorias WHERE partida=$1 ORDER BY updated_at DESC`, [partida])
      res.json(r.rows)
    } catch (e) { respondError(res, e) }
  })
  router.post('/auditorias', async (req, res) => {
    try {
      let partida
      try { partida = normalizeSpotPartida(req.body?.partida) } catch (e) { e.status = 400; throw e }
      const snapshot = await loadSpotSnapshot(pool, partida)
      await ensure()
      const r = await pool.query(`INSERT INTO tb_spot_check_auditorias(id,partida,snapshot,draft)
        VALUES($1,$2,$3::jsonb,$4::jsonb) RETURNING *`, [randomUUID(), partida, JSON.stringify(snapshot), JSON.stringify(emptySpotDraft(snapshot))])
      res.status(201).json(r.rows[0])
    } catch (e) { respondError(res, e) }
  })
  router.get('/auditorias/:id', async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Identificador de auditoría inválido.' })
    try {
      await ensure()
      const r = await pool.query('SELECT * FROM tb_spot_check_auditorias WHERE id=$1', [req.params.id])
      if (!r.rows.length) return res.status(404).json({ error: 'No se encontró la auditoría.' })
      res.json(r.rows[0])
    } catch (e) { respondError(res, e) }
  })
  router.put('/auditorias/:id', async (req, res) => {
    if (!validId(req.params.id) || !Number.isSafeInteger(req.body?.version) || req.body.version < 1) return res.status(400).json({ error: 'Versión o identificador de auditoría inválido.' })
    try {
      await ensure()
      const old = await pool.query('SELECT snapshot FROM tb_spot_check_auditorias WHERE id=$1', [req.params.id])
      if (!old.rows.length) return res.status(404).json({ error: 'No se encontró la auditoría.' })
      let draft
      try { draft = validateSpotDraft(old.rows[0].snapshot, req.body.draft) }
      catch (e) { e.status = 400; throw e }
      const r = await pool.query(`UPDATE tb_spot_check_auditorias SET draft=$2::jsonb,version=version+1,updated_at=NOW()
        WHERE id=$1 AND version=$3 RETURNING version,updated_at`, [req.params.id, JSON.stringify(draft), req.body.version])
      if (!r.rows.length) return res.status(409).json({ error: 'Esta auditoría cambió en otra ventana. Conserve sus cambios y vuelva a abrirla antes de guardar.' })
      res.json(r.rows[0])
    } catch (e) { respondError(res, e) }
  })
  return router
}
