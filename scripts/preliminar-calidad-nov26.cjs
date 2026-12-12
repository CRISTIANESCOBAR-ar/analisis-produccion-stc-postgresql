const fs = require('fs');
const path = require('path');
require('../backend/node_modules/dotenv').config({path:path.join(__dirname,'../backend/.env'),quiet:true});
const {Pool}=require('../backend/node_modules/pg');
const out=path.join(__dirname,'../outputs/cierre-calidad-nov26');
const pool=new Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD||'stc_password_2026',connectionTimeoutMillis:10000});
(async()=>{const c=await pool.connect();try{
 await c.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const result=await c.query(`SELECT "DAT_PROD" fecha,"GRP_DEF" sector,"QUALIDADE" calidad,"METRAGEM" metros,"COD_DE" codigo,"DEFEITO" defecto,"ARTIGO" articulo,"PARTIDA" partida,"ETIQUETA" etiqueta,"LARGURA" ancho,"TEAR" telar,"TUR TEC" turno FROM tb_calidad WHERE "EMP"='STC' AND ("DAT_PROD" LIKE '%/11/2026' OR "DAT_PROD" LIKE '%/10/2026' OR "DAT_PROD" LIKE '2026-11-%' OR "DAT_PROD" LIKE '2026-10-%')`);
 const defectos=await c.query(`SELECT * FROM tb_defectos WHERE "FILIAL"='05' AND ("DATA_PROD" LIKE '%/11/2026' OR "DATA_PROD" LIKE '%/10/2026' OR "DATA_PROD" LIKE '2026-11-%' OR "DATA_PROD" LIKE '2026-10-%')`);
 const fichas=await c.query(`SELECT "ARTIGO CODIGO" articulo,"LARGURA" ancho FROM tb_fichas`);
 const audit=await c.query(`SELECT "DAT_PROD" fecha, SUM(n-1)::int filas_repetidas FROM (SELECT "DAT_PROD",to_jsonb(c) contenido,COUNT(*) n FROM tb_calidad c WHERE "EMP"='STC' AND ("DAT_PROD" LIKE '%/11/2026' OR "DAT_PROD" LIKE '%/10/2026' OR "DAT_PROD" LIKE '2026-11-%' OR "DAT_PROD" LIKE '2026-10-%') GROUP BY "DAT_PROD",to_jsonb(c) HAVING COUNT(*)>1) t GROUP BY "DAT_PROD"`);
 const mapa=await import('../backend/utils/defectosSectores.mjs');
 await c.query('COMMIT');fs.mkdirSync(out,{recursive:true});
 const data={extraido:new Date().toISOString(),fuente:'PostgreSQL local / tb_calidad EMP=STC / tb_defectos FILIAL=05',rows:result.rows,defectos:defectos.rows,fichas:fichas.rows,mapa:mapa.defectoSectorMap,duplicadosCalidad:audit.rows};fs.writeFileSync(path.join(out,'datos-cierre.json'),JSON.stringify(data));
 console.log(JSON.stringify({registros:result.rowCount,defectos:defectos.rowCount,extraccion:data.extraido,sectores:[...new Set(result.rows.map(r=>r.sector))],calidades:[...new Set(result.rows.map(r=>r.calidad))],columnasDefectos:Object.keys(defectos.rows[0]||{}),muestra:result.rows.slice(0,2)}));
}finally{c.release();await pool.end()}})().catch(e=>{console.error(e.message);process.exitCode=1});
