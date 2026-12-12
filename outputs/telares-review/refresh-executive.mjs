import pg from '../../backend/node_modules/pg/lib/index.js'
import dotenv from '../../backend/node_modules/dotenv/lib/main.js'
import fs from 'node:fs'
import { revisionOptions, revisionQueries, buildRevision } from '../../backend/services/telaresRevision.mjs'
import { sqlParseDate } from '../../backend/services/metricasAnalisisService.mjs'
import { createTelaresExecutivePdf } from '../../frontend/src/utils/telaresRevisionExecutivePdf.js'
dotenv.config({path:'backend/.env',quiet:true})
const options=revisionOptions(process.argv[2]?{end:process.argv[2]}:{})
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD||'stc_password_2026',connectionTimeoutMillis:4000})
let client
try {
 client=await pool.connect()
 await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
 await client.query("SET LOCAL statement_timeout = '45s'")
 const queries=revisionQueries(options)
 const production=await client.query(queries.production),quality=await client.query(queries.quality)
 const sourceDates=(await client.query(`SELECT (SELECT MAX(${sqlParseDate('btrim("DT_BASE_PRODUCAO")')})::text FROM tb_produccion WHERE btrim("FILIAL")='05' AND btrim("SELETOR")='TECELAGEM') AS latest_production,(SELECT MAX(${sqlParseDate('btrim("DAT_PROD")')})::text FROM tb_calidad WHERE btrim("EMP")='STC') AS latest_quality`)).rows[0]
 const report=buildRevision(production.rows,quality.rows,options)
 await client.query('COMMIT')
 fs.writeFileSync(`outputs/telares-review/real-data-report-${options.end}.json`,JSON.stringify({...report,sourceDates},null,2))
 const result=await createTelaresExecutivePdf(report)
 const output='output/pdf/'+result.filename
 fs.mkdirSync('output/pdf',{recursive:true})
 fs.writeFileSync(output,Buffer.from(result.doc.output('arraybuffer')))
 console.log(JSON.stringify({output,pages:result.doc.getNumberOfPages(),options,sourceDates,counts:report.counts,warnings:report.warnings,selected:report.rows.filter(row=>result.ids.includes(row.id)).map(row=>({id:row.id,priority:row.priority,score:row.score,efficiency:row.current.efficiency,secondWeaving:row.current.weavingSecondPercent,meters:row.current.weavingSecondMeters}))}))
} catch(e) {if(client)await client.query('ROLLBACK').catch(()=>{});console.log(e.message);process.exitCode=1}
finally{client?.release();await pool.end()}
