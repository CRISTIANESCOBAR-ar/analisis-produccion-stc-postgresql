import fs from 'node:fs/promises';
import { Workbook, FileBlob, SpreadsheetFile } from '@oai/artifact-tool';
const wb=await SpreadsheetFile.importXlsx(await FileBlob.load('D:/STC/Modelo_Spot_Check.xlsx'));
const preview=await wb.render({sheetName:'Spot Check',range:'A1:O30',scale:1.4,format:'png'});
await fs.writeFile('C:/stc-produccion-v2/outputs/spot-check-facundo/modelo-referencia.png',new Uint8Array(await preview.arrayBuffer()));
console.log('Model rendered.');
