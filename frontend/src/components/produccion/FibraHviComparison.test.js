import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import FibraHviComparison from './FibraHviComparison.vue'
it('shows strict policy and its diagnostic without inventing projected points',()=>{
 const wrapper=mount(FibraHviComparison,{props:{metric:'STR',unit:'g/tex',comparison:{historical:[{label:'251',kind:'history',hvi:{STR:{value:27,coverage:1}}}],current:{label:'252',kind:'current',hvi:{STR:{value:28,coverage:1}}},projection:{points:[],policy:{name:'Golden Batch Estricto (norma respetada)',blendSize:55},diagnostics:{message:'No se encontró un bloque válido.',details:['El promedio de RD (71.489365) no cumple.']}}}},global:{directives:{tippy:{}}}})
 expect(wrapper.text()).toContain('Golden Batch Estricto (norma respetada) · 55 fardos · lotes sin agrupar')
 expect(wrapper.text()).toContain('71,49')
 expect(wrapper.findAll('circle')).toHaveLength(2)
 wrapper.unmount()
})
it('plots residual stock as an explicitly distinct profile, not an approved future recipe',()=>{
 const wrapper=mount(FibraHviComparison,{props:{metric:'STR',comparison:{current:{label:'252',kind:'current',hvi:{STR:{value:28,coverage:1}}},remaining:{label:'Remanente',kind:'remaining',kg:404841,hvi:{STR:{value:28.5,coverage:1}}},projection:{points:[]}}},global:{directives:{tippy:{}}}})
 expect(wrapper.findAll('circle')).toHaveLength(2)
 expect(wrapper.text()).toContain('404.841 kg')
 expect(wrapper.text()).toContain('no representa una receta aprobada')
 expect(wrapper.findAll('circle')[1].attributes('fill')).toBe('#fff')
 wrapper.unmount()
})
