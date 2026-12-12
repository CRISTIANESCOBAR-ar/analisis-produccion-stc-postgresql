// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { describe,it,expect,vi } from 'vitest'
import DeliveryImportResult from './DeliveryImportResult.vue'
import ImportControl from './ImportControl.vue'
vi.mock('sweetalert2',()=>({default:{mixin:()=>({fire:vi.fn()}),fire:vi.fn(async()=>({isConfirmed:true})),getPopup:()=>null,getHtmlContainer:()=>null}}))

describe('Romaneos/Entregas in the existing importer',()=>{
  it('shows all outcomes, delivery meters, last import and document warnings',()=>{
    const wrapper=mount(DeliveryImportResult,{props:{lastImport:'2026-11-20T12:00:00Z',report:{new:2,updated:1,unchanged:8,rejected:0,rows:11,pieces:10,meters:1234.5,reconciled:true,warnings:[{romaneo:'000123',documentTotal:'1200',pieceMeters:1234.5}]}}})
    expect(wrapper.get('[data-testid="delivery-counts"]').text()).toContain('Nuevos: 2 · Actualizados: 1 · Sin cambios: 8 · Rechazados: 0')
    expect(wrapper.text()).toContain('1.234,5 metros de pieza')
    expect(wrapper.text()).toContain('000123')
    expect(wrapper.text()).toContain('20/11/2026')
    expect(wrapper.get('button').text()).toContain('Descargar control')
  })
  it('exposes rejected lines and explains the atomic rollback',()=>{
    const wrapper=mount(DeliveryImportResult,{props:{report:{rejected:1,notApplied:10,errors:[{line:3,message:'METROS inválido'}]}}})
    expect(wrapper.text()).toContain('Líneas sin aplicar: 10')
    expect(wrapper.text()).toContain('Fila 3: METROS inválido')
    expect(wrapper.text()).toContain('Sin carga aplicada')
  })
  it('loads a delivery through the existing Forzar action and refreshes its result',async()=>{
    let loaded=false
    const calls=[]
    const report={new:2,updated:0,unchanged:0,rejected:0,reconciled:true,rows:2,pieces:2,meters:220}
    vi.stubGlobal('fetch',vi.fn(async(url,options={})=>{
      calls.push({url,options})
      let body
      if(url.includes('/import/force-table')){loaded=true;body={success:true,rows:2,delivery:report}}
      else if(url.includes('/import-status')) body=[{table:'tb_entregas_tejido',csv_file:'Romaneio_Tecido.xlsx',xlsx_sheet:'lista de tecidos',status:loaded?'UP_TO_DATE':'NOT_IMPORTED',rows_imported:loaded?2:0,last_import_date:loaded?'2026-11-20T12:00:00Z':null,delivery:loaded?report:null}]
      else if(url.includes('column-warnings'))body={warnings:[]}
      else body={connected:true,sizeMB:100}
      return {ok:true,json:async()=>body}
    }))
    const wrapper=mount(ImportControl)
    try {
      await flushPromises()
      const row=wrapper.findAll('tr').find(r=>r.text().includes('Romaneos/Entregas'))
      expect(row).toBeTruthy()
      await row.get('button').trigger('click');await flushPromises()
      const request=calls.find(c=>c.url.includes('/import/force-table'))
      expect(JSON.parse(request.options.body)).toMatchObject({table:'tb_entregas_tejido'})
      expect(wrapper.get('[data-testid="delivery-counts"]').text()).toContain('Nuevos: 2')
      expect(wrapper.text()).toContain('220 metros de pieza')
    } finally {wrapper.unmount();vi.unstubAllGlobals()}
  })
  it('shows a server rejection in the existing screen while retaining the last applied date',async()=>{
    let rejected=false
    const report={new:0,updated:0,unchanged:0,rejected:1,notApplied:2,errors:[{line:3,message:'PECA inválida'}]}
    const log=vi.spyOn(console,'error').mockImplementation(()=>{})
    vi.stubGlobal('fetch',vi.fn(async(url)=>{
      if(url.includes('/import/force-table')){rejected=true;return {ok:false,status:500,json:async()=>({error:'Carga rechazada',delivery:report})}}
      const body=url.includes('/import-status')?[{table:'tb_entregas_tejido',csv_file:'Romaneio_Tecido.csv',status:rejected?'ERROR':'OUTDATED',rows_imported:5,last_import_date:'2026-11-19T12:00:00Z',delivery:rejected?report:null}]:url.includes('column-warnings')?{warnings:[]}:{connected:true,sizeMB:100}
      return {ok:true,json:async()=>body}
    }))
    const wrapper=mount(ImportControl)
    try {
      await flushPromises()
      await wrapper.findAll('tr').find(r=>r.text().includes('Romaneos/Entregas')).get('button').trigger('click');await flushPromises()
      expect(wrapper.get('[data-testid="delivery-counts"]').text()).toContain('Rechazados: 1')
      expect(wrapper.text()).toContain('Fila 3: PECA inválida')
      expect(wrapper.text()).toContain('19/11/2026')
    } finally {wrapper.unmount();vi.unstubAllGlobals();log.mockRestore()}
  })
})
