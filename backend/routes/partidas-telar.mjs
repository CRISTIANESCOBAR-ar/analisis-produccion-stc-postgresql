import express from 'express'
import { validDay,telarListSql,telarHistoryQuery,buildPartidasTelar } from '../services/partidasTelar.mjs'
export default function partidasTelarRouter(pool) {
 const router=express.Router()
 router.use((req,res,next)=>{res.set('Cache-Control','no-store');next()})
 router.get('/telares',async(req,res)=>{
  try{res.json({rows:(await pool.query(telarListSql)).rows})}catch{res.status(503).json({error:'No se pudieron consultar los telares.'})}
 })
 router.get('/',async(req,res)=>{
  const {machine,start,end}=req.query
  if(typeof machine!=='string'||!/^\d{1,12}$/.test(machine)||!validDay(start)||!validDay(end)||start>end)return res.status(400).json({error:'Selecciona un telar y un rango de fechas válido.'})
  try{const q=telarHistoryQuery(machine);res.json(buildPartidasTelar((await pool.query(q.sql,q.values)).rows,{machine,start,end}))}
  catch{res.status(503).json({error:'No se pudo consultar la historia de partidas del telar.'})}
 })
 return router
}
