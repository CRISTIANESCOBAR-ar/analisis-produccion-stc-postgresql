let pending
const base=import.meta.env?.BASE_URL||'/'
function base64(bytes){
  let result=''
  for(let i=0;i<bytes.length;i+=16384)result+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(result)
}
async function read(path){
  const response=await fetch(base+path,{cache:'force-cache'})
  if(!response.ok)throw new Error('No se pudieron cargar la tipografía o el logo del PDF. Actualizá la aplicación e intentá nuevamente.')
  return base64(new Uint8Array(await response.arrayBuffer()))
}
export function loadHilanderiaPdfAssets(){
  pending??=Promise.all([read('fonts/ubuntu/Ubuntu-Regular.ttf'),read('fonts/ubuntu/Ubuntu-Bold.ttf'),read('LogoSantana.jpg')])
    .then(([regular,bold,logo])=>({regular,bold,logo:'data:image/jpeg;base64,'+logo}))
    .catch(error=>{pending=undefined;throw error})
  return pending
}
