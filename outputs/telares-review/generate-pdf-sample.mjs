import fs from 'node:fs'
import { createTelaresRevisionPdf } from '../../frontend/src/utils/telaresRevisionPdf.js'
const source=JSON.parse(fs.readFileSync('outputs/telares-review/real-data-report.json','utf8'))
for(const filter of ['high','all']) {
  const {doc,filename,rowCount}=await createTelaresRevisionPdf(source,{filter})
  fs.mkdirSync('output/pdf',{recursive:true})
  fs.writeFileSync('output/pdf/'+filename,Buffer.from(doc.output('arraybuffer')))
  console.log(JSON.stringify({filename,pages:doc.getNumberOfPages(),rowCount}))
}
