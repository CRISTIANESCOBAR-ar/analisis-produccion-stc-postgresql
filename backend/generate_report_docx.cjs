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

const NAVY = '1E3A8A';
const GRAY_BG = 'F8FAFC';
const BORDER_COLOR = 'CBD5E1';
const ALERT_ORANGE = 'B45309';
const ALERT_RED = '991B1B';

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
    margins: { top: 120, bottom: 120, left: 140, right: 140 },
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

function createDataCell(text, isBold = false, align = AlignmentType.LEFT, bg = null, color = '000000') {
  return new TableCell({
    borders: tableBorder,
    shading: bg ? { type: ShadingType.CLEAR, fill: bg } : undefined,
    margins: { top: 100, bottom: 100, left: 120, right: 120 },
    children: [
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text,
            bold: isBold,
            color: color,
            size: 18,
            font: 'Calibri'
          })
        ]
      })
    ]
  });
}

async function generateDocx() {
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 }
          }
        },
        children: [
          // TÍTULO PRINCIPAL
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 120 },
            children: [
              new TextRun({
                text: 'INFORME TÉCNICO DE AUDITORÍA TEXTIL',
                bold: true,
                size: 32,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 200 },
            children: [
              new TextRun({
                text: 'Análisis de Causa Raíz en Caída de Tono Índigo (Colorante BANN al 2.2%)\nIntegración HVI (2025–2026), Teñidora Benninger en Manta y Datos de Laboratorio',
                italics: true,
                size: 22,
                color: '334155',
                font: 'Calibri'
              })
            ]
          }),

          // METADATOS
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  createDataCell('Equipo de Teñido: Benninger BEN-INDIGO en Manta (4 Cajas Activas)', true, AlignmentType.LEFT, 'F1F5F9'),
                  createDataCell('Fecha de Emisión: Octubre 2026', true, AlignmentType.RIGHT, 'F1F5F9')
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Sombra Nominal: 2.2% | Colorante: Índigo BANN (Leuco)', false, AlignmentType.LEFT, 'F8FAFC'),
                  createDataCell('Estado: Informe Preliminar con Solicitud de Información', true, AlignmentType.RIGHT, 'F8FAFC', ALERT_ORANGE)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Partidas Comparadas: Rolada 5382 (Lote 54 Patrón) vs Rolada 5645 (Lotes 140/141)', false, AlignmentType.LEFT, 'F1F5F9'),
                  createDataCell('Base de Datos Fibra: tb_calidad_fibra (17.376 fardos Blendomat)', false, AlignmentType.RIGHT, 'F1F5F9')
                ]
              })
            ]
          }),

          // SALVEDAD TÉCNICA INSTITUCIONAL
          new Paragraph({ spacing: { before: 200, after: 80 } }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    borders: tableBorder,
                    shading: { type: ShadingType.CLEAR, fill: 'FEF3C7' },
                    margins: { top: 120, bottom: 120, left: 160, right: 160 },
                    children: [
                      new Paragraph({
                        spacing: { before: 40, after: 40 },
                        children: [
                          new TextRun({
                            text: '⚠️ SALVEDAD TÉCNICA SOBRE DOCUMENTACIÓN DE MÁQUINA:',
                            bold: true,
                            size: 19,
                            color: ALERT_ORANGE,
                            font: 'Calibri'
                          }),
                          new TextRun({
                            text: ' Los diagramas y esquemas de referencia analizados corresponden a los manuales de ingeniería Benninger (edición 2007–2008). Por reformas operativas realizadas a lo largo del tiempo, ciertas funciones auxiliares (como el pre-teñido sulfuroso en caja D100) han sido modificadas o desafectadas. Las deducciones mecánicas de este informe se centran estrictamente en la cinemática de inmersión en las 4 cajas activas, la dosificación y la respuesta óptica ante la fibra.',
                            size: 19,
                            color: '78350F',
                            font: 'Calibri'
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),

          // 1. RESUMEN DE ADELANTO DEL INFORME COMPLETO
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 280, after: 140 },
            children: [
              new TextRun({
                text: '1. Resumen de Adelanto del Informe Completo',
                bold: true,
                size: 26,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            spacing: { before: 60, after: 100 },
            children: [
              new TextRun({
                text: 'El presente informe consolida la investigación técnica sobre la caída de intensidad y profundidad de color en las últimas producciones teñidas en la máquina Benninger en manta (Rolada 5645, lotes 140 y 141) con 2.2% de sombra nominal de índigo BANN, frente al lote de referencia (Rolada 5382, lote 54).',
                size: 20,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            spacing: { before: 60, after: 100 },
            children: [
              new TextRun({
                text: 'El diagnóstico técnico establece la coexistencia de un EFECTO MULTIPLICADOR DOBLE:',
                bold: true,
                size: 20,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '1. Factor de Vulnerabilidad Base (Fibra HVI - Demostrado Empíricamente): ',
                bold: true,
                color: NAVY
              }),
              new TextRun({
                text: 'El análisis de 17.376 fardos de apertura (TIPO_MOV = "MIST") demuestra que los lotes 140/141 sufrieron un colapso del amarillamiento base (+b de 12.61 en el patrón a 8.12 en los nuevos lotes, Δ = -4.49) y un engrosamiento de fibra (MIC 4.34 a 4.63/4.75). El patrón poseía un "bottoming natural" (mezcla Azul + Amarillo = Azul oscuro petróleo); al desaparecer la base amarilla y aumentar el núcleo blanco celular, la fibra requiere significativamente mayor concentración de colorante para lucir visualmente igual.',
                size: 20
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '2. Factor Desencadenante Operativo (Déficit en Baño - Alertado por Laboratorio): ',
                bold: true,
                color: ALERT_RED
              }),
              new TextRun({
                text: 'Las observaciones de Nicole y José (responsables de tintorería y operación) reportan concentraciones de Índigo en baño fuera de parámetros estándar en las últimas partidas. En un sistema de sólo 4 cajas, cuando la fibra ya es ópticamente desfavorable (blanca y gruesa), cualquier caída en los g/L de índigo leuco o desbalance redox en tina provoca una pérdida inmediata e irreversible de tono en el tejido final.',
                size: 20
              })
            ]
          }),

          // 2. GUÍA DE RELEVAMIENTO DE DATOS DE LABORATORIO
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 320, after: 140 },
            children: [
              new TextRun({
                text: '2. Guía para Relevamiento de Datos de Laboratorio (Nicole y José)',
                bold: true,
                size: 26,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            spacing: { before: 40, after: 100 },
            children: [
              new TextRun({
                text: 'Para correlacionar matemáticamente las mediciones fuera de rango con la caída de tono y los lotes HVI, se solicita formalmente al Laboratorio de Tintorería completar la siguiente matriz de datos de control:',
                size: 20,
                font: 'Calibri'
              })
            ]
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  createHeaderCell('Variable de Laboratorio', 26),
                  createHeaderCell('Unidad / Rango Estándar', 22),
                  createHeaderCell('Método de Ensayo', 22),
                  createHeaderCell('Objetivo en el Análisis Causa Raíz', 30)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Concentración de Índigo Leuco', true),
                  createDataCell('g/L (ej. 3.5 – 4.5 g/L)', false, AlignmentType.CENTER),
                  createDataCell('Espectrofotometría / Titulación Redox', false, AlignmentType.CENTER),
                  createDataCell('Verificar el déficit real de colorante en tina en la rolada 5645 vs 5382.')
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Hidrosulfito de Sodio Libre', true),
                  createDataCell('g/L (ej. 15 – 25 g/L)', false, AlignmentType.CENTER),
                  createDataCell('Titulación con Ferricianuro', false, AlignmentType.CENTER),
                  createDataCell('Evaluar si hubo reoxidación prematura del leuco en las cajas.')
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Soda Cáustica Libre (NaOH)', true),
                  createDataCell('g/L (ej. 10 – 16 g/L)', false, AlignmentType.CENTER),
                  createDataCell('Titulación ácido-base (pHmetro)', false, AlignmentType.CENTER),
                  createDataCell('Comprobar la solubilidad y forma iónica del leuco-índigo (mono vs di-sódico).')
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Potencial Redox de Baño', true),
                  createDataCell('mV (ej. -760 a -820 mV)', false, AlignmentType.CENTER),
                  createDataCell('Electrodo Redox calibrado', false, AlignmentType.CENTER),
                  createDataCell('Validar si el sensor en línea D495 coincidía con la lectura real en cubeta.')
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Consumo Total de Índigo BANN', true),
                  createDataCell('kg o L por rolada / g/kg hilo', false, AlignmentType.CENTER),
                  createDataCell('Balanza / Registro cocina', false, AlignmentType.CENTER),
                  createDataCell('Cálculo de masa neta de colorante transferido por metro de urdime.')
                ]
              })
            ]
          }),

          // 3. REQUERIMIENTO TÉCNICO A MANTENIMIENTO
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 320, after: 140 },
            children: [
              new TextRun({
                text: '3. Requerimiento a Mantenimiento: Actualización del Estado de Máquina',
                bold: true,
                size: 26,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            spacing: { before: 40, after: 100 },
            children: [
              new TextRun({
                text: 'Para actualizar la arquitectura de la Benninger en este modelo de análisis y dejar asentada la configuración real para futuras auditorías, se solicita al sector de Mantenimiento / Ingeniería de Planta:',
                size: 20,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '1. P&ID o Esquema de Flujo Actual: ',
                bold: true,
                color: NAVY
              }),
              new TextRun({
                text: 'Diagrama unifilar actualizado que detalle el recorrido de la manta por los compartimentos existentes, identificando la función actual de D100 (si funciona como pre-humectación, lavado o está fuera de servicio) y cuáles son exactamente las 4 cajas de teñido activas (ej. D400, D420, D440, D460).',
                size: 20
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '2. Sistema de Dosificación y Bombas en Servicio: ',
                bold: true,
                color: NAVY
              }),
              new TextRun({
                text: 'Especificación de las bombas de alimentación de BANN y auxiliares (si continúan operando con los cabezales dosificadores originales o fueron sustituidas por bombas de desplazamiento positivo con variador/caudalímetro externo).',
                size: 20
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '3. Calibración y Rutina de Instrumentación: ',
                bold: true,
                color: NAVY
              }),
              new TextRun({
                text: 'Frecuencia de limpieza y calibración de los electrodos de pH y Redox en línea (D495), y confirmación de la fecha de última calibración registrada.',
                size: 20
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: 'Formato de Entrega Solicitado: ',
                bold: true,
                color: NAVY
              }),
              new TextRun({
                text: 'Ficha técnica en formato PDF o Excel con la lista de componentes activos, volumen en litros de las 4 tinas de tintura y presiones neumáticas típicas de foulards (en bar o kN).',
                size: 20
              })
            ]
          }),

          // 4. COMPARATIVA DIRECTA PATRÓN VS NUEVOS LOTES
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 320, after: 140 },
            children: [
              new TextRun({
                text: '4. Comparación de Datos Empíricos: Lote Patrón 54 vs Lotes 140/141',
                bold: true,
                size: 26,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  createHeaderCell('Parámetro HVI / Proceso', 32),
                  createHeaderCell('Lote Patrón 54 (Rol. 5382)', 22),
                  createHeaderCell('Lotes 140 / 141 (Rol. 5645)', 24),
                  createHeaderCell('Variación (Δ) e Impacto Óptico', 22)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('+b (Índice de Amarillamiento)', true),
                  createDataCell('12.61', false, AlignmentType.CENTER),
                  createDataCell('8.12 (8.24 / 7.99)', false, AlignmentType.CENTER),
                  createDataCell('-4.49 (Pérdida fondo amarillo)', true, AlignmentType.CENTER, null, ALERT_ORANGE)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('MIC (Micronaire / Grosor)', true),
                  createDataCell('4.34', false, AlignmentType.CENTER),
                  createDataCell('4.63 (4.75 / 4.51)', false, AlignmentType.CENTER),
                  createDataCell('+0.29 (Fibra más gruesa)', true, AlignmentType.CENTER)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('MAT (Madurez de Pared Celular)', true),
                  createDataCell('0.84', false, AlignmentType.CENTER),
                  createDataCell('0.86', false, AlignmentType.CENTER),
                  createDataCell('+0.02 (Mayor núcleo blanco)', false, AlignmentType.CENTER)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('RD (Reflectancia de Fibra)', true),
                  createDataCell('68.73', false, AlignmentType.CENTER),
                  createDataCell('68.65', false, AlignmentType.CENTER),
                  createDataCell('±0.08 (Sin cambio neto)', false, AlignmentType.CENTER)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Velocidad Benninger (m/min)', true),
                  createDataCell('45 m/min', false, AlignmentType.CENTER),
                  createDataCell('42 m/min', false, AlignmentType.CENTER),
                  createDataCell('-3 m/min (+7.1% t. inmersión)', false, AlignmentType.CENTER)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Cajas Activas Benninger', true),
                  createDataCell('4 Cajas de Tintura', false, AlignmentType.CENTER),
                  createDataCell('4 Cajas de Tintura', false, AlignmentType.CENTER),
                  createDataCell('~0.55% absorción/tina', false, AlignmentType.CENTER)
                ]
              }),
              new TableRow({
                children: [
                  createDataCell('Composición de Color Fibra (%)', true),
                  createDataCell('BCO 44% | LG 22% | AMA+LA 17%', false, AlignmentType.CENTER),
                  createDataCell('GRI 8-15% | LG 57-65% | LA 3-34%', false, AlignmentType.CENTER),
                  createDataCell('0% Algodón Amarillo AMA', true, AlignmentType.CENTER, null, ALERT_ORANGE)
                ]
              })
            ]
          }),

          // 4.1 LA PARADOJA DEL SISTEMA
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 100 },
            children: [
              new TextRun({
                text: '4.1 La Paradoja del Sistema: Criterio Agronómico USDA vs. Realidad de Tintorería Denim',
                bold: true,
                size: 22,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            spacing: { before: 40, after: 80 },
            children: [
              new TextRun({
                text: 'En la plataforma de planta (/analisis-calidad-fibra), la columna de +b aplica alertas de colores que revelan un punto ciego institucional clave:',
                size: 20,
                font: 'Calibri'
              })
            ]
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    borders: tableBorder,
                    shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
                    margins: { top: 120, bottom: 120, left: 160, right: 160 },
                    children: [
                      new Paragraph({
                        spacing: { before: 40, after: 40 },
                        children: [
                          new TextRun({
                            text: '• En la base tb_parametros_hvi, el rango 7.00 – 9.00 está configurado como ÓPTIMO (Verde), y valores ≥ 12.00 como CRÍTICO (Rojo).\n' +
                            '• Como resultado en pantalla: El Lote Patrón 54 (+b = 12.61) figura en ROJO (supuesto algodón degradado), mientras que los Lotes 140/141 (+b = 8.12) figuran en VERDE (algodón "óptimo").\n' +
                            '• El Choque Operativo: Esa regla fue concebida para la compraventa agronómica de fibra blanca (criterio USDA). Pero en la tintorería denim, las recetas estándar de 2.2% BANN se consolidaron sobre algodón amarillento (+b = 10 a 12.6) que aportaba un "bottoming natural". Al ingresar un algodón blanco (+b = 8.1), hilandería lo vio "verde/perfecto", pero para la teñidora Benninger significó la pérdida instantánea del fondo óptico y la consecuente caída de tono.',
                            size: 19,
                            color: '1E293B',
                            font: 'Calibri'
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),

          new Paragraph({ spacing: { before: 120, after: 40 } }),

          // 5. EVOLUCIÓN HISTÓRICA COMPLETA
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 360, after: 140 },
            children: [
              new TextRun({
                text: '5. Evolución Cronológica Mensual HVI (Enero 2025 – Octubre 2026)',
                bold: true,
                size: 26,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            spacing: { before: 40, after: 120 },
            children: [
              new TextRun({
                text: 'Consumo real en Blendomat ponderado por PESO (TIPO_MOV = "MIST", tb_calidad_fibra):',
                size: 20,
                font: 'Calibri'
              })
            ]
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  createHeaderCell('Año-Mes', 12),
                  createHeaderCell('Lotes FIAC', 24),
                  createHeaderCell('Fardos', 9),
                  createHeaderCell('MIC', 9),
                  createHeaderCell('MAT', 9),
                  createHeaderCell('RD', 9),
                  createHeaderCell('+b', 10),
                  createHeaderCell('GRI %', 9),
                  createHeaderCell('AMA+LA %', 9)
                ]
              }),
              ...[
                ['2025-01', '030, 032, 034, 053, 055, 057', '439', '4.20', '0.86', '70.3', '8.53', '6.3%', '17.2%'],
                ['2025-02', '034, 036, 057, 059, 061', '613', '4.43', '0.86', '70.2', '8.15', '14.4%', '16.6%'],
                ['2025-03', '036, 061, 063, 065, 067', '488', '4.07', '0.85', '72.5', '8.33', '2.4%', '10.9%'],
                ['2025-04', '036, 038, 067, 069, 071', '425', '3.67', '0.85', '76.9', '11.34', '0.0%', '17.7%'],
                ['2025-05', '038, 073, 075, 077, 116', '367', '3.89', '0.85', '75.7', '11.71', '0.0%', '15.8%'],
                ['2025-06', '040, 077, 081, 083, 116', '360', '4.02', '0.86', '71.9', '10.40', '0.0%', '18.5%'],
                ['2025-07', '040, 042, 044, 046, 083-089', '614', '4.29', '0.86', '71.2', '9.60', '9.0%', '8.7%'],
                ['2025-08', '046, 048, 089, 090, 091', '497', '4.25', '0.86', '70.2', '8.44', '8.9%', '8.9%'],
                ['2025-09', '048, 050, 052, 091, 093, 095', '485', '4.39', '0.87', '68.5', '8.14', '8.2%', '6.5%'],
                ['2025-10', '052, 054 (Patrón), 056, 095-099', '503', '4.19', '0.77', '70.1', '8.44', '7.9%', '30.3%'],
                ['2025-11', '056, 099, 100, 101, 102', '509', '4.02', '0.84', '72.0', '8.13', '3.6%', '24.6%'],
                ['2025-12', '102, 103, 104', '168', '3.70', '0.81', '70.7', '9.54', '0.0%', '55.2%'],
                ['2026-01', '105, 106, 107', '207', '4.22', '0.85', '70.2', '9.51', '4.3%', '42.3%'],
                ['2026-02', '107, 108, 109', '689', '4.73', '0.86', '70.8', '9.91', '6.0%', '0.0%'],
                ['2026-03', '109, 110, 111, 112', '1008', '4.61', '0.86', '72.5', '10.20', '18.7%', '8.1%'],
                ['2026-04', '112, 113, 114, 115, 116, 117', '477', '4.35', '0.85', '72.2', '9.80', '17.5%', '1.0%'],
                ['2026-05', '117, 118, 119, 120, 121', '341', '4.32', '0.85', '70.9', '9.99', '25.1%', '17.2%'],
                ['2026-06', '121, 122, 123, 124, 125', '315', '4.65', '0.85', '68.5', '8.93', '35.7%', '48.2%'],
                ['2026-07', '118, 125 a 131', '239', '4.33', '0.85', '68.9', '7.59', '52.2%', '18.6%'],
                ['2026-08', '118, 131, 132, 133, 134', '181', '3.90', '0.84', '69.7', '7.71', '35.0%', '0.0%'],
                ['2026-09', '118, 134-139, 140, 141', '310', '4.34', '0.85', '65.9', '7.94', '46.5%', '13.0%'],
                ['2026-10', '141', '281', '4.40', '0.85', '66.7', '8.14', '23.6%', '8.6%']
              ].map(([mes, lotes, fardos, mic, mat, rd, plusB, gri, amala], idx) => {
                const isHighlight = mes.startsWith('2026-07') || mes.startsWith('2026-08') || mes.startsWith('2026-09') || mes.startsWith('2026-10');
                const isPatron = mes === '2025-10';
                const bg = isHighlight ? 'FEF2F2' : isPatron ? 'FEF9C3' : idx % 2 === 0 ? 'FFFFFF' : GRAY_BG;
                return new TableRow({
                  children: [
                    createDataCell(mes, true, AlignmentType.CENTER, bg),
                    createDataCell(lotes, false, AlignmentType.LEFT, bg),
                    createDataCell(fardos, false, AlignmentType.CENTER, bg),
                    createDataCell(mic, false, AlignmentType.CENTER, bg),
                    createDataCell(mat, false, AlignmentType.CENTER, bg),
                    createDataCell(rd, false, AlignmentType.CENTER, bg),
                    createDataCell(plusB, true, AlignmentType.CENTER, bg, isHighlight ? ALERT_ORANGE : '000000'),
                    createDataCell(gri, false, AlignmentType.CENTER, bg),
                    createDataCell(amala, false, AlignmentType.CENTER, bg)
                  ]
                });
              })
            ]
          }),

          // 6. CONCLUSIONES Y PRÓXIMOS PASOS
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 360, after: 140 },
            children: [
              new TextRun({
                text: '6. Conclusiones y Próximos Pasos Inmediatos',
                bold: true,
                size: 26,
                color: NAVY,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '1. Recolección de Datos de Laboratorio: ',
                bold: true,
                color: NAVY
              }),
              new TextRun({
                text: 'Recibir la planilla de mediciones de baño de Nicole y José para contrastar la concentración real de g/L frente al consumo de colorante y verificar la magnitud de la desviación.',
                size: 20
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '2. Relevamiento con Mantenimiento: ',
                bold: true,
                color: NAVY
              }),
              new TextRun({
                text: 'Definir el estado funcional exacto de las cajas, el circuito de dosificación y la calibración de sondas Redox/pH para actualizar los diagramas de control.',
                size: 20
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '3. Ensayos Físicos Comparativos ("Manta de Lavado Cruzada"): ',
                bold: true,
                color: NAVY
              }),
              new TextRun({
                text: 'Confeccionar una manta de ensayo continuo cosiendo cupones de tejido seleccionados bajo dos ejes de control: (a) Eje Materia Prima (HVI): Tejidos provenientes de lotes con contrastante color base (+b ≈ 12.6 del estándar patrón vs. +b ≈ 8.1 de los lotes actuales); (b) Eje Proceso (Laboratorio): Tejidos de roladas procesadas con concentración de índigo nominal (2.2%) frente a roladas donde Nicole y José detectaron desvíos analíticos en la concentración o dosificación de baño. Al someter todas las muestras al mismo ciclo de lavado stone wash en una sola pieza unida, se aislará y cuantificará empíricamente qué fracción de la caída de tono corresponde a la pérdida de fondo de la fibra y cuánto fue amplificado por la variación química del proceso.',
                size: 20
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              new TextRun({
                text: '4. Calibración del Sistema de Alertas HVI en Planta (/analisis-calidad-fibra): ',
                bold: true,
                color: ALERT_ORANGE
              }),
              new TextRun({
                text: 'Reconfigurar la tabla tb_parametros_hvi para evitar que algodones con +b < 8.5 se muestren en verde sin advertencia para teñido denim, e incorporar un monitor de salto térmico/cromático (Δ+b > 1.5) entre misturas consecutivas para alertar preventivamente a Tintorería cuando se avecine un cambio brusco de base.',
                size: 20
              })
            ]
          })
        ]
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  
  const outPathFinal = path.resolve('..', 'Informe_Tecnico_HVI_Caida_Tono_Indigo_FINAL.docx');
  fs.writeFileSync(outPathFinal, buffer);
  console.log('DOCX generado exitosamente en:', outPathFinal);

  const outPathV4 = path.resolve('..', 'Informe_Tecnico_HVI_Caida_Tono_Indigo_v4.docx');
  fs.writeFileSync(outPathV4, buffer);
  console.log('DOCX v4 actualizado en:', outPathV4);

  try {
    const outPathV3 = path.resolve('..', 'Informe_Tecnico_HVI_Caida_Tono_Indigo_v3.docx');
    fs.writeFileSync(outPathV3, buffer);
    console.log('DOCX v3 actualizado en:', outPathV3);
  } catch (e) {
    console.log('v3 bloqueado por Word.');
  }

  try {
    const outPath = path.resolve('..', 'Informe_Tecnico_HVI_Caida_Tono_Indigo.docx');
    fs.writeFileSync(outPath, buffer);
    console.log('DOCX original actualizado en:', outPath);
  } catch (e) {
    console.log('Original bloqueado por Word.');
  }
}

generateDocx().catch(err => {
  console.error('Error generando DOCX:', err);
  process.exit(1);
});
