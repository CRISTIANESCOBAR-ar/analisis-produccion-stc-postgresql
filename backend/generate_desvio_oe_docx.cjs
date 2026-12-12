const fs = require('fs');
const path = require('path');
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
  ShadingType
} = require('docx');

// Colors
const NAVY = '1E3A8A';
const NAVY_LIGHT = '2563EB';
const GRAY_BG = 'F8FAFC';
const GRAY_ALT = 'F1F5F9';
const BORDER_COLOR = 'CBD5E1';
const ALERT_ORANGE = 'B45309';
const ALERT_ORANGE_BG = 'FEF3C7';
const ALERT_RED = '991B1B';
const SUCCESS_GREEN = '15803D';
const SUCCESS_BG = 'DCFCE7';

const tableBorder = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR }
};

function createHeaderCell(text, widthPct = null) {
  return new TableCell({
    borders: tableBorder,
    width: widthPct ? { size: widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: { type: ShadingType.CLEAR, fill: NAVY },
    margins: { top: 120, bottom: 120, left: 120, right: 120 },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text,
            bold: true,
            color: 'FFFFFF',
            size: 18,
            font: 'Calibri'
          })
        ]
      })
    ]
  });
}

function createDataCell(text, isBold = false, align = AlignmentType.LEFT, bg = null, color = '000000', fontSize = 18) {
  return new TableCell({
    borders: tableBorder,
    shading: bg ? { type: ShadingType.CLEAR, fill: bg } : undefined,
    margins: { top: 90, bottom: 90, left: 110, right: 110 },
    children: [
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text: String(text),
            bold: isBold,
            color: color,
            size: fontSize,
            font: 'Calibri'
          })
        ]
      })
    ]
  });
}

function createSectionHeading(text, level = HeadingLevel.HEADING_1) {
  return new Paragraph({
    heading: level,
    spacing: { before: 280, after: 120 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: level === HeadingLevel.HEADING_1 ? 26 : 22,
        color: NAVY,
        font: 'Calibri'
      })
    ]
  });
}

