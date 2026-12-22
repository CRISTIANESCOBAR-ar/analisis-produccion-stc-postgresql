export function rankingCQSql(parseDate, parseNumber) {
  const n = key => parseNumber('c."' + key + '"')
  return `
    WITH fichas AS (
      SELECT "ARTIGO CODIGO" articulo, MAX(${parseNumber('"LARGURA"')}) ancho
      FROM tb_fichas GROUP BY 1
    ), registros AS (
      SELECT c."REVISOR FINAL" revisor, c."PEÇA" pieza, c."PARTIDA" partida,
        c."ST IND" estado, c."REPROCESSO" repro, btrim(c."QUALIDADE") calidad,
        ${parseDate('c."DAT_PROD"')} dia, ${n('METRAGEM')} metros,
        COALESCE(${n('PONTUACAO')},0) puntos, COALESCE(f.ancho,${n('LARGURA')}) ancho
      FROM tb_calidad c LEFT JOIN fichas f ON f.articulo=c."ARTIGO"
      WHERE c."EMP"='STC' AND c."QUALIDADE" NOT ILIKE '%RETALHO%'
        AND NULLIF(btrim(c."REVISOR FINAL"),'') IS NOT NULL
        AND ${parseDate('c."DAT_PROD"')} BETWEEN date_trunc('month',$1::date)::date AND $1::date
    ), periodos AS (
      SELECT 'mes' periodo,* FROM registros
      UNION ALL SELECT 'dia',* FROM registros WHERE dia=$1::date
    ), partidas AS (
      SELECT periodo,revisor,COUNT(DISTINCT partida) FILTER(WHERE estado <> 'N') cantidad
      FROM periodos GROUP BY 1,2
    ), piezas AS (
      SELECT periodo,revisor,pieza,MAX(calidad) calidad,SUM(metros) metros,
        AVG(puntos) puntos,SUM(metros)*MAX(ancho)/100.0 area,
        SUM(CASE WHEN repro='R' THEN metros ELSE 0 END) repro
      FROM periodos GROUP BY 1,2,3
    )
    SELECT periodo,revisor AS "Revisor",SUM(metros) AS "Mts_Total",
      SUM(puntos) puntos, SUM(area) area, SUM(repro) repro, MAX(cantidad) partidas,
      COUNT(*) FILTER(WHERE calidad='PRIMEIRA') AS "Rollos_1era",
      COUNT(*) FILTER(WHERE calidad='PRIMEIRA' AND puntos=0) AS "Rollos_Sin_Pts",
      100.0*SUM(metros) FILTER(WHERE calidad='PRIMEIRA')/NULLIF(SUM(metros),0) AS "Calidad_Perc"
    FROM piezas JOIN partidas USING(periodo,revisor)
    GROUP BY periodo,revisor HAVING SUM(metros)>0 ORDER BY SUM(metros) DESC,revisor`
}
