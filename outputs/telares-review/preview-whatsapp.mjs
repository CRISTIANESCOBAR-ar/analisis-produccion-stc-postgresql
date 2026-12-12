import fs from 'node:fs'
import express from '../../backend/node_modules/express/index.js'
import path from 'node:path'
import { formatTelaresRevisionWhatsApp } from '../../frontend/src/utils/telaresRevisionWhatsApp.js'
const report=JSON.parse(fs.readFileSync('outputs/telares-review/real-data-report-2026-12-09.json','utf8'))
console.log(formatTelaresRevisionWhatsApp(report))
if(process.argv.includes('--serve')){
 const app=express()
 app.get('/api/produccion/telares-revision',(_req,res)=>res.json(report))
 app.use(express.static(path.resolve('outputs/telares-review/build-whatsapp')))
 app.get('*',(_req,res)=>res.sendFile(path.resolve('outputs/telares-review/build-whatsapp/index.html')))
 const server=app.listen(5189,'127.0.0.1',()=>console.log('Preview http://127.0.0.1:5189/telares-a-revisar'))
 process.on('SIGINT',()=>server.close(()=>process.exit()))
}
