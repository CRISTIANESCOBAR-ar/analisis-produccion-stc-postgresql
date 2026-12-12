import pg from '../../backend/node_modules/pg/lib/index.js'
import dotenv from '../../backend/node_modules/dotenv/lib/main.js'
dotenv.config({path:'backend/.env',quiet:true})
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD||'stc_password_2026',connectionTimeoutMillis:4000})
try {
 const columns=await pool.query(`SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND (table_name IN ('tb_calidad','tb_defectos') OR (table_name ILIKE '%defe%' OR table_name ILIKE '%mues%' OR table_name ILIKE '%amost%')) ORDER BY table_name,ordinal_position`)
 console.log(JSON.stringify(columns.rows))
}catch(e){console.log(e.message);process.exitCode=1}finally{await pool.end()}
