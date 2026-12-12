import pg from '../../backend/node_modules/pg/lib/index.js'
import dotenv from '../../backend/node_modules/dotenv/lib/main.js'
import fs from 'node:fs'
import { sqlParseDate, sqlParseNumberIntl } from '../../backend/services/metricasAnalisisService.mjs'
import { getSectorByCodDef } from '../../backend/utils/defectosSectores.mjs'
import { machineLabel } from '../../shared/plantaLabels.js'
dotenv.config({path:'backend/.env',quiet:true})
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD||'stc_password_2026',connectionTimeoutMillis:4000})
const sector=row=>String(row.source_sector||'').trim().toUpperCase() || getSectorByCodDef(row.code)
const weaving=row=>['TECELAGEM','TEJEDURIA'].includes(sector(row))
const identity=row=>JSON.stringify([row.partida,row.piece,row.label])
const num=sqlParseNumberIntl('btrim("METRAGEM")'),date=sqlParseDate('btrim("DAT_PROD")')
try{
 await pool.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
 const meta=(await pool.query(`SELECT COUNT(*) AS records, MIN(${date})::text AS first_day,MAX(${date})::text AS last_day FROM tb_calidad WHERE btrim("EMP")='STC'`)).rows[0]
 const sql=`WITH base AS (
 SELECT btrim("PARTIDA") AS partida,btrim("PEÇA") AS piece,btrim("ETIQUETA") AS label,btrim("TEAR") AS machine,
 btrim("ARTIGO") AS article,btrim("GRP_DEF") AS source_sector,btrim("COD_DE") AS code,btrim("DEFEITO") AS defect,
 btrim("QUALIDADE") AS quality,${num} AS meters,${date}::text AS reviewed_day,
 "DT INI TEC" AS weaving_start,"DT FIM TEC" AS weaving_end
 FROM tb_calidad WHERE btrim("EMP")='STC'
 ),pieces AS (SELECT *,COUNT(*) OVER w AS piece_records,
 COUNT(*) FILTER (WHERE quality ILIKE 'SEGUNDA%') OVER w AS second_records,
 SUM(meters) OVER w AS piece_meters
 FROM base WINDOW w AS (PARTITION BY partida,piece,label))
 SELECT * FROM pieces WHERE quality ILIKE 'SEGUNDA%' AND meters>=40
 ORDER BY reviewed_day DESC NULLS LAST,meters DESC,partida,piece,label,code`
 const all=(await pool.query(sql)).rows
 const rows=all.filter(weaving).map(row=>({...row,telar:machineLabel(row.machine,'telar')}))
 const last=meta.last_day,from=last?new Date(Date.parse(last+'T12:00:00Z')-29*86400000).toISOString().slice(0,10):null
 const recent=rows.filter(r=>r.reviewed_day>=from&&r.reviewed_day<=last)
 const years={};for(const row of rows){const year=row.reviewed_day?.slice(0,4)||'sin fecha';years[year]=(years[year]||0)+1}
 const top=recent.slice(0,10)
 const multi=recent.find(r=>Number(r.second_records)>1)||rows.find(r=>Number(r.second_records)>1)
 let example=[]
 if(multi) example=(await pool.query(`SELECT btrim("PARTIDA") AS partida,btrim("PEÇA") AS piece,btrim("ETIQUETA") AS label,"TEAR" AS machine,"QUALIDADE" AS quality,"COD_DE" AS code,"DEFEITO" AS defect,"GRP_DEF" AS source_sector,${num} AS meters,"DAT_PROD" AS reviewed_day FROM tb_calidad WHERE btrim("EMP")='STC' AND btrim("PARTIDA") IS NOT DISTINCT FROM $1 AND btrim("PEÇA") IS NOT DISTINCT FROM $2 AND btrim("ETIQUETA") IS NOT DISTINCT FROM $3 ORDER BY ${num} DESC`,[multi.partida,multi.piece,multi.label])).rows
 await pool.query('COMMIT')
 const result={capturedAt:new Date().toISOString(),meta,thresholdMeters:40,counts:{allSecondSegments40:all.length,weavingSegments40:rows.length,weavingPieces:new Set(rows.map(identity)).size,weavingSegments40WithOtherSecondRows:rows.filter(r=>Number(r.second_records)>1).length},years,recent:{from,to:last,segments:recent.length,pieces:new Set(recent.map(identity)).size},top,example,rows}
 fs.writeFileSync('outputs/telares-review/quality-segments-40m.json',JSON.stringify(result,null,2))
 console.log(JSON.stringify({...result,rows:undefined}))
}catch(e){await pool.query('ROLLBACK').catch(()=>{});console.log(e.message);process.exitCode=1}finally{await pool.end()}
