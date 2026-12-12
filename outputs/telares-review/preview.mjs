import express from '../../backend/node_modules/express/index.js'
import pg from '../../backend/node_modules/pg/lib/index.js'
import dotenv from '../../backend/node_modules/dotenv/lib/main.js'
import path from 'node:path'
import revisionRouter from '../../backend/routes/telares-revision.mjs'
import partidasRouter from '../../backend/routes/partidas-telar.mjs'
dotenv.config({path:'backend/.env',quiet:true})
const pool=new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD||'stc_password_2026',connectionTimeoutMillis:4000})
const app=express()
app.use('/api/produccion/telares-revision',revisionRouter(pool))
app.use('/api/produccion/partidas-telar',partidasRouter(pool))
app.use(express.static(path.resolve('outputs/telares-review/build')))
app.get('*',(_req,res)=>res.sendFile(path.resolve('outputs/telares-review/build/index.html')))
const server=app.listen(5188,'127.0.0.1',()=>console.log('Preview http://127.0.0.1:5188/telares-a-revisar'))
process.on('SIGINT',()=>server.close(async()=>{await pool.end();process.exit()}))
