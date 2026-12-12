const fs=require('fs'),path=require('path');
require('../backend/node_modules/dotenv').config({path:path.join(__dirname,'../backend/.env'),quiet:true});
const {Pool}=require('../backend/node_modules/pg');
const pool=new Pool({host:process.env.PG_HOST||'127.0.0.1',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD,connectionTimeoutMillis:10000});
(async()=>{const c=await pool.connect();try{
await c.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
const rows=await c.query(`SELECT "EMP" empresa,"DAT_PROD" fecha,"QUALIDADE" calidad,"METRAGEM" metros,"REVISOR FINAL" revisor,"PARTIDA" partida,"ARTIGO" articulo,"ETIQUETA" etiqueta,"PEÇA" pieza,"HORA" hora,"DATA_REVISAO" fecha_revision,"HORARIO_REVISAO" horario_revision,"HORA PECA FINAL" hora_pieza_final FROM tb_calidad WHERE "EMP"='STC'`);
await c.query('COMMIT');
const out=path.join(__dirname,'../outputs/rollos-cortos-noviembre-2026');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'fuente.json'),JSON.stringify({extraido:new Date().toISOString(),fuente:'tb_calidad EMP=STC; extracción de todo el histórico para contrastar registros posteriores a noviembre',rows:rows.rows}));
console.log(JSON.stringify({filas:rows.rowCount,muestras:rows.rows.slice(-3)}));
}finally{c.release();await pool.end()}})().catch(e=>{console.error(e.message);process.exitCode=1});
