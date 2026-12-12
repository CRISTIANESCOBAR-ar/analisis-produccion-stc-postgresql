import pg from 'pg';
import dotenv from 'dotenv';
import fs from 'node:fs';
dotenv.config({path:'backend/.env',quiet:true});
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD,connectionTimeoutMillis:8000});
const dir='outputs/mesa-test-20261121';
try {
 const c=await pool.connect();
 try {
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const out={extractedAt:new Date().toISOString()};
  for(const [key,sql] of Object.entries({testes:'SELECT * FROM tb_testes',fichas:'SELECT * FROM tb_fichas'})) {
   out[key]=(await c.query(sql)).rows;
   console.log(key,out[key].length,JSON.stringify(out[key].slice(0,2)));
  }
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(`${dir}/datos.json`,JSON.stringify(out,null,2));
  await c.query('ROLLBACK');
 } finally {c.release();}
} finally {await pool.end();}
