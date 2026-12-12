import express from 'express'
import { pieceKey } from '../../shared/stockPecas.js'
const ensure = pool => pool.query("CREATE TABLE IF NOT EXISTS tb_estoque_pecas_decisiones (piece_key TEXT PRIMARY KEY, data JSONB NOT NULL DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())")
export default function stockPecasRouter(pool) {
  const router=express.Router()
  router.get('/',async(_req,res)=>{
    try {
      await ensure(pool)
      if(!(await pool.query("SELECT to_regclass('public.tb_estoque_pecas') AS name")).rows[0].name) return res.json({rows:[],decisions:{},pendingImport:true})
      const [stock,decisions,metadata]=await Promise.all([
        pool.query('SELECT * FROM tb_estoque_pecas'),
        pool.query('SELECT piece_key,data FROM tb_estoque_pecas_decisiones'),
        pool.query("SELECT last_import_date,file_mtime FROM tb_import_metadata WHERE table_name='tb_estoque_pecas'")
      ])
      res.json({rows:stock.rows,decisions:Object.fromEntries(decisions.rows.map(r=>[r.piece_key,r.data])),metadata:metadata.rows[0]||{}})
    } catch(error) { res.status(500).json({error:error.message}) }
  })
  router.put('/decisions',async(req,res)=>{
    const {keys,patch}=req.body||{}
    if(!Array.isArray(keys)||!keys.length||keys.length>20000||keys.some(k=>typeof k!=='string'||k.length>500)||!patch||typeof patch!=='object'||Array.isArray(patch)) return res.status(400).json({error:'Selección inválida.'})
    const fields=Object.keys(patch)
    if(!fields.length||fields.some(k=>!['category','color','note'].includes(k)) ||
      ('category' in patch && patch.category!==null && !['CONFE','MAYO','TOP','DIRE'].includes(patch.category)) ||
      ('color' in patch && !['PENDIENTE','CONFORME','FUERA_PATRON'].includes(patch.color)) ||
      ('note' in patch && (typeof patch.note!=='string'||patch.note.length>2000))) return res.status(400).json({error:'Clasificación inválida.'})
    let client
    try {
      await ensure(pool);client=await pool.connect();await client.query('BEGIN')
      // Same lock as stock import: never classify a selection against a moving snapshot.
      await client.query('SELECT pg_advisory_xact_lock(721543)')
      const stock=(await client.query('SELECT "EMP","ARTIGO","PARTIDA","SEQ" FROM tb_estoque_pecas')).rows
      const valid=new Set(stock.map(pieceKey))
      if(keys.some(k=>!valid.has(k))) { await client.query('ROLLBACK');return res.status(409).json({error:'El stock cambió. Actualiza la consulta antes de guardar.'}) }
      await client.query(`INSERT INTO tb_estoque_pecas_decisiones(piece_key,data)
        SELECT key,$2::jsonb FROM unnest($1::text[]) AS key
        ON CONFLICT(piece_key) DO UPDATE SET data=tb_estoque_pecas_decisiones.data || EXCLUDED.data,updated_at=NOW()`,[[...new Set(keys)],JSON.stringify(patch)])
      await client.query('COMMIT');res.json({success:true,count:new Set(keys).size})
    }catch(error){if(client)await client.query('ROLLBACK');res.status(500).json({error:error.message})}
    finally{client?.release()}
  })
  return router
}
