import {domToBlob} from 'modern-screenshot'

export function downloadBlob(blob,filename){
  const url=URL.createObjectURL(blob),link=document.createElement('a')
  link.href=url;link.download=filename;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

// A desktop-width clone preserves all columns even when the page is viewed on a phone.
export async function captureTableImage(element,{width=805}={}){
  if(!element)throw new Error('La tabla todavía no está disponible.')
  await document.fonts.ready
  const clone=element.cloneNode(true)
  clone.setAttribute('aria-hidden','true')
  Object.assign(clone.style,{position:'fixed',left:'-100000px',top:'0',width:width+'px',minWidth:width+'px',maxWidth:'none',height:'auto',maxHeight:'none',overflow:'visible',backgroundColor:'#ffffff',pointerEvents:'none'})
  clone.querySelectorAll('[data-export-ignore]').forEach(node=>node.remove())
  document.body.append(clone)
  try {
    const blob=await domToBlob(clone,{scale:2,backgroundColor:'#ffffff',type:'image/png',timeout:30000,style:{position:'relative',left:'0',top:'0',margin:'0'}})
    if(!blob)throw new Error('No se pudo generar la imagen.')
    return blob
  }finally{clone.remove()}
}

export async function copyImageBlob(image,{filename}={}){
  // Start writing in the click gesture; ClipboardItem accepts a promise for the PNG.
  let write
  try{
    if(navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
      write=navigator.clipboard.write([new ClipboardItem({'image/png':image})])
      write.catch(()=>{})
    }
  }catch{ /* A browser may reject clipboard access synchronously. */ }
  const blob=await image
  let timeout
  try{
    if(!write)throw new Error('Portapapeles no disponible')
    await Promise.race([
      write,
      new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('El portapapeles no respondió')),5000)}),
    ])
    return 'Tabla y referencias copiadas como imagen para WhatsApp.'
  }catch{
    downloadBlob(blob,filename||'trazabilidad-oe.png')
    return 'No se pudo copiar al portapapeles. Se descargó la imagen PNG para compartirla.'
  }finally{clearTimeout(timeout)}
}

export function copyTableImage(element,{filename,width}={}){
  return copyImageBlob(captureTableImage(element,{width}),{filename})
}
