import pg from './backend/node_modules/pg/lib/index.js';
import dotenv from './backend/node_modules/dotenv/lib/main.js';
import {sqlParseDate} from './backend/services/metricasAnalisisService.mjs';
dotenv.config({path:'backend/.env',quiet:true});
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD,connectionTimeoutMillis:10000});
try {
 await pool.query('BEGIN READ ONLY');
 const sql=`WITH base AS (
 SELECT 'Producción' fuente, ${sqlParseDate('p."DT_BASE_PRODUCAO"')} fecha, trim(p."ARTIGO") articulo, trim(p."NM MERCADO") nombre, trim(p."TRAMA REDUZIDA 1") trama
 FROM tb_produccion p WHERE p."FILIAL"='05' AND p."SELETOR"='TECELAGEM'
 UNION ALL
 SELECT 'Calidad', ${sqlParseDate('c."DAT_PROD"')}, trim(c."ARTIGO"), trim(c."NM MERC"), trim(c."TRAMA")
 FROM tb_calidad c WHERE c."EMP"='STC' AND c."QUALIDADE" NOT ILIKE '%RETALHO%'
 ) SELECT fuente,articulo,nombre,trama,min(fecha)::text primera_fecha,max(fecha)::text ultima_fecha,count(*)::int registros
 FROM base WHERE fecha >= '2026-01-01'::date AND fecha < '2027-01-01'::date
 GROUP BY fuente,articulo,nombre,trama ORDER BY articulo,trama,fuente`;
 const {rows}=await pool.query(sql);
 const fs=await import('node:fs');fs.writeFileSync('outputs/articulos_tramas_2026_fuente.json',JSON.stringify(rows,null,2));
 console.log(JSON.stringify(rows));
 await pool.query('ROLLBACK');
} finally {await pool.end();}
