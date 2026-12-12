import test from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import dotenv from 'dotenv'
import express from 'express'
import request from 'supertest'
import XLSX from 'xlsx'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { importCSV } from '../import-manager.js'
import { ensureArticulosSchema,applyVersions,currentState } from './articulosHistory.js'
import { fichaRecords,hash } from './articulosSource.js'
import router from '../routes/articulos-desarrollos.mjs'

test('PostgreSQL: idempotence, revisions, rollback, absent scope, saved comparisons and archived source', {skip:process.env.RUN_ARTICULOS_DB_TEST!=='1'},async()=>{
  dotenv.config({path:'backend/.env',quiet:true})
  const config={host:process.env.PG_HOST||'localhost',port:process.env.PG_PORT||5433,database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD,connectionTimeoutMillis:10000}
  const schema='test_articulos_'+randomBytes(6).toString('hex'),admin=new pg.Pool(config)
  let pool
  try {
    await admin.query(`CREATE SCHEMA ${schema}`)
    pool=new pg.Pool({...config,options:`-c search_path=${schema}`})
    await ensureArticulosSchema(pool)
    // Exercise the ordinary ficha import against a disposable shadow table.
    await pool.query('CREATE TABLE tb_fichas (LIKE public.tb_fichas INCLUDING DEFAULTS)')
    await pool.query(`INSERT INTO tb_fichas("ARTIGO CODIGO","PESO/m CRU","PRODUÇÃO") VALUES('PREV','0,400','S')`)
    const csvFile=path.join(os.tmpdir(),schema+'.csv')
    try {
      fs.writeFileSync(csvFile,'ARTIGO CODIGO,PESO/m CRU,PRODUÇÃO\nDUP,"0,550",S\nDUP,"0,550",S\n')
      await assert.rejects(()=>importCSV(pool,'tb_fichas',csvFile),/duplicada/)
      assert.equal((await pool.query('SELECT "ARTIGO CODIGO" code FROM tb_fichas')).rows[0].code,'PREV')
      assert.equal((await currentState(pool,'ficha')).length,0)
      fs.writeFileSync(csvFile,'ARTIGO CODIGO,PESO/m CRU,PRODUÇÃO\nCURRENT,"0,550",S\n')
      const loaded=await importCSV(pool,'tb_fichas',csvFile)
      assert.equal(loaded.fichaHistory.new,1)
      const archivedFichas=await currentState(pool,'ficha')
      assert.equal(archivedFichas.find(r=>r.articulo==='PREV').present,false)
      assert.equal(archivedFichas.find(r=>r.articulo==='CURRENT').payload.technical['PESO/m CRU'],.55)
    }finally{fs.unlinkSync(csvFile)}
    const app=express();app.use(express.json({limit:'30mb'}));app.use('/articles',router(pool))
    const headers=['FILIAL','ARTIGO','DESC_NM_MERC','SEQ','PROCESSO','DESC_PROCESSO','COD_MAQUIINA','DESC_MAQUINA','INSUMO','DESC_ITEM','CONCENTRAC','UM','VOLUME','LOTE_PADRAO','QUANTIDADE','UM','DT INCLUSAO','USUARIO INCLUSAO','DT ALTERACAO','USUARIO ALTERACAO','ENC URD TEC','ENC URD ACAB','ESTICAMENTO']
    const source=(volume=1000,scope='05',codes=['A','B'])=>{
      const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([headers,...codes.map(c=>[scope,c,c,'04','90','ACABAMENTO','165001','INTEGRADA','H','HUMETEX',2,'G/L',c==='A'?1000:volume,20000,(c==='A'?1000:volume)*.002,'KG','2026-12-02','Nicole','2026-12-02','Nicole',8,15,2.5])]),'rptReceitasPadroes')
      return {file:'recetas.xlsx',base64:XLSX.write(w,{type:'buffer',bookType:'xlsx'}).toString('base64'),coverage:'partial',scope:'05'}
    }
    async function load(body){const preview=await request(app).post('/articles/recetas/preview').send(body);assert.equal(preview.status,200,preview.text);const r=await request(app).post('/articles/recetas/importar').send({...body,...{token:preview.body.token,sha256:preview.body.sha256}});assert.equal(r.status,200,r.text);return r.body}
    const first=await load(source());assert.equal(first.new,2)
    const again=await load(source());assert.equal(again.unchanged,2)
    assert.equal((await pool.query("SELECT count(*)::int n FROM tb_articulos_versiones WHERE kind='receta'")).rows[0].n,2)
    const oldPreview=await request(app).post('/articles/recetas/preview').send(source())
    const update=await load(source(1500));assert.equal(update.technical,1)
    const stale=await request(app).post('/articles/recetas/importar').send({...source(),token:oldPreview.body.token,sha256:oldPreview.body.sha256});assert.equal(stale.status,409)
    // Partial export leaves B present; complete export marks it absent, never deletes it.
    await load(source(1000,'05',['A']));assert.equal((await currentState(pool,'receta')).find(r=>r.articulo==='B').present,true)
    const scoped=await load({...source(1000,'05',['A']),coverage:'complete'});assert.equal(scoped.absent,1)
    const returned=await load(source(1500));assert.equal(returned.returned,1);assert.equal(returned.unchanged,2)
    const c=await pool.connect()
    try {
      await c.query('BEGIN')
      await applyVersions(c,{kind:'ficha',records:fichaRecords([{'ARTIGO CODIGO':'A','PESO/m CRU':'0,400'},{'ARTIGO CODIGO':'B','PESO/m CRU':'0,600'}]),source:{file:'baseline.json',bytes:Buffer.from('original')},coverage:'complete',scope:'STC'})
      await c.query('COMMIT')
    }finally{c.release()}
    const versions=async article=>(await request(app).get('/articles/versiones').query({article})).body.rows
    const a=await versions('A'),b=await versions('B')
    assert.equal(a.filter(v=>v.kind==='ficha').length,1)
    const body={baseFichaId:a.find(v=>v.kind==='ficha').id,devFichaId:b.find(v=>v.kind==='ficha').id,baseRecipeId:a.find(v=>v.kind==='receta'&&v.current).id,devRecipeId:b.find(v=>v.kind==='receta'&&v.current).id,settings:{mode:'kg',baseMeters:10000,devMeters:10000,tolerance:1},title:'Revisión de prueba',observations:'Validar encogimientos.'}
    const comparison=await request(app).post('/articles/comparaciones').send(body)
    assert.equal(comparison.status,200,comparison.text);assert.ok(Math.abs(comparison.body.result.factor-1.5)<1e-12);assert.equal(comparison.body.result.rows[0].status,'Dentro de tolerancia')
    const savedBefore=(await request(app).get('/articles/comparaciones')).body.rows[0]
    await load(source(1800))
    const savedAfter=(await request(app).get('/articles/comparaciones')).body.rows[0]
    assert.deepEqual(savedAfter.result,savedBefore.result);assert.equal(savedAfter.newer_available,true)
    const bad=await request(app).post('/articles/comparar').send({...body,devRecipeId:body.baseRecipeId});assert.equal(bad.status,400)
    const archived=await request(app).get(`/articles/importaciones/${first.id}/archivo`).buffer(true).parse((r,cb)=>{const chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>cb(null,Buffer.concat(chunks)))})
    assert.equal(hash(archived.body),hash(Buffer.from(source().base64,'base64')))
    // A transaction that creates history and fails leaves no records behind.
    const before=(await pool.query('SELECT count(*)::int n FROM tb_articulos_importaciones')).rows[0].n
    const tx=await pool.connect();try{await tx.query('BEGIN');await applyVersions(tx,{kind:'ficha',records:fichaRecords([{'ARTIGO CODIGO':'X'}]),source:{file:'rollback.json',bytes:Buffer.from('x')}});await tx.query('ROLLBACK')}finally{tx.release()}
    assert.equal((await pool.query('SELECT count(*)::int n FROM tb_articulos_importaciones')).rows[0].n,before)
    console.log('All integration records were isolated in',schema)
  }finally{
    if(pool)await pool.end()
    if(/^test_articulos_[a-f0-9]{12}$/.test(schema))await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
    await admin.end()
  }
})
