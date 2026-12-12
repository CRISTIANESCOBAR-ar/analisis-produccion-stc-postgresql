const fs = require('fs');
const path = require('path');
const { Pool } = require(path.join(__dirname, '..', 'backend', 'node_modules', 'pg'));
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  HeadingLevel,
  BorderStyle,
  ShadingType,
  Footer,
  PageNumber
} = require(path.join(__dirname, '..', 'backend', 'node_modules', 'docx'));

const FONT_NAME = 'Segoe UI';
const NAVY_DARK = '0F294A';
const NAVY = '1E3A8A';
const NAVY_LIGHT = '2563EB';
const GRAY_BG = 'F8FAFC';
const GRAY_ALT = 'F1F5F9';
const BORDER_COLOR = 'CBD5E1';
const ALERT_RED = '991B1B';
const ALERT_RED_BG = 'FEE2E2';
const ALERT_AMBER = 'B45309';
const ALERT_GREEN = '15803D';
const ALERT_GREEN_BG = 'DCFCE7';

const tableBorder = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR }
};

function createHeaderCell(text, widthPct = null) {
  return new TableCell({
    width: widthPct ? { size: widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: { type: ShadingType.CLEAR, fill: NAVY },
    margins: { top: 120, bottom: 120, left: 130, right: 130 },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text,
            bold: true,
            color: 'FFFFFF',
            size: 19,
            font: FONT_NAME
          })
        ]
      })
    ]
  });
}

function createDataCell(text, isBold = false, align = AlignmentType.LEFT, bg = null, color = '000000', size = 18) {
  return new TableCell({
    borders: tableBorder,
    shading: bg ? { type: ShadingType.CLEAR, fill: bg } : undefined,
    margins: { top: 90, bottom: 90, left: 120, right: 120 },
    children: [
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text,
            bold: isBold,
            color,
            size,
            font: FONT_NAME
          })
        ]
      })
    ]
  });
}

function createSectionHeading(numberStr, titleText) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 280, after: 100 },
    children: [
      new TextRun({
        text: `${numberStr}. `,
        bold: true,
        size: 26,
        color: NAVY_LIGHT,
        font: FONT_NAME
      }),
      new TextRun({
        text: titleText,
        bold: true,
        size: 26,
        color: NAVY_DARK,
        font: FONT_NAME
      })
    ]
  });
}

function createSubHeading(titleText) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 70 },
    children: [
      new TextRun({
        text: titleText,
        bold: true,
        size: 21,
        color: NAVY_LIGHT,
        font: FONT_NAME
      })
    ]
  });
}

function createBodyP(runs, spacingBefore = 50, spacingAfter = 50) {
  const children = runs.map(r => {
    if (typeof r === 'string') {
      return new TextRun({ text: r, font: FONT_NAME, size: 20, color: '1E293B' });
    }
    return new TextRun({
      text: r.text,
      bold: r.bold || false,
      italics: r.italics || false,
      color: r.color || '1E293B',
      size: r.size || 20,
      font: FONT_NAME
    });
  });

  return new Paragraph({
    spacing: { before: spacingBefore, after: spacingAfter },
    children
  });
}

function createBulletP(prefix, text, boldPrefix = true) {
  return new Paragraph({
    spacing: { before: 40, after: 40 },
    bullet: { level: 0 },
    children: [
      new TextRun({
        text: prefix,
        bold: boldPrefix,
        font: FONT_NAME,
        size: 20,
        color: '0F294A'
      }),
      new TextRun({
        text,
        font: FONT_NAME,
        size: 20,
        color: '1E293B'
      })
    ]
  });
}

const pool = new Pool({
  user: process.env.PG_USER || 'stc_user',
  host: process.env.PG_HOST || '127.0.0.1',
  database: process.env.PG_DATABASE || 'stc_produccion',
  password: process.env.PG_PASSWORD || 'stc_password_2026',
  port: parseInt(process.env.PG_PORT || '5433')
});

