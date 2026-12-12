import {mount} from '@vue/test-utils'
import {expect,it} from 'vitest'
import ProcessObservations from './ProcessObservations.vue'

it('renders the shared observation segments as escaped text with the PDF weights and color classes',()=>{
 const w=mount(ProcessObservations,{props:{title:'Observaciones del día',day:'2026-12-10',columns:[[[{text:'Seguimiento OE',bold:true}],[{text:'Pico: '},{text:'2,91 cortes/kg',bold:true,tone:'critical',nowrap:true},{text:' · '},{text:'Cambio de título',bold:true,tone:'warning'}]],[[{text:'Manuares',bold:true}],[{text:'3,91 %',bold:true,tone:'good'},{text:' <script>alert(1)</script>',tone:'neutral'}]]]}})
 expect(w.get('header').text()).toContain('10/12/2026')
 expect(w.get('strong.tone-critical').text()).toBe('2,91 cortes/kg')
 expect(w.get('strong.tone-warning').text()).toBe('Cambio de título')
 expect(w.get('strong.tone-good').text()).toBe('3,91 %')
 expect(w.get('.keep-together').text()).toBe('2,91 cortes/kg')
 expect(w.find('script').exists()).toBe(false);expect(w.text()).toContain('<script>alert(1)</script>')
})
