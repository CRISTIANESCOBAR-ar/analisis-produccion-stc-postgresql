import { expect, it } from 'vitest'
import { hviReference } from './fibraHviReference.js'

const standards = { version: 'Prueba', rules: [
  { parametro: 'LEN', limite_min_absoluto: '25', limite_max_absoluto: '30', rango_tol_min: '25', rango_tol_max: '26', valor_ideal_min: '28' },
  { parametro: 'MIC', limite_min_absoluto: '', limite_max_absoluto: null, rango_tol_min: '3.5', rango_tol_max: '3.8' }
] }
it('uses the LEN alias and absolute bounds before tolerance; boundaries are inclusive', () => {
  expect(hviReference(24.9, 'UHML', standards).className).toBe('hvi-outside')
  expect(hviReference(25, 'UHML', standards).className).toBe('hvi-tolerance')
  expect(hviReference(26, 'UHML', standards).className).toBe('hvi-tolerance')
  expect(hviReference(30, 'UHML', standards).className).toBe('')
  expect(hviReference(30.1, 'UHML', standards).className).toBe('hvi-outside')
})
it('does not classify missing data, absent standards or blend-average targets as rejection', () => {
  expect(hviReference(null, 'UHML', standards).className).toBe('')
  expect(hviReference(27, 'UHML', standards).className).toBe('')
  expect(hviReference(4.5, 'MIC', standards).className).toBe('')
  expect(hviReference(0, 'SF', null).className).toBe('')
})
