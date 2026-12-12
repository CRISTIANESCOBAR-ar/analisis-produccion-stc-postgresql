import dotenv from '../backend/node_modules/dotenv/lib/main.js'
import pg from '../backend/node_modules/pg/lib/index.js'
import { loadSpotSnapshot } from '../backend/services/spotCheck.mjs'
import fs from 'node:fs/promises'
dotenv.config({path:new URL('../backend/.env',import.meta.url)})
const pool = new pg.Pool({host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD,connectionTimeoutMillis:5000})
try {
  for(const part of ['0565513','0565506']) {
    const snapshot=await loadSpotSnapshot(pool,part)
    console.log(JSON.stringify({part,pieces:snapshot.pieces.length,meters:snapshot.totals.meters,points:snapshot.totals.points,reviewers:snapshot.reviewers,firstDefects:snapshot.pieces[0].defects.map(d=>[d.code,d.points])}))
    await fs.writeFile(new URL(`./spot-check-web-${part}.json`,import.meta.url),JSON.stringify(snapshot,null,2))
  }
} finally { await pool.end() }
