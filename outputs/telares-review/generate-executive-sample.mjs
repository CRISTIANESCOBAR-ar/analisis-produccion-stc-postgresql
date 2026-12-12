import fs from 'node:fs'
import { createTelaresExecutivePdf } from '../../frontend/src/utils/telaresRevisionExecutivePdf.js'
const report=JSON.parse(fs.readFileSync('outputs/telares-review/real-data-report.json','utf8'))
const result=await createTelaresExecutivePdf(report)
const output='output/pdf/'+result.filename
fs.mkdirSync('output/pdf',{recursive:true})
fs.writeFileSync(output,Buffer.from(result.doc.output('arraybuffer')))
console.log(JSON.stringify({output,pages:result.doc.getNumberOfPages(),selected:result.ids}))