function createCallout(title, body, bg = ALERT_ORANGE_BG, borderCol = ALERT_ORANGE, textCol = '78350F') {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: {
              top: { style: BorderStyle.SINGLE, size: 6, color: borderCol },
              bottom: { style: BorderStyle.SINGLE, size: 6, color: borderCol },
              left: { style: BorderStyle.SINGLE, size: 18, color: borderCol },
              right: { style: BorderStyle.SINGLE, size: 6, color: borderCol }
            },
            shading: { type: ShadingType.CLEAR, fill: bg },
            margins: { top: 120, bottom: 120, left: 160, right: 160 },
            children: [
              new Paragraph({
                spacing: { before: 30, after: 40 },
                children: [
                  new TextRun({
                    text: title + ' ',
                    bold: true,
                    size: 18,
                    color: borderCol,
                    font: 'Calibri'
                  }),
                  new TextRun({
                    text: body,
                    size: 18,
                    color: textCol,
                    font: 'Calibri'
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  });
}

async function buildReport() {
  const dataPath = 'C:/Users/crist/.gemini/antigravity/brain/3f9e1747-83d9-4e91-bf92-60e3a6fcac8e/scratch/final_figures_utf8.json';
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

  const children = [];

  // ==========================================
  // PORTADA / TÍTULO PRINCIPAL
  // ==========================================
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 100 },
      children: [
        new TextRun({
          text: 'INFORME DE CONTROL Y DESVÍO DE TÍTULO OPEN END',
          bold: true,
          size: 30,
          color: NAVY,
          font: 'Calibri'
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 180 },
      children: [
        new TextRun({
          text: 'Auditoría Real de Producción y Laboratorio Uster (01/01/2026 al 31/10/2026) | Filial 05',
          italics: true,
          size: 20,
          color: '475569',
          font: 'Calibri'
        })
      ]
    })
  );

  // Metadata Card
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            createDataCell('Sector: Hilandería Open End (Máquinas 03, 07, 08, 09, 10)', true, AlignmentType.LEFT, GRAY_ALT),
            createDataCell('Período: 01/01/2026 al 31/10/2026 (10 meses cerrados)', true, AlignmentType.RIGHT, GRAY_ALT)
          ]
        }),
        new TableRow({
          children: [
            createDataCell('Fuentes: tb_produccion_oe + tb_uster_par / tb_uster_tbl', false, AlignmentType.LEFT, GRAY_BG),
            createDataCell('Tolerancia de Título: ±1,5 % inclusive', true, AlignmentType.RIGHT, GRAY_BG, NAVY_LIGHT)
          ]
        }),
        new TableRow({
          children: [
            createDataCell('Clave de Unión: Fecha + Máquina + Ne Nominal + Condición Normal/F', false, AlignmentType.LEFT, GRAY_ALT),
            createDataCell('Cobertura Global: 97,46 % de los kilos informados', true, AlignmentType.RIGHT, GRAY_ALT, SUCCESS_GREEN)
          ]
        })
      ]
    }),
    new Paragraph({ spacing: { before: 140, after: 60 } })
  );

  // ==========================================
  // CONCLUSIÓN EJECUTIVA
  // ==========================================
  children.push(createSectionHeading('Conclusión Ejecutiva'));
  children.push(
    new Paragraph({
      spacing: { before: 60, after: 80 },
      children: [
        new TextRun({
          text: 'Durante el período de diez meses transcurrido entre el 01/01/2026 y el 31/10/2026, la hilandería Open End informó una producción acumulada de ',
          size: 19,
          font: 'Calibri'
        }),
        new TextRun({
          text: '5.091.317 kg',
          bold: true,
          size: 19,
          font: 'Calibri'
        }),
        new TextRun({
          text: ', calculada teóricamente a partir de la longitud producida y los títulos nominales (no pesada en báscula). Se analizaron con ensayos de laboratorio compatibles ',
          size: 19,
          font: 'Calibri'
        }),
        new TextRun({
          text: '4.961.922 kg (97,46 % de cobertura)',
          bold: true,
          size: 19,
          font: 'Calibri'
        }),
        new TextRun({
          text: ', quedando excluidos 129.395 kg por falta de ensayo o discrepancia técnica.',
          size: 19,
          font: 'Calibri'
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 40, after: 80 },
      children: [
        new TextRun({
          text: 'El desvío total acumulado estimado en masa es de ',
          size: 19,
          font: 'Calibri'
        }),
        new TextRun({
          text: '−24.317 kg (−0,48 % sobre la producción informada total)',
          bold: true,
          color: ALERT_RED,
          size: 19,
          font: 'Calibri'
        }),
        new TextRun({
          text: '. Este valor refleja que el parque de máquinas operó, en promedio ponderado global, hacia el lado más fino del título (+0,49 % en Ne). Dado que los kilos informados se derivan inversamente del título nominal, un hilo más fino implica menor masa real depositada por unidad de longitud.',
          size: 19,
          font: 'Calibri'
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 40, after: 120 },
      children: [
        new TextRun({
          text: 'Concentración del desvío: ',
          bold: true,
          size: 19,
          font: 'Calibri'
        }),
        new TextRun({
          text: 'Tres combinaciones explican el 94,6 % de la diferencia de masa observada: Ne 7 en Máquina 09 (−8.758 kg), Ne 12.5 en Máquina 03 (−7.788 kg) y Ne 10 en Máquina 10 (−6.473 kg). Por el contrario, el hilo fantasía Ne 10F en Máquina 07 operó hacia el lado más grueso (−0,86 % en Ne, +1.538 kg estimados).',
          size: 19,
          font: 'Calibri'
        })
      ]
    })
  );

  // Callout: Signos y Salvedad de Extrapolación
  children.push(
    createCallout(
      '📌 REGLA DE SIGNOS Y LÍMITES MATERIALES:',
      '1. Signo positivo en Ne (+%) significa hilo más fino (mayor metraje por libra). Signo negativo en kg (− kg) significa menor masa real estimada que la informada.\n2. Estos valores son estimaciones diarias basadas en títulos medidos; no demuestran una pesada física ni un ahorro atribuible causalmente al software.\n3. No extrapolar este −0,48 % al balance general de algodón: el desvío de −0,54 % auditado anteriormente pertenece exclusivamente al balance de fibra de octubre y requiere inventarios y consumos netos de todo el año.'
    ),
    new Paragraph({ spacing: { before: 140, after: 60 } })
  );

  // ==========================================
  // SECCIÓN 1: TABLA MENSUAL
  // ==========================================
  children.push(createSectionHeading('1. Evolución Mensual de Producción y Desvío'));
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 100 },
      children: [
        new TextRun({
          text: 'Detalle mes a mes de kilos informados, kilos con ensayo compatible, porcentaje de cobertura y desvío estimado en masa:',
          size: 18,
          font: 'Calibri'
        })
      ]
    })
  );

  const table1Rows = [
    new TableRow({
      children: [
        createHeaderCell('Mes', 18),
        createHeaderCell('Prod. informada (kg)', 21),
        createHeaderCell('Kg analizados', 21),
        createHeaderCell('Cobertura %', 16),
        createHeaderCell('Desvío est. (kg)', 24)
      ]
    })
  ];

  data.monthlyData.forEach((m, idx) => {
    const bg = idx % 2 === 1 ? GRAY_ALT : null;
    table1Rows.push(
      new TableRow({
        children: [
          createDataCell(m.mesNombre, false, AlignmentType.LEFT, bg),
          createDataCell(Math.round(m.prodInfKg).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg),
          createDataCell(Math.round(m.kgAnalizados).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg),
          createDataCell(m.coberturaPct.toFixed(2) + ' %', false, AlignmentType.RIGHT, bg),
          createDataCell(Math.round(m.desvioKg).toLocaleString('es-AR') + ' kg (' + (m.desvioKgPct >= 0 ? '+' : '') + m.desvioKgPct.toFixed(2) + ' %)', false, AlignmentType.RIGHT, bg, m.desvioKg < 0 ? ALERT_RED : SUCCESS_GREEN)
        ]
      })
    );
  });

  // Total Row
  table1Rows.push(
    new TableRow({
      children: [
        createDataCell('Total Acumulado', true, AlignmentType.LEFT, 'E2E8F0'),
        createDataCell(Math.round(data.totals.totProdInf).toLocaleString('es-AR'), true, AlignmentType.RIGHT, 'E2E8F0'),
        createDataCell(Math.round(data.totals.totKgAnalizados).toLocaleString('es-AR'), true, AlignmentType.RIGHT, 'E2E8F0'),
        createDataCell(data.totals.totCoberturaPct.toFixed(2) + ' %', true, AlignmentType.RIGHT, 'E2E8F0'),
        createDataCell(Math.round(data.totals.totDesvioKg).toLocaleString('es-AR') + ' kg (' + (data.totals.totDesvioKgPct >= 0 ? '+' : '') + data.totals.totDesvioKgPct.toFixed(2) + ' %)', true, AlignmentType.RIGHT, 'E2E8F0', ALERT_RED)
      ]
    })
  );

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: table1Rows
    }),
    new Paragraph({ spacing: { before: 180, after: 60 } })
  );

  // ==========================================
  // SECCIÓN 2: TABLA ACUMULADA POR TÍTULO
  // ==========================================
  children.push(createSectionHeading('2. Consolidación Acumulada por Título'));
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 100 },
      children: [
        new TextRun({
          text: 'Desagregación por título nominal con separación estricta de hilos normales y de fantasía (Flame, sufijo F):',
          size: 18,
          font: 'Calibri'
        })
      ]
    })
  );

  const table2Rows = [
    new TableRow({
      children: [
        createHeaderCell('Título nominal Ne', 18),
        createHeaderCell('Prod. informada (kg)', 20),
        createHeaderCell('Kg analizados', 20),
        createHeaderCell('Cobertura %', 14),
        createHeaderCell('Desvío Ne %', 14),
        createHeaderCell('Desvío est. (kg)', 14)
      ]
    })
  ];

  data.titleData.forEach((t, idx) => {
    const bg = idx % 2 === 1 ? GRAY_ALT : null;
    table2Rows.push(
      new TableRow({
        children: [
          createDataCell(t.titleLabel, true, AlignmentType.LEFT, bg),
          createDataCell(Math.round(t.prodInfKg).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg),
          createDataCell(Math.round(t.kgAnalizados).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg),
          createDataCell(t.coberturaPct.toFixed(2) + ' %', false, AlignmentType.RIGHT, bg),
          createDataCell((t.desvioNePond >= 0 ? '+' : '') + t.desvioNePond.toFixed(2) + ' %', true, AlignmentType.RIGHT, bg, t.desvioNePond >= 0 ? NAVY_LIGHT : ALERT_ORANGE),
          createDataCell(Math.round(t.desvioKg).toLocaleString('es-AR') + ' kg', false, AlignmentType.RIGHT, bg, t.desvioKg < 0 ? ALERT_RED : SUCCESS_GREEN)
        ]
      })
    );
  });

  table2Rows.push(
    new TableRow({
      children: [
        createDataCell('Total Acumulado', true, AlignmentType.LEFT, 'E2E8F0'),
        createDataCell(Math.round(data.totals.totProdInf).toLocaleString('es-AR'), true, AlignmentType.RIGHT, 'E2E8F0'),
        createDataCell(Math.round(data.totals.totKgAnalizados).toLocaleString('es-AR'), true, AlignmentType.RIGHT, 'E2E8F0'),
        createDataCell(data.totals.totCoberturaPct.toFixed(2) + ' %', true, AlignmentType.RIGHT, 'E2E8F0'),
        createDataCell('+0,49 %', true, AlignmentType.RIGHT, 'E2E8F0', NAVY_LIGHT),
        createDataCell(Math.round(data.totals.totDesvioKg).toLocaleString('es-AR') + ' kg', true, AlignmentType.RIGHT, 'E2E8F0', ALERT_RED)
      ]
    })
  );

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: table2Rows
    }),
    new Paragraph({ spacing: { before: 180, after: 60 } })
  );

  // ==========================================
  // SECCIÓN 3: TABLA POR TÍTULO Y MÁQUINA
  // ==========================================
  children.push(createSectionHeading('3. Consolidación Acumulada por Título y Máquina'));
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 100 },
      children: [
        new TextRun({
          text: 'Comportamiento de cada combinación máquina-título frente al límite de tolerancia de título de ±1,5 % inclusive:',
          size: 18,
          font: 'Calibri'
        })
      ]
    })
  );

  const table3Rows = [
    new TableRow({
      children: [
        createHeaderCell('Ne', 8),
        createHeaderCell('Máquina', 26),
        createHeaderCell('Prod. inf. (kg)', 17),
        createHeaderCell('Kg analizados', 17),
        createHeaderCell('Cob. %', 10),
        createHeaderCell('Desv. Ne %', 11),
        createHeaderCell('Desvío kg', 11)
      ]
    })
  ];

  data.tmList.forEach((tm, idx) => {
    const bg = idx % 2 === 1 ? GRAY_ALT : null;
    table3Rows.push(
      new TableRow({
        children: [
          createDataCell(tm.titleLabel, true, AlignmentType.LEFT, bg, '000000', 16),
          createDataCell(`${tm.maquinaCode} (${tm.nomeMaquina})`, false, AlignmentType.LEFT, bg, '000000', 16),
          createDataCell(Math.round(tm.prodInfKg).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg, '000000', 16),
          createDataCell(Math.round(tm.kgAnalizados).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg, '000000', 16),
          createDataCell(tm.coberturaPct.toFixed(1) + '%', false, AlignmentType.RIGHT, bg, '000000', 16),
          createDataCell((tm.desvioNePond >= 0 ? '+' : '') + tm.desvioNePond.toFixed(2) + '%', true, AlignmentType.RIGHT, bg, tm.desvioNePond >= 0 ? NAVY_LIGHT : ALERT_ORANGE, 16),
          createDataCell(Math.round(tm.desvioKg).toLocaleString('es-AR'), false, AlignmentType.RIGHT, bg, tm.desvioKg < 0 ? ALERT_RED : SUCCESS_GREEN, 16)
        ]
      })
    );
  });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: table3Rows
    }),
    new Paragraph({ spacing: { before: 180, after: 60 } })
  );

  // ==========================================
  // SECCIÓN 4: EXCLUSIONES Y DISCREPANCIAS
  // ==========================================
  children.push(createSectionHeading('4. Resumen de Exclusiones y Discrepancias Técnicas'));
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 80 },
      children: [
        new TextRun({
          text: 'Para asegurar la integridad analítica, se respetó estrictamente la regla de no imputar desvíos a registros sin ensayo compatible ni trasladar mediciones de otras fechas. El volumen no analizado (129.395 kg) se distribuye en las siguientes categorías:',
          size: 18,
          font: 'Calibri'
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 40, after: 40 },
      children: [
        new TextRun({ text: '• Ausencia de ensayo en la fecha: ', bold: true, size: 18, font: 'Calibri' }),
        new TextRun({ text: '58 combinaciones diarias (106.498 kg). Jornadas operativas en las que el laboratorio no ensayó la máquina.', size: 18, font: 'Calibri' })
      ]
    }),
    new Paragraph({
      spacing: { before: 20, after: 40 },
      children: [
        new TextRun({ text: '• Ensayo de otro título nominal: ', bold: true, size: 18, font: 'Calibri' }),
        new TextRun({ text: '20 combinaciones diarias (19.009 kg). Típicas jornadas de transición o cambio de partida donde se ensayó el título anterior/posterior.', size: 18, font: 'Calibri' })
      ]
    }),
    new Paragraph({
      spacing: { before: 20, after: 40 },
      children: [
        new TextRun({ text: '• Ensayo de igual Ne pero distinta condición Normal/Fantasía: ', bold: true, size: 18, font: 'Calibri' }),
        new TextRun({ text: '6 combinaciones diarias (3.888 kg). Producción normal con ensayo Flame o viceversa (por ejemplo, Ne 10 Liso con ensayo de Flame 10F).', size: 18, font: 'Calibri' })
      ]
    }),
    new Paragraph({
      spacing: { before: 20, after: 120 },
      children: [
        new TextRun({ text: '• Registros sin producción física: ', bold: true, size: 18, font: 'Calibri' }),
        new TextRun({ text: '194 turnos en la base con 0,00 kg informados (máquinas paradas).', size: 18, font: 'Calibri' })
      ]
    })
  );

  // Discrepancies Table (26 items)
  children.push(
    new Paragraph({
      spacing: { before: 80, after: 80 },
      children: [
        new TextRun({
          text: 'Tabla de Discrepancias de Título o Condición Normal/F:',
          bold: true,
          size: 19,
          color: NAVY,
          font: 'Calibri'
        })
      ]
    })
  );

  const discRows = [
    new TableRow({
      children: [
        createHeaderCell('Fecha', 14),
        createHeaderCell('Máquina', 16),
        createHeaderCell('Hilo producido', 20),
        createHeaderCell('Kg sin asoc.', 14),
        createHeaderCell('Ensayo disponible', 16),
        createHeaderCell('Observación técnica', 20)
      ]
    })
  ];

  const discList = data.categorizedUnmatched.filter(u => u.category.includes('otro título') || u.category.includes('condición'));
  discList.forEach((d, idx) => {
    const bg = idx % 2 === 1 ? GRAY_ALT : null;
    discRows.push(
      new TableRow({
        children: [
          createDataCell(d.fecha, false, AlignmentType.LEFT, bg, '000000', 15),
          createDataCell(d.maquinaCode, false, AlignmentType.LEFT, bg, '000000', 15),
          createDataCell(d.titleLabel, true, AlignmentType.LEFT, bg, '000000', 15),
          createDataCell(Math.round(d.kgSinAsoc).toLocaleString('es-AR') + ' kg', false, AlignmentType.RIGHT, bg, '000000', 15),
          createDataCell(d.ensayosDisp, false, AlignmentType.LEFT, bg, '000000', 15),
          createDataCell(d.obs, false, AlignmentType.LEFT, bg, '475569', 15)
        ]
      })
    );
  });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: discRows
    }),
    new Paragraph({ spacing: { before: 180, after: 60 } })
  );

  // ==========================================
  // SECCIÓN 5: DESVÍOS DIARIOS
  // ==========================================
  children.push(createSectionHeading('5. Análisis de Variabilidad Diaria (Ocultamiento por Promedio)'));
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 80 },
      children: [
        new TextRun({
          text: 'Un hallazgo de especial relevancia técnica es que, si bien la totalidad de las máquinas y títulos analizados se encuentran dentro del rango de tolerancia en sus promedios acumulados, ',
          size: 18,
          font: 'Calibri'
        }),
        new TextRun({
          text: '106 combinaciones diarias de 1.023 analizadas (10,36 %) operaron fuera de la tolerancia de ±1,5 %',
          bold: true,
          color: ALERT_RED,
          size: 18,
          font: 'Calibri'
        }),
        new TextRun({
          text: ', con dispersiones individuales que oscilaron entre −3,82 % y +3,34 %.',
          size: 18,
          font: 'Calibri'
        })
      ]
    })
  );

  const topDailyRows = [
    new TableRow({
      children: [
        createHeaderCell('Fecha', 14),
        createHeaderCell('Máquina', 16),
        createHeaderCell('Título', 12),
        createHeaderCell('Ne Nom.', 12),
        createHeaderCell('Ne Lab.', 12),
        createHeaderCell('Desvío %', 14),
        createHeaderCell('Prod. inf. (kg)', 20)
      ]
    })
  ];

  data.outOfTolSummary.topCases.forEach((c, idx) => {
    const bg = idx % 2 === 1 ? GRAY_ALT : null;
    topDailyRows.push(
      new TableRow({
        children: [
          createDataCell(c.fecha, false, AlignmentType.LEFT, bg),
          createDataCell(`${c.maquinaCode} (M0${c.maqNum})`, false, AlignmentType.LEFT, bg),
          createDataCell(c.titleLabel, true, AlignmentType.LEFT, bg),
          createDataCell(c.neNom.toFixed(1), false, AlignmentType.RIGHT, bg),
          createDataCell(c.neLab.toFixed(3), false, AlignmentType.RIGHT, bg),
          createDataCell((c.desvioPct >= 0 ? '+' : '') + c.desvioPct.toFixed(2) + ' %', true, AlignmentType.RIGHT, bg, ALERT_RED),
          createDataCell(Math.round(c.kgInf).toLocaleString('es-AR') + ' kg', false, AlignmentType.RIGHT, bg)
        ]
      })
    );
  });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: topDailyRows
    }),
    new Paragraph({ spacing: { before: 180, after: 80 } }),
    createCallout(
      '⚠️ OBSERVACIÓN SOBRE CONTROL DE PROCESO:',
      'El hecho de que el promedio mensual o acumulado permanezca dentro de tolerancia enmascara jornadas donde el hilo experimentó fluctuaciones significativas de título. Estas oscilaciones pueden impactar directamente en la uniformidad del tejido y en el rendimiento de tintura en cuerda o manta, por lo que se recomienda monitorear alertas basadas en desvíos diarios por turno y no exclusivamente en cierres contables mensuales.'
    )
  );

  // Document Assembly
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1200, bottom: 1200, left: 1200, right: 1200 }
          }
        },
        children
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  const outPathRoot = path.resolve('..', 'Informe_Desvio_Titulo_Open_End_2026.docx');
  const outPathBackend = path.resolve('Informe_Desvio_Titulo_Open_End_2026.docx');

  fs.writeFileSync(outPathRoot, buffer);
  fs.writeFileSync(outPathBackend, buffer);

  console.log('DOCX generado exitosamente en:');
  console.log('1.', outPathRoot);
  console.log('2.', outPathBackend);
}

buildReport().catch(err => {
  console.error('Error generando DOCX:', err);
  process.exit(1);
});

