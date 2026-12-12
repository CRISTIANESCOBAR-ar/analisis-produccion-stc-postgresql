import test from 'node:test'
import assert from 'node:assert/strict'
import XLSX from 'xlsx'
import { parseRecipeFile,fichaRecords,hash } from './articulosSource.js'
import { planVersions } from './articulosHistory.js'
import { compareArticles } from '../../shared/articulosComparison.js'
const headers=['FILIAL','ARTIGO','DESC_NM_MERC','SEQ','PROCESSO','DESC_PROCESSO','COD_MAQUIINA','DESC_MAQUINA','INSUMO','DESC_ITEM','CONCENTRAC','UM','VOLUME','LOTE_PADRAO','QUANTIDADE','UM','DT INCLUSAO','USUARIO INCLUSAO','DT ALTERACAO','USUARIO ALTERACAO','ENC URD TEC','ENC URD ACAB','ESTICAMENTO']
const row=(item='H')=>['05','A','Articulo','04','90','ACABAMENTO','165001','INTEGRADA',item,'Producto',1.25,'G/L',7000,20000,8.75,'KG','2026-12-02','Nicole','2026-12-02','Nicole',8,15,2.5]
function file(rows,dimension=false){const b=XLSX.utils.book_new(),s=XLSX.utils.aoa_to_sheet([headers,...rows]);if(dimension)s['!ref']='A1';XLSX.utils.book_append_sheet(b,s,'rptReceitasPadroes');return XLSX.write(b,{type:'buffer',bookType:'xlsx'})}
test('reads both UM columns and preserves numeric blanks instead of zero',()=>{
  const r=row();r[10]=null;r[14]=null
  const g=parseRecipeFile(file([r]),'recetas.xlsx')[0]
  assert.equal(g.technical.lines[0].quantity,null);assert.equal(g.technical.lines[0].quantityUnit,'KG');assert.equal(g.technical.lines[0].concentrationUnit,'G/L')
})
test('recipe reorder does not create versions; metadata changes are separate',()=>{
  const a=parseRecipeFile(file([row('H'),row('S')]),'r.xlsx')
  const b=parseRecipeFile(file([row('S'),row('H')]),'r.xlsx')
  assert.equal(hash(a[0].technical),hash(b[0].technical));assert.equal(hash(a[0].metadata),hash(b[0].metadata))
  const current=[{scope:'05',articulo:'A',version_id:1,present:true,technical_hash:hash(a[0].technical),metadata_hash:hash(a[0].metadata)}]
  assert.equal(planVersions(b,current).report.unchanged,1)
  b[0].metadata[0].modifiedBy='Otra persona'
  assert.equal(planVersions(b,current).report.administrative,1)
  b[0].technical.lines[0].volume=8000
  assert.equal(planVersions(b,current).report.technical,1)
})
test('validates duplicates, empty files and inconsistent quantities before import',()=>{
  assert.throws(()=>parseRecipeFile(file([row(),row()]),'r.xlsx'),/duplicado/)
  assert.throws(()=>parseRecipeFile(file([]),'r.xlsx'),/sin recetas/)
  const r=row();r[14]=10;assert.throws(()=>parseRecipeFile(file([r]),'r.xlsx'),/inconsistentes/)
})
test('a partial file never marks absent articles; a complete file is scoped',()=>{
  const records=parseRecipeFile(file([row()]),'r.xlsx'),current=[{scope:'05',articulo:'B',version_id:1,present:true}]
  assert.equal(planVersions(records,current).report.absent,0)
  assert.equal(planVersions(records,current,'complete','05').report.absent,1)
  assert.throws(()=>planVersions(records,current,'complete','06'),/único ámbito/)
})
test('ficha numeric formatting is canonical and duplicate codes are rejected',()=>{
  const a=fichaRecords([{'ARTIGO CODIGO':'A','PESO/m CRU':'0,550','TRAMA':'7/1'}])[0]
  const b=fichaRecords([{'TRAMA':'7/1','PESO/m CRU':.55,'ARTIGO CODIGO':'A'}])[0]
  assert.equal(hash(a.technical),hash(b.technical));assert.equal(a.original['PESO/m CRU'],'0,550')
  assert.throws(()=>fichaRecords([{'ARTIGO CODIGO':'A'},{'ARTIGO CODIGO':'A'}]),/duplicada/)
})
const line={process:'90',processName:'ACABAMENTO',machine:'165001',item:'H',quantity:100,quantityUnit:'KG',sequence:'04',batchMeters:20000}
test('weight ratio uses selected ficha versions and separately normalizes both meter bases',()=>{
  const c=compareArticles({'PESO/m CRU':.478},{'PESO/m CRU':.550},[line],[{...line,quantity:100*.550/.478/2}],{mode:'kg',baseMeters:20000,devMeters:10000})
  assert.ok(Math.abs(c.factor-1.150627615)<1e-8);assert.ok(Math.abs(c.rows[0].deltaPct)<1e-10)
  assert.throws(()=>compareArticles({}, {},[line],[line],{mode:'kg',baseMeters:1,devMeters:1}),/peso crudo/)
  assert.throws(()=>compareArticles({}, {},[line],[line],{mode:'meter',baseMeters:'',devMeters:1}),/base de metros/)
})
test('startup charges use pattern lot only and never get automatically scaled',()=>{
  const l={...line,processName:'RESINA FOUL INI'}
  const c=compareArticles({'PESO/m CRU':1},{'PESO/m CRU':2},[l],[l],{mode:'kg',baseMeters:10000,devMeters:5000})
  assert.equal(c.rows[0].expectedQuantity,null);assert.equal(c.rows[0].basePerMeter,100/20000);assert.equal(c.rows[0].status,'Revisar baño inicial')
})
test('missing consumption, different units, different products and zero targets remain visible',()=>{
  const settings={mode:'meter',baseMeters:100,devMeters:100}
  const calc=(x,y)=>compareArticles({}, {},[x],[y],settings).rows
  assert.equal(calc(line,{...line,quantity:null})[0].status,'Cantidad sin informar')
  assert.equal(calc(line,{...line,quantityUnit:'L'})[0].status,'Unidades diferentes')
  assert.equal(calc({...line,quantity:0},{...line,quantity:0})[0].status,'Dentro de tolerancia')
  assert.equal(calc({...line,quantity:0},line)[0].status,'Revisar')
  assert.equal(calc(line,{...line,item:'OTRO'}).length,2)
})
