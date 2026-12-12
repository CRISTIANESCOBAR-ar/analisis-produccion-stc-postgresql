import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import request from 'supertest'
import router from './spot-check.mjs'
import { emptySpotDraft } from '../../shared/spotCheck.js'
const id = 'aad21d60-ef7d-4ff6-8b3e-4f0d85375931'
const snapshot = {pieces:[{seq:'001',points:4,defects:[]}]}
function setup(conflict = false) {
  const calls=[]
  const query=async(sql,values)=>{
    calls.push({sql,values})
    if(sql.startsWith('SELECT snapshot')) return {rows:[{snapshot}]}
    if(sql.startsWith('UPDATE tb_spot_check_auditorias')) return {rows:conflict?[]:[{version:2,updated_at:'2026-11-08T15:00:00Z'}]}
    return {rows:[]}
  }
  const app=express();app.use(express.json());app.use('/spot',router({query}))
  return {app,calls}
}
test('saves only the editable draft and uses optimistic concurrency without updating imported data',async()=>{
  const {app,calls}=setup()
  const draft=emptySpotDraft(snapshot);draft.auditor='Auditor'
  const response=await request(app).put('/spot/auditorias/'+id).send({version:1,draft,snapshot:{points:999}})
  assert.equal(response.status,200);assert.equal(response.body.version,2)
  const update=calls.find(c=>c.sql.startsWith('UPDATE'))
  assert.ok(update.sql.includes('AND version=$3'));assert.equal(update.values[2],1)
  assert.equal(JSON.parse(update.values[1]).auditor,'Auditor')
  assert.ok(!calls.some(c=>/UPDATE tb_(calidad|defectos)/.test(c.sql)))
  assert.ok(!update.sql.includes('SET snapshot'))
})
test('rejects conflicting saves and does not silently overwrite another auditor window',async()=>{
  const {app}=setup(true)
  const response=await request(app).put('/spot/auditorias/'+id).send({version:1,draft:emptySpotDraft(snapshot)})
  assert.equal(response.status,409)
})
test('invalid completion cannot be persisted as a completed clean piece',async()=>{
  const {app,calls}=setup(),draft=emptySpotDraft(snapshot)
  draft.pieces['001'].status='Completa'
  const response=await request(app).put('/spot/auditorias/'+id).send({version:1,draft})
  assert.equal(response.status,400)
  assert.ok(!calls.some(c=>c.sql.startsWith('UPDATE')))
})
