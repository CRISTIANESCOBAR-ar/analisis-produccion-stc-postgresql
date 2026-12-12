import pg from '../../backend/node_modules/pg/lib/index.js'
import dotenv from '../../backend/node_modules/dotenv/lib/main.js'
dotenv.config({path:'backend/.env',quiet:true})
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD||'stc_password_2026',connectionTimeoutMillis:4000})
try {
 const result=await pool.query(`SELECT "PEÇA", "ETIQUETA", "REVISOR FINAL", "DAT_PROD", "REVISOR EMENDA", "METRAGEM", "COD_DE" FROM tb_calidad WHERE btrim("EMP")=$1 AND btrim("PEÇA")=$2 AND btrim("ETIQUETA")=$3`,['STC','0568018020','70308579'])
 console.log(JSON.stringify(result.rows))
}catch(e){console.log(e.message);process.exitCode=1}finally{await pool.end()}
