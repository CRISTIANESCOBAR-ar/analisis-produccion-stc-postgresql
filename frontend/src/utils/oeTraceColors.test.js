import {expect,it} from 'vitest'
import {oeTraceColor,feedingTone} from './oeTraceColors.js'
const tone=(key,value,extra={})=>oeTraceColor({[key]:value,title:12.5,kind:'Liso',route:'Con pasador',shifts:['A'],...extra},key).tone
it('preserves original threshold boundaries for counts, yarn and mechanical indicators',()=>{
 for(const [key,good,warn,critical] of [['cc',15,16,31],['joins',15,16,26],['neps',500,501,701],['cvm',12,12.01,13.01]]){
   expect(tone(key,good)).toBe(['cc','joins'].includes(key)?'neutral':'good');expect(tone(key,warn)).toBe('warning');expect(tone(key,critical)).toBe('critical')
 }
 expect(tone('efficiency',85)).toBe('warning');expect(tone('efficiency',84.9)).toBe('critical');expect(tone('efficiency',90)).toBe('good')
 expect(tone('cardaKgH',99.9)).toBe('good');expect(tone('cardaKgH',100)).toBe('warning');expect(tone('cardaKgH',110)).toBe('critical')
 expect(tone('tenacity',14.49)).toBe('critical');expect(tone('tenacity',14.5)).toBe('warning');expect(tone('tenacity',16)).toBe('good');expect(tone('tenacity',15,{title:9})).toBe('good')
 expect(tone('elongation',5.9)).toBe('warning');expect(tone('elongation',6)).toBe('neutral')
})
it('uses normalized cuts/kg boundaries and never judges Flame CVm as plain yarn',()=>{
 expect(tone('cutsKg',.384)).toBe('good');expect(tone('cutsKg',.385)).toBe('warning');expect(tone('cutsKg',.495)).toBe('critical')
 expect(tone('cvm',18,{kind:'Flame'})).toBe('neutral');expect(tone('cvm',18,{kind:'Sin clasificar'})).toBe('neutral')
 for(const key of ['efficiency','cc','cvm','tenacity','preparationSamples'])expect(tone(key,null)).toBe('muted')
})
it('evaluates sample coverage against the original two-per-shift reference and keeps route meanings',()=>{
 expect(tone('preparationSamples',2)).toBe('good');expect(tone('preparationSamples',1)).toBe('warning');expect(tone('preparationSamples',0)).toBe('critical')
 expect(tone('preparationSamples',4,{shifts:['A','B','C']})).toBe('warning')
 expect(feedingTone('Con pasador')).toBe('blue');expect(feedingTone('Directo')).toBe('green');expect(feedingTone('Ruta contradictoria')).toBe('amber')
})
