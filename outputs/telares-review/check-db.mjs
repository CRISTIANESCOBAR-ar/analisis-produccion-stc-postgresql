import pg from '../../backend/node_modules/pg/lib/index.js'
import dotenv from '../../backend/node_modules/dotenv/lib/main.js'
import { revisionOptions, revisionQueries, buildRevision } from '../../backend/services/telaresRevision.mjs'
import fs from 'node:fs'
dotenv.config({path:'backend/.env', quiet:true})
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD||'stc_password_2026',connectionTimeoutMillis:4000})
try {
 for (const sql of [
 `SELECT "MAQUINA", "DT_BASE_PRODUCAO", "ARTIGO", "TRAMA REDUZIDA 1", "BASE URDUME", "PONTOS_LIDOS", "PONTOS_100%" FROM tb_produccion WHERE btrim("SELETOR")='TECELAGEM' LIMIT 3`,
 `SELECT "TEAR", "DT FIM TEC", "DAT_PROD", "ARTIGO", "TRAMA", "URDUME", "QUALIDADE", "COD_DE", "DEFEITO", "METRAGEM" FROM tb_calidad WHERE btrim("EMP")='STC' LIMIT 3`,
 `SELECT "QUALIDADE",count(*) FROM tb_calidad WHERE btrim("EMP")='STC' GROUP BY 1`,
 `SELECT "COD_DE", "DEFEITO", "GRP_DEF",count(*) FROM tb_calidad WHERE "QUALIDADE" ILIKE 'SEGUNDA%' GROUP BY 1,2,3 ORDER BY count(*) DESC LIMIT 5`
 ]) console.log(JSON.stringify((await pool.query(sql)).rows))
 const options=revisionOptions({end:'2026-12-03'}),queries=revisionQueries(options)
 const began=Date.now()
 const production=await pool.query(queries.production),quality=await pool.query(queries.quality)
 const report=buildRevision(production.rows,quality.rows,options)
 fs.writeFileSync('outputs/telares-review/real-data-report.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify({ms:Date.now()-began,productionGroups:production.rows.length,qualityGroups:quality.rows.length,counts:report.counts,warnings:report.warnings,top:report.rows.slice(0,3).map(r=>({id:r.id,score:r.score,current:r.current,peer:r.peer}))}))
} catch(e) {console.log(e.message);process.exitCode=1}finally{await pool.end()}
