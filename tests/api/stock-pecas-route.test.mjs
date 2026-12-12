import test from 'node:test'
import assert from 'node:assert/strict'
import routerFactory from '../../backend/routes/stock-pecas.mjs'
import { pieceKey } from '../../shared/stockPecas.js'
const row={EMP:'STC',ARTIGO:'ART',PARTIDA:'50564801',SEQ:'001'}
function setup(stock=[row]){
  const calls=[]
  const pool={async query(sql,args){calls.push({sql,args});if(sql.startsWith('SELECT "EMP"'))return {rows:stock};return {rows:[]}},async connect(){return {...this,release(){calls.push({sql:'RELEASE'})}}}}
  const router=routerFactory(pool)
  const handler=router.stack.find(l=>l.route?.path==='/decisions').route.stack[0].handle
  const res={statusCode:200,status(code){this.statusCode=code;return this},json(body){this.body=body;return this}}
  return {calls,handler,res}
}
test('bulk decisions merge only category/color and never update imported stock',async()=>{
  const {calls,handler,res}=setup()
  await handler({body:{keys:[pieceKey(row),pieceKey(row)],patch:{category:'MAYO'}}},res)
  assert.equal(res.statusCode,200);assert.equal(res.body.count,1)
  const insert=calls.find(c=>c.sql.startsWith('INSERT'))
  assert.deepEqual(insert.args[0],[pieceKey(row)]);assert.deepEqual(JSON.parse(insert.args[1]),{category:'MAYO'})
  assert.ok(insert.sql.includes('|| EXCLUDED.data'))
  assert.ok(!calls.some(c=>/UPDATE tb_estoque_pecas SET|TRUNCATE/.test(c.sql)))
  assert.ok(calls.some(c=>c.sql==='COMMIT'))
})
test('missing stock selection rejects and rolls back without writing',async()=>{
  const {calls,handler,res}=setup([])
  await handler({body:{keys:[pieceKey(row)],patch:{color:'CONFORME'}}},res)
  assert.equal(res.statusCode,409);assert.ok(calls.some(c=>c.sql==='ROLLBACK'));assert.ok(!calls.some(c=>c.sql.startsWith('INSERT')))
})
test('cannot remove a source block through the decision endpoint',async()=>{
  const {calls,handler,res}=setup()
  await handler({body:{keys:[pieceKey(row)],patch:{BLOQ:''}}},res)
  assert.equal(res.statusCode,400);assert.equal(calls.length,0)
})
test('can restore automatic category without erasing saved color',async()=>{
  const {calls,handler,res}=setup()
  await handler({body:{keys:[pieceKey(row)],patch:{category:null}}},res)
  assert.equal(res.statusCode,200)
  assert.deepEqual(JSON.parse(calls.find(c=>c.sql.startsWith('INSERT')).args[1]),{category:null})
})
