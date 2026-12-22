import express from 'express'
import { validDay } from '../services/partidasTelar.mjs'
import { sqlParseDate, sqlParseNumberIntl } from '../services/metricasAnalisisService.mjs'
import { construirDetalle, fechasTexto, mapearTramos, normalizarPartida, resumirAfectacion } from '../services/incidenciasRevision.mjs'
import { construirInformeGerencial } from '../services/informeGerencialRevision.mjs'

const columnasCalidad = '"PARTIDA","PEÇA","ETIQUETA","DAT_PROD","DATA_REVISAO","HORA","HORA PECA FINAL","ARTIGO","NM MERC","TEAR","TRAMA","QUALIDADE","COD_DE","DEFEITO","GRP_DEF","ST IND","REVISOR FINAL","EMENDAS","REPROCESSO","METRAGEM"'

export default function incidenciasRevisionRoutes(pool) {
  const router = express.Router()
  const lectura = handler => async (req, res) => {
    let client
    try {
      client = await pool.connect()
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      await client.query("SET LOCAL statement_timeout = '30s'")
      const result = await handler(req, client)
      await client.query('COMMIT')
      res.set('Cache-Control', 'no-store').json(result)
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {})
      console.error('incidencias-revision:', error.message)
      res.status(503).json({ error: 'No se pudieron consultar los datos de Revisión.' })
    } finally { client?.release() }
  }

  router.get('/informe-gerencial', (req, res, next) => {
    if (!validDay(req.query.fecha)) return res.status(400).json({ error: 'Indica una fecha válida.' })
    if (req.query.tramas && !['Todas', 'ALG 100%', 'P + E', 'POL 100%'].includes(req.query.tramas)) return res.status(400).json({ error: 'Filtro de trama inválido.' })
    next()
  }, lectura(async (req, client) => {
    const prefix = { 'ALG 100%': 'A', 'P + E': 'Y', 'POL 100%': 'P' }[req.query.tramas] || null
    const date = sqlParseDate('c."DAT_PROD"')
    const width = sqlParseNumberIntl('f."LARGURA"')
    const result = await client.query(`WITH fichas AS (
      SELECT btrim(f."ARTIGO CODIGO") articulo, COUNT(*) fichas, MAX(${width}) ancho_ficha
      FROM tb_fichas f GROUP BY 1
    ) SELECT c.${columnasCalidad.replaceAll(',', ',c.')}, c."PONTUACAO", to_char(${date}, 'YYYY-MM-DD') dia,
      f.fichas, f.ancho_ficha FROM tb_calidad c LEFT JOIN fichas f ON f.articulo=btrim(c."ARTIGO")
      WHERE c."EMP"='STC' AND btrim(c."QUALIDADE") IN ('PRIMEIRA','SEGUNDA')
        AND ${date} BETWEEN $1::date - 30 AND $1::date AND ($2::text IS NULL OR left(c."ARTIGO",1)=$2)
      ORDER BY ${date}, c."PARTIDA", c."PEÇA"`, [req.query.fecha, prefix])
    return construirInformeGerencial(result.rows, req.query.fecha, req.query.tramas || 'Todas')
  }))

  router.get('/incidencias', (req, res, next) => {
    if (!validDay(req.query.fecha)) return res.status(400).json({ error: 'Indica una fecha válida.' })
    if (req.query.tramas && !['Todas', 'ALG 100%', 'P + E', 'POL 100%'].includes(req.query.tramas)) return res.status(400).json({ error: 'Filtro de trama inválido.' })
    next()
  }, lectura(async (req, client) => {
    const prefix = { 'ALG 100%': 'A', 'P + E': 'Y', 'POL 100%': 'P' }[req.query.tramas] || null
    const result = await client.query(`SELECT ${columnasCalidad} FROM tb_calidad
      WHERE "EMP"='STC' AND split_part(btrim("DATA_REVISAO"),' ',1) = ANY($1::text[]) AND (btrim("QUALIDADE") ILIKE 'PRIMEIRA%' OR btrim("QUALIDADE") ILIKE 'SEGUNDA%')
        AND ($2::text IS NULL OR left("ARTIGO", 1)=$2)
      ORDER BY "PARTIDA", "HORA", "PEÇA", "COD_DE"`, [fechasTexto(req.query.fecha), prefix])
    const rows = mapearTramos(result.rows)
    const registros = rows.filter(row => row.calidad.toUpperCase().startsWith('SEGUNDA'))
    const incompletos = rows.filter(row => row.metros === null || row.metros < 0).length
    const duplicados = rows.filter(row => row.posibleDuplicado).length
    const confiable = incompletos === 0 && duplicados === 0
    const primera = confiable ? rows.filter(row => row.calidad.toUpperCase().startsWith('PRIMEIRA')).reduce((sum, row) => sum + row.metros, 0) : null
    const segunda = confiable ? registros.reduce((sum, row) => sum + row.metros, 0) : null
    return { fecha: req.query.fecha, criterioFecha: 'DATA_REVISAO', tramas: req.query.tramas || 'Todas', registros, afectacion: resumirAfectacion(registros),
      resumen: { primera, segunda, total: confiable ? primera + segunda : null,
        porcentajeSegunda: confiable && primera + segunda > 0 ? 100 * segunda / (primera + segunda) : null,
        incompletos, duplicados, criterio: 'Primera y segunda según fecha de revisión. Excluye retalhos y otras calidades.' } }
  }))

  router.get('/partidas/:partida', (req, res, next) => {
    try { req.partidaRevision = normalizarPartida(req.params.partida); next() }
    catch { res.status(400).json({ error: 'Indica una partida válida.' }) }
  }, lectura(async (req, client) => {
    const quality = await client.query(`SELECT ${columnasCalidad} FROM tb_calidad WHERE btrim("EMP")='STC' AND btrim("PARTIDA")=$1
      ORDER BY ${sqlParseDate('"DATA_REVISAO"')} NULLS LAST, "HORA", "PEÇA"`, [req.partidaRevision])
    const production = await client.query(`SELECT "PARTIDA","ARTIGO","MAQUINA","DT_BASE_PRODUCAO","TURNO","DT_INICIO","HORA_INICIO","DT_FINAL","HORA_FINAL","METRAGEM","METRAGEM ENCOLH","ESTIRAGEM REVISAO","PONTOS_LIDOS","PONTOS_100%","PARADA TEC TRAMA","PARADA TEC URDUME","RPM LEITURA","BASE URDUME"
      FROM tb_produccion WHERE btrim("PARTIDA")=$1 AND btrim("FILIAL")='05' AND btrim("SELETOR")='TECELAGEM'
      ORDER BY ${sqlParseDate('"DT_BASE_PRODUCAO"')} NULLS LAST, "TURNO", "HORA_INICIO"`, [req.partidaRevision])
    const articles = [...new Set(quality.rows.map(row => String(row.ARTIGO || '').trim()).filter(Boolean))]
    const fichas = articles.length ? await client.query('SELECT "ARTIGO CODIGO","ENC.ACAB URD" FROM tb_fichas WHERE btrim("ARTIGO CODIGO") = ANY($1::text[])', [articles]) : { rows: [] }
    return construirDetalle(req.partidaRevision, quality.rows, production.rows, fichas.rows)
  }))
  return router
}
