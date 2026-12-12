import pg from 'pg';
import dotenv from 'dotenv';
import fs from 'node:fs';
dotenv.config({path:'backend/.env',quiet:true});
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD,connectionTimeoutMillis:5000});
try {
 const c=await pool.connect(); await c.query('BEGIN READ ONLY');
 const out={};
 for(const [key,sql] of Object.entries({produccion:`SELECT * FROM tb_produccion WHERE btrim("ARTIGO") LIKE 'PI311004G5%' OR btrim("ARTIGO") LIKE 'AI311102G5%'`,calidad:`SELECT * FROM tb_calidad WHERE btrim("ARTIGO") LIKE 'PI311004G5%' OR btrim("ARTIGO") LIKE 'AI311102G5%'`,fichas:`SELECT * FROM tb_fichas WHERE btrim("ARTIGO CODIGO") LIKE 'PI311004G5%' OR btrim("ARTIGO CODIGO") LIKE 'AI311102G5%'`})) {out[key]=(await c.query(sql)).rows; console.log(key,out[key].length,JSON.stringify(out[key].slice(0,key==='fichas'?10:2)));}
 await c.query('ROLLBACK');c.release(); fs.mkdirSync('outputs/tebas-warden',{recursive:true});fs.writeFileSync('outputs/tebas-warden/historicos.json',JSON.stringify(out,null,2));
} finally {await pool.end();}
