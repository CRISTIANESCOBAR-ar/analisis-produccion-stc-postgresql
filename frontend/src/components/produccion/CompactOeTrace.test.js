import {mount} from '@vue/test-utils'
import {expect,it,vi} from 'vitest'
import CompactOeTrace from './CompactOeTrace.vue'
import {copyTableImage} from '../../utils/shareTableImage.js'
vi.mock('../../utils/shareTableImage.js',()=>({copyTableImage:vi.fn(async()=> 'Tabla copiada para WhatsApp.')}))
const row={key:'oe3',label:'OE 3 · A',lot:'143',title:12.5,kind:'Liso',route:'Con pasador',shifts:['A','B'],rpm:90000,alpha:5.3,efficiency:98,cutsKg:.18,cc:12,joins:30,cardaKgH:100,cvm:12.23,neps:101,preparationSamples:6,tenacity:13.46,elongation:6.96,usterStatus:'Disponible',tensorStatus:'Disponible',turnRows:[{shift:'A',kg:1000,rpm:90000,alpha:5.3,efficiency:99,cutsKg:.1,cc:4,joins:10,cardaKgH:100,preparationSamples:3},{shift:'B',kg:1200,rpm:90000,alpha:5.3,efficiency:97,cutsKg:.2,cc:8,joins:20,cardaKgH:100,preparationSamples:3}]}
it('shows dedicated identification columns and compact metrics without alerts',()=>{
 const w=mount(CompactOeTrace,{props:{rows:[row],day:'2026-12-10'}})
 expect(w.findAll('.group-row td')).toHaveLength(16)
 expect(w.findAll('thead tr')[1].findAll('th').slice(0,5).map(e=>e.text())).toEqual(['OE','Lote','NeTipo','Alimentación','Turnos'])
 expect(w.findAll('.group-row .identifier').map(e=>e.text())).toEqual(['143','12,5Liso','Manuar','AB'])
 expect(w.text()).toContain('OPEN END');expect(w.text()).toContain('Cardas + Uster');expect(w.text()).toContain('Tensorápido')
 expect(w.findAll('thead th').some(e=>e.text().includes('Alertas'))).toBe(false)
 expect(w.findAll('.turn-row')).toHaveLength(0)
})
it('expands per-turn operational values, identifies daily lab references and opens evidence',async()=>{
 const w=mount(CompactOeTrace,{props:{rows:[row],day:'2026-12-10'}})
 await w.get('.expand-group').trigger('click')
 expect(w.findAll('.turn-row')).toHaveLength(2)
 expect(w.findAll('.turn-row')[0].text()).toContain('0,10');expect(w.findAll('.turn-row')[1].text()).toContain('0,20')
 expect(w.get('.turn-note').text()).toContain('se repiten como referencia')
 await w.get('.evidence').trigger('click');expect(w.emitted('evidence')[0][0]).toEqual(row)
 await w.setProps({rows:[{...row,key:'new'}]});expect(w.findAll('.turn-row')).toHaveLength(0)
})
it('keeps missing values empty rather than reporting zeros and exposes status in the tooltip',()=>{
 const w=mount(CompactOeTrace,{props:{rows:[{...row,tenacity:null,tensorStatus:'Pendiente'}]}})
 const cell=w.findAll('.group-row td').find(e=>e.attributes('data-label')==='Tenacidad cN/tex')
 expect(cell.text()).toBe('—');expect(cell.attributes('title')).toContain('Pendiente')
})
it('colors group and turn values and preserves informative route colors',async()=>{
 const w=mount(CompactOeTrace,{props:{rows:[{...row,cc:31,tenacity:14,turnRows:row.turnRows.map((r,i)=>({...r,efficiency:i?84:99,cc:i?16:5}))}]}})
 const cell=label=>w.findAll('.group-row td').find(e=>e.attributes('data-label')===label)
 expect(cell('CC').classes()).toContain('tone-critical')
 expect(cell('Eficiencia %').classes()).toContain('tone-critical')
 expect(cell('Eficiencia %').attributes('title')).toContain('menor eficiencia')
 expect(w.get('.feeding-badge').classes()).toContain('feeding-blue')
 await w.get('.expand-group').trigger('click')
 const turns=w.findAll('.turn-row')
 expect(turns[0].findAll('td').find(e=>e.attributes('data-label')==='Eficiencia %').classes()).toContain('tone-good')
 expect(turns[1].findAll('td').find(e=>e.attributes('data-label')==='CC').classes()).toContain('tone-warning')
 expect(turns[0].findAll('td').find(e=>e.attributes('data-label')==='Tenacidad cN/tex').classes()).toContain('tone-critical')
})
it('copies the current table with a dated filename and disables sharing when data is pending',async()=>{
 const w=mount(CompactOeTrace,{props:{rows:[row],day:'2026-12-10'}})
 const button=w.findAll('button').find(b=>b.text()==='Copiar tabla como imagen')
 await button.trigger('click');await Promise.resolve()
 expect(copyTableImage).toHaveBeenCalledWith(expect.any(HTMLElement),{filename:'trazabilidad-oe-2026-12-10.png',width:805})
 expect(w.text()).toContain('Tabla copiada para WhatsApp.')
 await w.setProps({disabled:true});expect(button.attributes('disabled')).toBeDefined()
})
it('shows rounded PAR delivery ranges in groups and turns without collapsing changes into an average',async()=>{
 const data={...row,cardaKgH:90.2,cardaDelivery:{min:80.1,max:100.4},turnRows:[{...row.turnRows[0],cardaDelivery:{min:89.6,max:89.6}}]}
 const w=mount(CompactOeTrace,{props:{rows:[data]}})
 expect(w.find('[data-label="Entrega cardas kg/h"]').text()).toBe('80–100')
 await w.get('.expand-group').trigger('click')
 expect(w.find('.turn-row [data-label="Entrega cardas kg/h"]').text()).toBe('90')
})
it('displays Flame Uster while keeping plain-yarn CVm thresholds off the Flame row',()=>{
 const w=mount(CompactOeTrace,{props:{rows:[{...row,key:'oe7-flame',label:'OE 7 · U',title:9.5,kind:'Flame',cvm:15.41},{...row,key:'oe7-liso',label:'OE 7 · U',title:10,kind:'Liso',cvm:null}]}})
 const groups=w.findAll('.group-row')
 expect(groups[0].text()).toContain('9,5Flame')
 const cvm=groups[0].find('[data-label="CVm hilo %"]')
 expect(cvm.text()).toBe('15,41');expect(cvm.classes()).toContain('tone-neutral')
 expect(groups[1].text()).toContain('10Liso')
 expect(groups[1].find('[data-label="CVm hilo %"]').text()).toBe('—')
})