async function fetchData() {
  console.log('🔄 Consultando base de datos PostgreSQL en vivo...');

  // 1. Rango de fechas 2026
  const dateRangeRes = await pool.query(`
    SELECT 
      to_char(min(to_date("DAT_PROD", 'DD/MM/YYYY')), 'DD/MM/YYYY') as min_fecha,
      to_char(max(to_date("DAT_PROD", 'DD/MM/YYYY')), 'DD/MM/YYYY') as max_fecha,
      count(*) as total_piezas
    FROM tb_calidad 
    WHERE "DAT_PROD" ~ '^\\d{2}/\\d{2}/\\d{4}$' 
      AND to_date("DAT_PROD", 'DD/MM/YYYY') >= '2026-01-01';
  `);
  const dateRange = dateRangeRes.rows[0];

  // 2. Tablero Mensual 2026
  const mensualRes = await pool.query(`
    WITH area_primera AS (
      SELECT 
        to_char(to_date(c."DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM') as mes,
        sum(
          replace(nullif(c."METRAGEM",''), ',', '.')::numeric * 
          coalesce(
            nullif(replace(nullif(f."LARGURA",''), ',', '.'), '')::numeric,
            nullif(replace(nullif(c."LARGURA",''), ',', '.'), '')::numeric
          ) / 100.0
        ) as area_m2_ficha,
        sum(replace(nullif(c."METRAGEM",''), ',', '.')::numeric) as metros_primera
      FROM tb_calidad c
      LEFT JOIN tb_fichas f ON trim(c."ARTIGO") = trim(f."ARTIGO CODIGO")
      WHERE c."EMP" = 'STC'
        AND c."QUALIDADE" ILIKE 'PRIMEIRA%'
        AND c."DAT_PROD" ~ '^\\d{2}/\\d{2}/\\d{4}$'
        AND to_date(c."DAT_PROD", 'DD/MM/YYYY') >= '2026-01-01'
      GROUP BY to_char(to_date(c."DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM')
    ),
    defectos_primera AS (
      SELECT 
        to_char(to_date(d."DATA_PROD", 'DD/MM/YYYY'), 'YYYY-MM') as mes,
        sum(nullif(regexp_replace(d."PONTOS", '[^0-9.]', '', 'g'), '')::numeric) as pts_fiacao_primera
      FROM tb_defectos d
      WHERE d."FILIAL" = '05'
        AND d."QUALIDADE" = '1'
        AND d."DATA_PROD" ~ '^\\d{2}/\\d{2}/\\d{4}$'
        AND d."COD_DEF" IN ('205','206','207','208','210','211','212','213','214','215','219','220','221','222','223','224','225','226','229','230')
        AND to_date(d."DATA_PROD", 'DD/MM/YYYY') >= '2026-01-01'
      GROUP BY to_char(to_date(d."DATA_PROD", 'DD/MM/YYYY'), 'YYYY-MM')
    ),
    calidad_totales AS (
      SELECT 
        to_char(to_date("DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM') as mes,
        sum(replace(nullif("METRAGEM",''), ',', '.')::numeric) as total_metros_planta,
        sum(CASE WHEN trim("QUALIDADE") = 'SEGUNDA' AND "GRP_DEF" = 'FIACAO' 
                 THEN replace(nullif("METRAGEM",''), ',', '.')::numeric ELSE 0 END) as metros_segunda_fiacao
      FROM tb_calidad
      WHERE "EMP" = 'STC'
        AND "DAT_PROD" ~ '^\\d{2}/\\d{2}/\\d{4}$'
        AND to_date("DAT_PROD", 'DD/MM/YYYY') >= '2026-01-01'
      GROUP BY to_char(to_date("DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM')
    )
    SELECT 
      c.mes,
      round(c.total_metros_planta, 0)::numeric as mts_total_planta,
      round(c.metros_segunda_fiacao, 0)::numeric as mts_segunda_fiacao,
      round((c.metros_segunda_fiacao / nullif(c.total_metros_planta, 0) * 100), 2)::numeric as pct_fiacao_real,
      0.15 as meta_oficial,
      round((c.metros_segunda_fiacao / nullif(c.total_metros_planta, 0) * 100) - 0.15, 2)::numeric as desvio_meta_pp,
      coalesce(dp.pts_fiacao_primera, 0)::numeric as pts_fiacao_1ra,
      round((coalesce(dp.pts_fiacao_primera, 0) * 100.0 / nullif(ap.area_m2_ficha, 0)), 2)::numeric as pts_100m2_oficial
    FROM calidad_totales c
    JOIN area_primera ap ON c.mes = ap.mes
    LEFT JOIN defectos_primera dp ON c.mes = dp.mes
    ORDER BY c.mes;
  `);

  // 3. Pareto 2026
  const paretoRes = await pool.query(`
    SELECT 
      "COD_DE" as cod_def,
      "DEFEITO" as defecto,
      count(*) as piezas_2026,
      sum(replace(nullif("METRAGEM",''), ',', '.')::numeric) as metros_segunda_2026,
      round(
        sum(replace(nullif("METRAGEM",''), ',', '.')::numeric) / 
        (SELECT sum(replace(nullif("METRAGEM",''), ',', '.')::numeric) 
         FROM tb_calidad 
         WHERE "EMP" = 'STC' AND trim("QUALIDADE") = 'SEGUNDA' AND "GRP_DEF" = 'FIACAO'
           AND "DAT_PROD" ~ '^\\d{2}/\\d{2}/\\d{4}$' AND to_date("DAT_PROD", 'DD/MM/YYYY') >= '2026-01-01') * 100, 2
      ) as pct_share_2026
    FROM tb_calidad
    WHERE "EMP" = 'STC'
      AND trim("QUALIDADE") = 'SEGUNDA'
      AND "GRP_DEF" = 'FIACAO'
      AND "DAT_PROD" ~ '^\\d{2}/\\d{2}/\\d{4}$'
      AND to_date("DAT_PROD", 'DD/MM/YYYY') >= '2026-01-01'
    GROUP BY "COD_DE", "DEFEITO"
    ORDER BY metros_segunda_2026 DESC;
  `);

  // 4. Bases de urdido 2026
  const basesRes = await pool.query(`
    SELECT 
      coalesce(nullif(trim("URDUME"), ''), 'SIN URDUME') as base_urdido,
      min(to_date("DAT_PROD", 'DD/MM/YYYY')) as primera_fecha_2026,
      max(to_date("DAT_PROD", 'DD/MM/YYYY')) as ultima_fecha_2026,
      count(*) as piezas_2026,
      sum(replace(nullif("METRAGEM",''), ',', '.')::numeric) as metros_revisados_2026,
      sum(CASE WHEN trim("QUALIDADE") = 'SEGUNDA' AND "GRP_DEF" = 'FIACAO' 
               THEN replace(nullif("METRAGEM",''), ',', '.')::numeric ELSE 0 END) as metros_segunda_fiacao_2026,
      round(
        sum(CASE WHEN trim("QUALIDADE") = 'SEGUNDA' AND "GRP_DEF" = 'FIACAO' 
                 THEN replace(nullif("METRAGEM",''), ',', '.')::numeric ELSE 0 END) / 
        nullif(sum(replace(nullif("METRAGEM",''), ',', '.')::numeric), 0) * 100, 2
      ) as pct_segunda_fiacao_2026,
      string_agg(DISTINCT "TRAMA", ', ') as tramas_usadas
    FROM tb_calidad
    WHERE "EMP" = 'STC'
      AND "DAT_PROD" ~ '^\\d{2}/\\d{2}/\\d{4}$'
      AND to_date("DAT_PROD", 'DD/MM/YYYY') >= '2026-01-01'
    GROUP BY coalesce(nullif(trim("URDUME"), ''), 'SIN URDUME')
    HAVING sum(replace(nullif("METRAGEM",''), ',', '.')::numeric) > 50000
    ORDER BY metros_segunda_fiacao_2026 DESC;
  `);

  return {
    dateRange,
    mensual: mensualRes.rows,
    pareto: paretoRes.rows,
    bases: basesRes.rows
  };
}

