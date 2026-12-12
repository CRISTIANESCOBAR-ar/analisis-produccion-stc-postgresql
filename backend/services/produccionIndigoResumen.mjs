import { sqlParseDate } from './metricasAnalisisService.mjs'

// PARTIDA is TEXT with seven digits. Trim whitespace only; never cast or pad it.
// Unknown identifiers cannot be deduplicated reliably and are excluded.
export function buildProduccionIndigoResumenQuery() {
  const fecha = sqlParseDate('btrim("DT_INICIO")')
  return `
    WITH tramos AS (
      SELECT btrim("PARTIDA") AS partida, "S",
        CASE WHEN btrim("HORA_INICIO") ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
          THEN ${fecha} + btrim("HORA_INICIO")::time
          ELSE NULL END AS inicio
      FROM tb_produccion
      WHERE "SELETOR" = 'INDIGO'
        AND btrim("PARTIDA") ~ '^[0-9]{7}$'
    ), partidas AS (
      SELECT partida, MIN("S") AS "S", MIN(inicio) AS inicio
      FROM tramos
      GROUP BY partida
      -- Do not move a partida to a later day if an earlier start is unknown.
      -- Conflicting statuses are also ambiguous (NULL is a distinct status).
      HAVING bool_and(inicio IS NOT NULL)
        AND (count(DISTINCT "S") + CASE WHEN bool_or("S" IS NULL) THEN 1 ELSE 0 END) = 1
    )
    SELECT "S", COUNT(*)::int AS "count"
    FROM partidas
    WHERE inicio >= $1::date AND inicio < ($2::date + INTERVAL '1 day')
    GROUP BY "S"
    ORDER BY "S"
  `
}
