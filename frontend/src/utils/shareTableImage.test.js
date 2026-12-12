import {afterEach,expect,it,vi} from 'vitest'
import {domToBlob} from 'modern-screenshot'
import {captureTableImage,copyTableImage} from './shareTableImage.js'
vi.mock('modern-screenshot',()=>({domToBlob:vi.fn()}))
const png=new Blob(['png'],{type:'image/png'})
Object.defineProperty(document,'fonts',{configurable:true,value:{ready:Promise.resolve()}})
afterEach(()=>{document.body.innerHTML='';vi.unstubAllGlobals();vi.restoreAllMocks();vi.clearAllMocks()})
const table=()=>{const element=document.createElement('section');element.innerHTML='<h2>10/12/2026</h2><button data-export-ignore>Copiar</button><table><tr><td>OE 3</td></tr></table>';document.body.append(element);return element}
it('captures all columns from a separate desktop-width clone without mutating the page',async()=>{
 const element=table();domToBlob.mockImplementation(async clone=>{expect(clone.style.width).toBe('805px');expect(clone.querySelector('button')).toBeNull();expect(clone.textContent).toContain('10/12/2026');return png})
 expect(await captureTableImage(element)).toBe(png)
 expect(document.body.children).toHaveLength(1);expect(element.querySelector('button')).not.toBeNull()
})
it('cleans up the export clone when rendering fails',async()=>{
 const element=table();domToBlob.mockRejectedValue(new Error('falló captura'))
 await expect(captureTableImage(element)).rejects.toThrow('falló captura');expect(document.body.children).toHaveLength(1)
})
it('copies a PNG to the clipboard and falls back to downloading when access is denied',async()=>{
 const element=table(),write=vi.fn().mockResolvedValue(undefined)
 vi.stubGlobal('navigator',{clipboard:{write}});vi.stubGlobal('ClipboardItem',class{constructor(data){this.data=data}});domToBlob.mockResolvedValue(png)
 expect(await copyTableImage(element)).toContain('copiadas como imagen');expect(write).toHaveBeenCalledTimes(1)
 write.mockRejectedValue(new Error('denegado'));vi.stubGlobal('URL',{createObjectURL:vi.fn(()=> 'blob:test'),revokeObjectURL:vi.fn()})
 const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{})
 expect(await copyTableImage(element,{filename:'oe.png'})).toContain('Se descargó');expect(click).toHaveBeenCalledOnce()
})