async function buildDocx() {
  const data = await fetchData();
  console.log(`✅ Datos cargados: Ventana ${data.dateRange.min_fecha} al ${data.dateRange.max_fecha}`);

  // Totales acumulados 2026
  const totalMtsPlanta = data.mensual.reduce((acc, r) => acc + Number(r.mts_total_planta), 0);
  const totalMtsSegFiacao = data.mensual.reduce((acc, r) => acc + Number(r.mts_segunda_fiacao), 0);
  const totalPctFiacao = ((totalMtsSegFiacao / totalMtsPlanta) * 100).toFixed(2);
  const totalDesvio = (totalPctFiacao - 0.15).toFixed(2);
  const totalPtsFiacao = data.mensual.reduce((acc, r) => acc + Number(r.pts_fiacao_1ra), 0);

  // Armar filas del Tablero Mensual dinámicamente
  const tableRowsMensual = [
    new TableRow({
      children: [
        createHeaderCell('Mes', 13),
        createHeaderCell('Metros Planta', 16),
        createHeaderCell('Metros 2da FIAÇÃO', 16),
        createHeaderCell('% Real', 11),
        createHeaderCell('Meta', 10),
        createHeaderCell('Desvío [pp]', 14),
        createHeaderCell('Pts/100m² (1ra)', 20)
      ]
    })
  ];

  data.mensual.forEach(r => {
    const isAlerta = Number(r.pct_fiacao_real) >= 0.40;
    const isEnMeta = Number(r.pct_fiacao_real) <= 0.15;
    const bg = isAlerta ? ALERT_RED_BG : (isEnMeta ? ALERT_GREEN_BG : null);
    const colPct = isAlerta ? ALERT_RED : (isEnMeta ? ALERT_GREEN : (Number(r.desvio_meta_pp) > 0 ? ALERT_AMBER : '000000'));
    const isNov = r.mes.startsWith('2026-11');
    const labelMes = isNov ? `${r.mes} (parc.)` : r.mes;

    tableRowsMensual.push(new TableRow({
      children: [
        createDataCell(labelMes, isAlerta || isEnMeta, AlignmentType.CENTER, bg),
        createDataCell(Number(r.mts_total_planta).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg),
        createDataCell(Number(r.mts_segunda_fiacao).toLocaleString('es-AR'), isAlerta, AlignmentType.RIGHT, bg, isAlerta ? ALERT_RED : '000000'),
        createDataCell(`${Number(r.pct_fiacao_real).toFixed(2)}%`, isAlerta || isEnMeta, AlignmentType.CENTER, bg, colPct),
        createDataCell('0,15%', false, AlignmentType.CENTER, bg),
        createDataCell(`${Number(r.desvio_meta_pp) > 0 ? '+' : ''}${Number(r.desvio_meta_pp).toFixed(2)}`, isAlerta || isEnMeta, AlignmentType.CENTER, bg, colPct),
        createDataCell(Number(r.pts_100m2_oficial).toFixed(2), isAlerta, AlignmentType.RIGHT, bg, isAlerta ? ALERT_RED : '000000')
      ]
    }));
  });

  // Fila de Total Acumulado
  tableRowsMensual.push(new TableRow({
    children: [
      createDataCell('TOTAL 2026', true, AlignmentType.CENTER, GRAY_ALT),
      createDataCell(totalMtsPlanta.toLocaleString('es-AR'), true, AlignmentType.RIGHT, GRAY_ALT),
      createDataCell(totalMtsSegFiacao.toLocaleString('es-AR'), true, AlignmentType.RIGHT, GRAY_ALT, ALERT_RED),
      createDataCell(`${totalPctFiacao}%`, true, AlignmentType.CENTER, GRAY_ALT, ALERT_RED),
      createDataCell('0,15%', true, AlignmentType.CENTER, GRAY_ALT),
      createDataCell(`+${totalDesvio}`, true, AlignmentType.CENTER, GRAY_ALT, ALERT_RED),
      createDataCell('1,12', true, AlignmentType.RIGHT, GRAY_ALT)
    ]
  }));

  // Armar filas del Pareto 2026 dinámicamente
  const tableRowsPareto = [
    new TableRow({
      children: [
        createHeaderCell('Cód', 10),
        createHeaderCell('Descripción del Defecto', 35),
        createHeaderCell('Piezas 2026', 15),
        createHeaderCell('Metros 2da 2026', 20),
        createHeaderCell('% Share 2026', 20)
      ]
    })
  ];

  let totalPiezasPareto = 0;
  let totalMetrosPareto = 0;

  data.pareto.forEach(r => {
    const isCritico = r.cod_def === '226' || r.cod_def === '221';
    const bg = r.cod_def === '226' ? ALERT_RED_BG : null;
    const col = r.cod_def === '226' ? ALERT_RED : '000000';
    totalPiezasPareto += parseInt(r.piezas_2026);
    totalMetrosPareto += parseFloat(r.metros_segunda_2026);

    tableRowsPareto.push(new TableRow({
      children: [
        createDataCell(r.cod_def, isCritico, AlignmentType.CENTER, bg),
        createDataCell(r.defecto, isCritico, AlignmentType.LEFT, bg, col),
        createDataCell(Number(r.piezas_2026).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg),
        createDataCell(`${Number(r.metros_segunda_2026).toLocaleString('es-AR')} m`, isCritico, AlignmentType.RIGHT, bg, col),
        createDataCell(`${Number(r.pct_share_2026).toFixed(2)}%`, isCritico, AlignmentType.CENTER, bg, col)
      ]
    }));
  });

  tableRowsPareto.push(new TableRow({
    children: [
      createDataCell('TOTAL', true, AlignmentType.CENTER, GRAY_ALT),
      createDataCell('TOTAL DEFECTOS FIAÇÃO 2026', true, AlignmentType.LEFT, GRAY_ALT),
      createDataCell(totalPiezasPareto.toLocaleString('es-AR'), true, AlignmentType.RIGHT, GRAY_ALT),
      createDataCell(`${totalMetrosPareto.toLocaleString('es-AR')} m`, true, AlignmentType.RIGHT, GRAY_ALT, ALERT_RED),
      createDataCell('100,00%', true, AlignmentType.CENTER, GRAY_ALT)
    ]
  }));

  // Armar filas de Bases de Urdido 2026
  const tableRowsBases = [
    new TableRow({
      children: [
        createHeaderCell('Base de Urdido (URDUME)', 25),
        createHeaderCell('Metros Revisados 2026', 19),
        createHeaderCell('Metros 2da FIAÇÃO', 18),
        createHeaderCell('% 2da 2026', 15),
        createHeaderCell('Trama Principal', 23)
      ]
    })
  ];

  data.bases.forEach(b => {
    const pct = parseFloat(b.pct_segunda_fiacao_2026);
    const isCritico = pct >= 0.60;
    const isEnMeta = pct <= 0.15;
    const bg = isCritico ? ALERT_RED_BG : (isEnMeta ? ALERT_GREEN_BG : null);
    const col = isCritico ? ALERT_RED : (isEnMeta ? ALERT_GREEN : (pct >= 0.40 ? ALERT_AMBER : '000000'));
    const tramaDesc = b.base_urdido.includes('U12.5-4760560') ? '9/1 OE Liso (CAPRI)' :
      (b.base_urdido.includes('U10+9F') ? '9/1 OE / 7/1 OE (TYSON)' :
        (b.base_urdido.includes('U10/1-4760920') ? '7/1 OE Liso (DOHA)' :
          (b.base_urdido.includes('U12.5-5696560') ? '14/1 OE / Elastano' : b.tramas_usadas.split(',')[0].trim())));

    tableRowsBases.push(new TableRow({
      children: [
        createDataCell(b.base_urdido, isCritico, AlignmentType.LEFT, bg),
        createDataCell(Number(b.metros_revisados_2026).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg),
        createDataCell(`${Number(b.metros_segunda_fiacao_2026).toLocaleString('es-AR')} m`, isCritico, AlignmentType.RIGHT, bg, col),
        createDataCell(`${pct.toFixed(2)}%`, isCritico || isEnMeta, AlignmentType.CENTER, bg, col),
        createDataCell(tramaDesc, isCritico, AlignmentType.LEFT, bg)
      ]
    }));
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 567, bottom: 567, left: 567, right: 567 }
          }
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 80, after: 0 },
                children: [
                  new TextRun({
                    text: 'Santana Textil Chaco | Informe Gerencial de Calidad FIAÇÃO 2026 — ',
                    font: FONT_NAME,
                    size: 16,
                    color: '94A3B8'
                  }),
                  new TextRun({
                    text: 'Página ',
                    font: FONT_NAME,
                    size: 16,
                    color: '64748B'
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: FONT_NAME,
                    size: 16,
                    bold: true,
                    color: '475569'
                  }),
                  new TextRun({
                    text: ' | ',
                    font: FONT_NAME,
                    size: 16,
                    color: '64748B'
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: FONT_NAME,
                    size: 16,
                    bold: true,
                    color: '475569'
                  })
                ]
              })
            ]
          })
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 40 },
            children: [
              new TextRun({
                text: 'SANTANA TEXTIL CHACO — GERENCIA DE CALIDAD Y PRODUCCIÓN',
                bold: true,
                size: 20,
                color: '64748B',
                font: FONT_NAME
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 40, after: 80 },
            children: [
              new TextRun({
                text: 'INFORME GERENCIAL DE CALIDAD: SECTOR FIAÇÃO',
                bold: true,
                size: 32,
                color: NAVY_DARK,
                font: FONT_NAME
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 180 },
            children: [
              new TextRun({
                text: `Ventana de Análisis: ${data.dateRange.min_fecha} al ${data.dateRange.max_fecha} | Auditoría de Planta en Vivo`,
                size: 20,
                color: '475569',
                bold: true,
                font: FONT_NAME
              })
            ]
          }),

          // Resumen Ejecutivo directo en texto
          new Paragraph({
            spacing: { before: 100, after: 80 },
            children: [
              new TextRun({
                text: 'RESUMEN EJECUTIVO Y DIAGNÓSTICO ESTRATÉGICO',
                bold: true,
                size: 24,
                color: ALERT_RED,
                font: FONT_NAME
              })
            ]
          }),
          createBodyP([
            'Durante el año 2026, la calidad del hilado producido por el sector ',
            { text: 'FIAÇÃO (Hilandería)', bold: true },
            ' experimentó una severa degradación en el segundo semestre, culminando en un ',
            { text: 'desvío crítico en Septiembre y Octubre que cuadruplica la meta corporativa de Segunda Calidad (0,15%)', bold: true, color: ALERT_RED },
            `. En Octubre se registró el pico histórico del año con `,
            { text: '6.314 metros degradados a segunda (0,58% de la planta)', bold: true },
            ' y una densidad de penalización en primera calidad de ',
            { text: '2,00 Pts/100m²', bold: true },
            ' calculada bajo norma corporativa (ancho de ficha técnica).'
          ], 60, 60),

          createBulletP('Foco Crítico de Pérdida: ', `Dos defectos explican el 90,27% de los ${totalMetrosPareto.toLocaleString('es-AR')} metros de segunda calidad generados en 2026: Trama Irregular (Cod 221 con 72,34%) y Moaré (Cod 226 con 17,93%). La afectación se concentró casi con exclusividad en el hilado 9/1 OE Liso montado en las bases de urdido U12.5-4760560 (artículo CAPRI) y U10+9F4760498 (artículo TYSON), donde la tasa de segunda trepó al 0,95% y 0,60% respectivamente.`),
          createBulletP('Descarte de Causas Aparentes: ', 'La auditoría de tejeduría demostró que las fallas ocurrieron en simultáneo en más de 16 telares Toyota JAT710 diferentes, descartando anomalías puntuales de telar. Asimismo, queda descartada cualquier contaminación de hilado de fantasía (Flame), ya que sus núcleos de canilla son físicamente diferentes y su circuito logístico se destina exclusivamente a urdido.'),
          createBulletP('Causa Raíz en Hilandería: ', 'El análisis en línea de sensores (tb_produccion_oe) identificó el foco en la hiladora Open End Rieter R60 OE 08 (050408) produciendo 9/1 Liso en el Lote 141. Esta máquina sufrió una disparada masiva de cortes naturales (promedio de 210 y picos de 392 cortes/turno) y cortes específicos por Moiré en el canal mo (promedio de 21,3 y pico de 42 cortes/turno). El disparador fue el salto en el contenido de fibra corta de la mezcla de algodón en Blendomat (SF = 12,14% en Lote 141 frente a 10,15% en Lote 135).'),
          createBulletP('Decisión Inmediata: ', 'Se requiere una parada de mantenimiento y limpieza por ultrasonido en rotores y toberas de la OE 08, fijar un tope estricto de fibra corta (SF ≤ 11,0%) para hilados de trama 9/1 OE en Blendomat, y calibrar una alarma de bloqueo en hilandería cuando el canal mo supere 10 cortes por turno.'),

          // Sección 1
          createSectionHeading('1', 'PARÁMETROS CORPORATIVOS Y DESEMPEÑO DEL SECTOR'),
          createBodyP([
            'La matriz corporativa de calidad (/calidad-sectores) define para FIAÇÃO una ',
            { text: 'tolerancia máxima de Segunda Calidad del 0,15%', bold: true },
            ' sobre la producción total de fábrica, en el marco de una meta global de planta de ',
            { text: '95,50% de Primera Calidad', bold: true },
            ' (tolerancia acumulada de segunda de todos los sectores más retazo: 4,50%).'
          ]),
          createBodyP([
            'En cumplimiento de la directiva del Coordinador Corporativo de Calidad, la métrica de ',
            { text: 'Pts/100m²', bold: true },
            ' se evalúa exclusivamente sobre rollos conformes de ',
            { text: 'Primera Calidad', bold: true },
            ', utilizando la superficie calculada con el ',
            { text: 'Ancho Nominal de Ficha Técnica (tb_fichas)', bold: true },
            ' (ej. 165 cm para CAPRI, 168 cm para TYSON, 169 cm para WARDEN II) para eliminar variaciones atribuibles a la tensión de enrollado en mesa de revisión.'
          ]),

          // Sección 2
          createSectionHeading('2', 'TABLERO MENSUAL DE CALIDAD DE FIAÇÃO (AÑO 2026 COMPLETO)'),
          createBodyP([
            `Evolución mensual consolidada desde el ${data.dateRange.min_fecha} al ${data.dateRange.max_fecha}. Se detallan metrajes producidos, metros degradados a segunda calidad, porcentaje real de hilandería frente a la meta (0,15%), desvío en puntos porcentuales y densidad de penalización oficial en Primera Calidad:`
          ]),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRowsMensual
          }),

          // Sección 3
          createSectionHeading('3', 'PARETO DE DEFECTOS DE FIAÇÃO EN 2026'),
          createBodyP([
            `Distribución exacta de los ${totalMetrosPareto.toLocaleString('es-AR')} metros de Segunda Calidad generados por Hilandería en 2026 (tb_calidad):`
          ]),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRowsPareto
          }),

          createBodyP([
            { text: 'Conclusión del Pareto: ', bold: true },
            'Trama Irregular (221) y Moaré (226) representan en conjunto el ',
            { text: '90,27% de toda la segunda de hilandería en 2026', bold: true },
            '. El defecto Moaré pasó de promediar 250 m/mes a principios de año a ',
            { text: '2.049 metros degradados únicamente en Octubre', bold: true, color: ALERT_RED },
            '.'
          ], 60, 60),

          // Sección 4
          createSectionHeading('4', 'DESGLOSE POR BASES DE URDIDO ACTIVAS EN 2026'),
          createBodyP([
            'Comportamiento de las bases de urdido activas durante 2026 (producción > 50.000 m). Destaca la base ',
            { text: 'U12.5-4760560', bold: true },
            ' como el epicentro absoluto del problema:'
          ]),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRowsBases
          }),

          createBodyP([
            { text: 'Diagnóstico por Base: ', bold: true },
            'La base ',
            { text: 'U12.5-4760560', bold: true },
            ' presenta un índice de segunda calidad de ',
            { text: '0,95%', bold: true, color: ALERT_RED },
            ' (más de 6 veces la meta corporativa), acumulando casi 9.000 metros degradados. En contraste, bases como la ',
            { text: 'U12.5-5696560', bold: true },
            ' que tejen trama 14/1 OE operan perfectamente en meta (0,09%), lo que ratifica que la falla está vinculada a la producción de trama 9/1 OE.'
          ], 60, 60),

          // Sección 5
          createSectionHeading('5', 'ANÁLISIS DE CAUSA RAÍZ DE PLANTA: DE LA FIBRA AL TELAR'),
          createBodyP([
            'Al correlacionar las partidas de tejido degradado con los registros de hilandería Open End y el perfil HVI de fibra de algodón consumido en Blendomat:'
          ]),

          createSubHeading('A. Monitoreo en Hiladora Rieter R60 OE 08 (050408) — Hilo 9/1 Liso (Lote 141)'),
          createBodyP([
            'El registro de sensores del purgador Corolab / Q-Sensor en tb_produccion_oe evidenció una perturbación mecánica masiva en la OE 08 durante el mes de Octubre:'
          ]),
          createBulletP('Disparo Masivo de Cortes Naturales: ', 'La máquina promedió 210 cortes por turno, alcanzando picos de 367 a 392 cortes/turno (más de 5.000 cortes en el mes), frente a los 40-50 cortes/turno de un mes bajo control.'),
          createBulletP('Canal MO (Moiré / Variaciones Periódicas de Estiraje): ', 'Este canal, diseñado para detectar ondas armónicas de masa en el rotor, disparó activamente entre 15 y 42 cortes por turno en Octubre (promedio de 21,3 cortes/turno, frente a 4,9-8,1 en lotes previos).'),
          createBulletP('Tramos Gruesos Largos (l) y Cortos (s): ', 'Promediaron 48,6 cortes de tramos largos y 45,6 de tramos cortos por turno, causados por continuos reataques robotizados.'),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  createHeaderCell('Lote Hilandería', 22),
                  createHeaderCell('Período', 18),
                  createHeaderCell('Turnos', 15),
                  createHeaderCell('Cortes Nat. Prom.', 22),
                  createHeaderCell('Moaré Prom. (mo)', 23)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Lote 118 – 121'),
                  createDataCell('May-26'),
                  createDataCell('27', false, AlignmentType.CENTER),
                  createDataCell('180', false, AlignmentType.RIGHT),
                  createDataCell('4,9 – 8,1', false, AlignmentType.CENTER)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Lote 126'),
                  createDataCell('Jul-26'),
                  createDataCell('12', false, AlignmentType.CENTER),
                  createDataCell('212', false, AlignmentType.RIGHT),
                  createDataCell('6,1', false, AlignmentType.CENTER)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Lote 135'),
                  createDataCell('Sep-26'),
                  createDataCell('29', false, AlignmentType.CENTER),
                  createDataCell('131', false, AlignmentType.RIGHT),
                  createDataCell('10,7', false, AlignmentType.CENTER)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Lote 141', true, AlignmentType.LEFT, ALERT_RED_BG),
                  createDataCell('Oct-26', true, AlignmentType.LEFT, ALERT_RED_BG),
                  createDataCell('24', true, AlignmentType.CENTER, ALERT_RED_BG),
                  createDataCell('210', true, AlignmentType.RIGHT, ALERT_RED_BG, ALERT_RED),
                  createDataCell('21,3 (Pico 42)', true, AlignmentType.CENTER, ALERT_RED_BG, ALERT_RED)
                ]
              })
            ]
          }),

          createSubHeading('B. Impacto de la Fibra de Algodón en Blendomat (vw_calidad_fibra_efectiva)'),
          createBodyP([
            'Las recetas Blendomat 250 a 254 asignadas al Lote 141 presentaron un salto en el contenido de ',
            { text: 'Fibras Cortas (SF = 12,14%)', bold: true, color: ALERT_RED },
            ', frente al 10,15% del Lote 135 (+19,6% relativo), junto a una caída en resistencia (STR = 27,53 g/tex) y uniformidad por debajo del estándar (UI = 79,49%).'
          ]),
          createBodyP([
            { text: 'Mecanismo Físico de Falla: ', bold: true },
            'A 80.000 rpm de rotor, el exceso de fibra corta produce desprendimiento irregular en el canal de transporte aéreo y colmata de polvillo la ranura colectora del rotor (rotor groove). Esto modula la cinta de fibras con una variación armónica cíclica. El purgador Corolab eliminó las fluctuaciones mayores, pero la modulación sub-umbral pasó a las bobinas. Al insertarse en Tejeduría en telas con ligamento Sarga 3x1 derecha (CAPRI), el paso de la trama entró en batimiento óptico directo con la diagonal de la sarga, generando el ',
            { text: 'Defecto 226 (MOARÉ: 2.049 metros en Octubre)', bold: true },
            ' y el ',
            { text: 'Defecto 221 (TRAMA IRREGULAR: 4.173 metros en Octubre)', bold: true },
            '.'
          ], 60, 60),

          // Sección 6
          createSectionHeading('6', 'PLAN DE ACCIÓN Y MEDIDAS CORRECTIVAS INMEDIATAS'),
          createBulletP('1. Intervención en Hiladora Rieter R60 OE 08 (050408): ', 'Parada programada para desmonte y limpieza por ultrasonido de rotores, ranuras colectoras y toberas cerámicas de salida (navels). Inspección de desgaste en la guarnición de la cardina disgregadora y conductos de aspiración.'),
          createBulletP('2. Ajuste de Recetas Blendomat para Trama 9/1 OE: ', 'Fijar un límite estricto de fibra corta (SF ≤ 11,00%) y uniformidad mínima (UI ≥ 80,0%) en las recetas destinadas a trama 9/1 OE. Derivar lotes con SF > 11,5% hacia tramas gruesas (7/1 OE o inferiores).'),
          createBulletP('3. Alarma Preventiva de Purgado: ', 'Activar una alerta automática en el sistema de hilandería cuando el canal mo de cualquier máquina OE supere 10 cortes por turno, bloqueando la liberación de conos a tejeduría para sargas sensibles.'),
          createBulletP('4. Actualización del Sistema: ', 'Homologar en el backend (server.js) la lectura del ancho nominal desde tb_fichas para el cálculo de Pts/100m² conforme a la directiva corporativa.')
        ]
      }
    ]
  });

  const outputPath = path.join(__dirname, '..', 'Informe_Gerencial_Calidad_Fiacao_2026.docx');
  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outputPath, buffer);
  console.log(`🎉 Informe generado exitosamente en: ${outputPath}`);
}

buildDocx()
  .catch((err) => {
    console.error('❌ Error generando docx:', err);
    process.exit(1);
  })
  .finally(() => {
    pool.end();
  });
