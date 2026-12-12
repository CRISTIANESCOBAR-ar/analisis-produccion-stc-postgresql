import { describe,it,expect } from 'vitest'
import { mount } from '@vue/test-utils'
import BlendomatParteTable from '../components/produccion/BlendomatParteTable.vue'
import { blendomatCellState,blendomatEntry,blendomatNumber } from './blendomatTable.js'
const row=(value,coverage=1)=>({blendomat:{entryDate:'27/10/2026',entryHour:'14:48',lot:'142',mixture:'256',sequence:'7',side:'A'},metrics:[{label:'STR',value}],coverage:{STR:coverage}})
const standards={rules:[{parametro:'STR',valor_ideal_min:'26.5',rango_tol_min:'25',rango_tol_max:'26',limite_min_absoluto:'24'}]}
describe('Blendomat table',()=>{
 it('uses only configured references, with absolute limits before tolerance',()=>{
  expect(blendomatCellState(row(23),'STR',standards)).toBe('outside')
  expect(blendomatCellState(row(25.5),'STR',standards)).toBe('warning')
  expect(blendomatCellState(row(26.2),'STR',standards)).toBe('outside')
  expect(blendomatCellState(row(27.93),'STR',standards)).toBe('unrated')
  expect(blendomatCellState(row(23,.5),'STR',standards)).toBe('unrated')
  expect(blendomatCellState(row(23),'SCI',standards)).toBe('unrated')
 })
 it('formats date and decimal comma without zero padding lot numbers',()=>{
  expect(blendomatEntry(row(27.93))).toBe('27/10/26 14:48')
  expect(blendomatNumber(row(27.93),'STR')).toBe('27,93')
 })
 it('renders all 11 columns with cell colors and no prose about alerts',()=>{
  const wrapper=mount(BlendomatParteTable,{props:{rows:[row(25.5)],standards}})
  expect(wrapper.findAll('th')).toHaveLength(11)
  expect(wrapper.get('.hvi-warning').text()).toBe('25,50')
  expect(wrapper.text()).not.toMatch(/alerta|fuera de/i)
  expect(wrapper.text()).toContain('142')
 })
})
