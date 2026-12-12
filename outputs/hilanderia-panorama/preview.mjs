import express from '../../backend/node_modules/express/index.js'
import pg from '../../backend/node_modules/pg/lib/index.js'
import dotenv from '../../backend/node_modules/dotenv/lib/main.js'
import {fileURLToPath} from 'node:url'
import router from '../../backend/routes/hilanderia-revision.mjs'
dotenv.config({path:fileURLToPath(new URL('../../backend/.env',import.meta.url))})
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD||'stc_password_2026',connectionTimeoutMillis:3000})
const app=express(),root=fileURLToPath(new URL('./build-colors',import.meta.url))
app.use('/api/produccion/hilanderia-revision',router(pool))
app.use(express.static(root));app.get('*',(req,res)=>res.sendFile(root+'/index.html'))
app.listen(3012,'127.0.0.1',()=>console.log('Preview http://127.0.0.1:3012/hilanderia-a-revisar'))
