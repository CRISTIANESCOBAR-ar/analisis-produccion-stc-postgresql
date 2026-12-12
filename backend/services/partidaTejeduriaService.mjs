/**
 * Servicio de Trazabilidad de Partidas en Tejeduría y Estadísticas de Roladas ÍNDIGO
 */

export function buildRangoRoladasQuery() {
  return `
    WITH roladas_indigo AS (
      SELECT 
        "ROLADA",
        (CASE
          WHEN "DT_BASE_PRODUCAO" IS NULL OR "DT_BASE_PRODUCAO" = '' THEN NULL
          WHEN "DT_BASE_PRODUCAO" ~ '^[0-3][0-9]/[0-1][0-9]/[0-9]{4}' THEN to_date(substring("DT_BASE_PRODUCAO" from 1 for 10), 'DD/MM/YYYY')
          WHEN "DT_BASE_PRODUCAO" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN substring("DT_BASE_PRODUCAO" from 1 for 10)::date
          ELSE NULL
        END) AS fecha_prod
      FROM tb_produccion
      WHERE "SELETOR" = 'INDIGO' 
        AND "ROLADA" ~ '^[0-9]+$'
    ),
    min_max AS (
      SELECT 
        MIN("ROLADA"::bigint) as min_rolada,
        MAX("ROLADA"::bigint) as max_rolada,
        COUNT(DISTINCT "ROLADA") as total_roladas
      FROM roladas_indigo
    ),
    fechas_min AS (
      SELECT 
        MIN(fecha_prod) as fecha_min_inicio,
        MAX(fecha_prod) as fecha_min_fin
      FROM roladas_indigo
      WHERE "ROLADA"::bigint = (SELECT min_rolada FROM min_max)
    ),
    fechas_max AS (
      SELECT 
        MIN(fecha_prod) as fecha_max_inicio,
        MAX(fecha_prod) as fecha_max_fin
      FROM roladas_indigo
      WHERE "ROLADA"::bigint = (SELECT max_rolada FROM min_max)
    )
    SELECT 
      m.min_rolada,
      m.max_rolada,
      m.total_roladas,
      to_char(fmin.fecha_min_inicio, 'DD/MM/YYYY') as fecha_min_inicio,
      to_char(fmin.fecha_min_fin, 'DD/MM/YYYY') as fecha_min_fin,
      to_char(fmax.fecha_max_inicio, 'DD/MM/YYYY') as fecha_max_inicio,
      to_char(fmax.fecha_max_fin, 'DD/MM/YYYY') as fecha_max_fin
    FROM min_max m, fechas_min fmin, fechas_max fmax
  `;
}

export function parseRangoRoladasRow(row) {
  if (!row) {
    return {
      roladaMinima: null,
      roladaMaxima: null,
      totalRoladas: 0,
      fechasMinima: { inicio: null, fin: null },
      fechasMaxima: { inicio: null, fin: null }
    };
  }

  const parseNumberSafe = (val) => {
    if (val === null || val === undefined) return 0;
    const n = parseInt(val, 10);
    return isNaN(n) ? 0 : n;
  };

  return {
    roladaMinima: row.min_rolada ? String(row.min_rolada) : null,
    roladaMaxima: row.max_rolada ? String(row.max_rolada) : null,
    totalRoladas: parseNumberSafe(row.total_roladas),
    fechasMinima: {
      inicio: row.fecha_min_inicio || null,
      fin: row.fecha_min_fin || null
    },
    fechasMaxima: {
      inicio: row.fecha_max_inicio || null,
      fin: row.fecha_max_fin || null
    }
  };
}

export function formatRangoRoladasText(data) {
  if (!data || !data.roladaMinima || !data.roladaMaxima) {
    return 'No hay roladas registradas en la base de datos.';
  }

  const formatFechaRango = (f) => {
    if (!f || !f.inicio) return '–';
    if (!f.fin || f.inicio === f.fin) return f.inicio;
    return `${f.inicio} al ${f.fin}`;
  };

  const fMin = formatFechaRango(data.fechasMinima);
  const fMax = formatFechaRango(data.fechasMaxima);

  return `Roladas disponibles: ${data.roladaMinima} (ÍNDIGO: ${fMin}) hasta ${data.roladaMaxima} (ÍNDIGO: ${fMax}) · ${data.totalRoladas} roladas en total.`;
}

export async function getRangoRoladasIndigo(dbClient) {
  try {
    const sql = buildRangoRoladasQuery();
    const res = await dbClient.query(sql);
    const row = res.rows && res.rows[0] ? res.rows[0] : null;
    const data = parseRangoRoladasRow(row);
    return {
      success: true,
      data
    };
  } catch (err) {
    return {
      success: false,
      error: err.message
    };
  }
}
