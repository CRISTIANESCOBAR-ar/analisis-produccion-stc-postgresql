const path = require('path');
const fs = require('fs');
const docxPath = path.join(__dirname, '..', 'backend', 'node_modules', 'docx');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, Footer,
  WidthType, AlignmentType, BorderStyle, HeadingLevel, PageNumber, ShadingType
} = require(docxPath);

// ==========================================
// PALETA SOBRIA Y CORPORATIVA (Estilo Chat / Markdown)
// ==========================================
const FONT_NAME = "Segoe UI";
const COLOR_TITLE = "0F172A";       // Slate 900 (Negro azulado sobrio)
const COLOR_HEADING = "1E293B";     // Slate 800
const COLOR_BODY = "334155";        // Slate 700
const COLOR_MUTED = "64748B";       // Slate 500
const COLOR_BORDER = "E2E8F0";      // Slate 200 (Líneas finas sobrias)
const COLOR_HEADER_BG = "F8FAFC";   // Slate 50 (Fondo cabecera muy limpio)
const COLOR_ALERT_BG = "FEF2F2";    // Rojo tenue alerta
const COLOR_ALERT_TEXT = "991B1B";  // Rojo oscuro sobrio
const COLOR_BOX_BG = "F1F5F9";      // Slate 100 para recuadro diagrama

// Bordes sutiles estilo GitHub Markdown Table
const borderThin = {
  top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  left: { style: BorderStyle.NONE },
  right: { style: BorderStyle.NONE },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  insideVertical: { style: BorderStyle.NONE }
};

const borderNone = {
  top: { style: BorderStyle.NONE },
  bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE },
  right: { style: BorderStyle.NONE },
  insideHorizontal: { style: BorderStyle.NONE },
  insideVertical: { style: BorderStyle.NONE }
};

function headerCell(text, widthPct, align = AlignmentType.LEFT) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: { fill: COLOR_HEADER_BG, type: ShadingType.CLEAR },
    margins: { top: 120, bottom: 120, left: 140, right: 140 },
    children: [
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({ text, bold: true, color: COLOR_HEADING, font: FONT_NAME, size: 19 })
        ]
      })
    ]
  });
}

function dataCell(text, widthPct, align = AlignmentType.LEFT, isBold = false, isAlert = false) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: isAlert ? { fill: COLOR_ALERT_BG, type: ShadingType.CLEAR } : undefined,
    margins: { top: 100, bottom: 100, left: 140, right: 140 },
    children: [
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text: String(text),
            bold: isBold,
            color: isAlert ? COLOR_ALERT_TEXT : COLOR_BODY,
            font: FONT_NAME,
            size: 19
          })
        ]
      })
    ]
  });
}

async function generate() {
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT_NAME, size: 20, color: COLOR_BODY }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 567, bottom: 567, left: 567, right: 567 } // 1 cm exacto
          }
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 100, after: 0 },
                children: [
                  new TextRun({ text: "Santana Textil Chaco | Auditoría Técnica de Hilandería — Página ", font: FONT_NAME, size: 16, color: COLOR_MUTED }),
                  new TextRun({ children: [PageNumber.CURRENT], font: FONT_NAME, size: 16, color: COLOR_MUTED }),
                  new TextRun({ text: " | ", font: FONT_NAME, size: 16, color: COLOR_MUTED }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT_NAME, size: 16, color: COLOR_MUTED })
                ]
              })
            ]
          })
        },
        children: [
          // TITULO PRINCIPAL
          new Paragraph({
            spacing: { before: 0, after: 80 },
            children: [
              new TextRun({ text: "INFORME TÉCNICO DE AUDITORÍA TEXTIL", font: FONT_NAME, bold: true, size: 28, color: COLOR_TITLE })
            ]
          }),
          new Paragraph({
            spacing: { before: 0, after: 140 },
            children: [
              new TextRun({
                text: "Causa Raíz de Roturas en Telar: Hilo Ne 9/1 Liso OE (OE 10 - Lote HD-142-26 vs Control OE 08 - Lote HD-141-26)",
                font: FONT_NAME, bold: true, size: 21, color: COLOR_HEADING
              })
            ]
          }),

          // LÍNEA SEPARADORA SUTIL
          new Paragraph({
            spacing: { before: 0, after: 140 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER } },
            children: [
              new TextRun({ text: "Fecha: ", bold: true, size: 18, color: COLOR_HEADING }),
              new TextRun({ text: "Noviembre 2026   |   ", size: 18, color: COLOR_MUTED }),
              new TextRun({ text: "Área: ", bold: true, size: 18, color: COLOR_HEADING }),
              new TextRun({ text: "Calidad Corporativa, Hilandería y Tejeduría   |   ", size: 18, color: COLOR_MUTED }),
              new TextRun({ text: "Muestra: ", bold: true, size: 18, color: COLOR_HEADING }),
              new TextRun({ text: "Bobinas de adelanto Ne 9/1 OE 10", size: 18, color: COLOR_MUTED })
            ]
          }),

          // SECCIÓN 1: RESUMEN EJECUTIVO
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: [
              new TextRun({ text: "Resumen Ejecutivo: ¿Por qué cortó más en el Telar?", bold: true, size: 22, color: COLOR_TITLE })
            ]
          }),
          new Paragraph({
            spacing: { before: 0, after: 120 },
            children: [
              new TextRun({
                text: "Durante las pruebas de inserción de trama en tejeduría con bobinas de adelanto de Ne 9/1 producidas en la hiladora Rieter R60 OE 10 (Lote HD-142-26), se reportó un incremento en las paradas por corte de hilo. La auditoría empírica cruzada entre los ensayos dinamométricos (Tensorapid), capacitivos (Uster Tester), sensores de hiladora (tb_produccion_oe) y paradas de planta (tb_paradas) desmiente una falla de apertura mecánica o falta de torsión, e identifica como causa raíz una severa pérdida de elasticidad y capacidad de absorción de choque dinámico (Trabajo a la Rotura W), agravada por un salto de fallas cortas y botones en la superficie del hilo.",
                size: 20, color: COLOR_BODY
              })
            ]
          }),

          // DIAGRAMA TEXTUAL EN CAJA SOBRIA
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
              bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
              left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
              right: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER }
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    shading: { fill: COLOR_BOX_BG, type: ShadingType.CLEAR },
                    margins: { top: 120, bottom: 120, left: 160, right: 160 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 60 },
                        children: [
                          new TextRun({ text: "ESQUEMA MECÁNICO DEL CORTE EN TEJEDURÍA", bold: true, font: "Consolas", size: 18, color: COLOR_HEADING })
                        ]
                      }),
                      new Paragraph({
                        spacing: { before: 0, after: 40 },
                        children: [
                          new TextRun({ text: "1. FRAGILIZACIÓN DINÁMICA (Tensorapid): ", bold: true, font: "Consolas", size: 17, color: COLOR_ALERT_TEXT }),
                          new TextRun({ text: "Caída del 20,7% en Trabajo de Rotura W (16,8 vs 21,2 cN·cm) y elongación mínima de 7,29%. Hilo rígido que no absorbe el tirón del prealimentador/pinza.", font: "Consolas", size: 17, color: COLOR_BODY })
                        ]
                      }),
                      new Paragraph({
                        spacing: { before: 0, after: 40 },
                        children: [
                          new TextRun({ text: "2. GATILLOS DE TRABAMIENTO (Uster & OE): ", bold: true, font: "Consolas", size: 17, color: COLOR_ALERT_TEXT }),
                          new TextRun({ text: "Multiplicación de fallas cortas 's' (+107%), botones 'n' (+446%) y partes gruesas +35% (+29,4%). Generan frenado súbito en guías y mallas.", font: "Consolas", size: 17, color: COLOR_BODY })
                        ]
                      }),
                      new Paragraph({
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({ text: "=> RESULTADO: ", bold: true, font: "Consolas", size: 17, color: COLOR_TITLE }),
                          new TextRun({ text: "Al trabarse un botón o punto grueso en el peine/ojal, el hilo no estira y colapsa instantáneamente por debajo de los 800 cN.", font: "Consolas", size: 17, color: COLOR_BODY })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),

          // SECCIÓN 2: TENSORAPID
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: [
              new TextRun({ text: "1. Evidencia Dinamométrica: Pérdida de Trabajo a la Rotura (Tensorapid)", bold: true, size: 22, color: COLOR_TITLE })
            ]
          }),
          new Paragraph({
            spacing: { before: 0, after: 100 },
            children: [
              new TextRun({
                text: "En la inserción de trama en telar, el hilo se rompe cuando la energía cinética del impacto supera su Trabajo de Rotura (W). Los ensayos muestran que el hilo de la OE 10 perdió más del 20% de su capacidad de absorber impactos mecánicos:",
                size: 20, color: COLOR_BODY
              })
            ]
          }),

          // TABLA 1: TENSORAPID
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: borderThin,
            rows: [
              new TableRow({
                children: [
                  headerCell("Parámetro Dinamométrico", 30),
                  headerCell("OE 08 – Lote 141 (Control)", 22, AlignmentType.CENTER),
                  headerCell("OE 10 – Lote 142 (Prueba)", 22, AlignmentType.CENTER),
                  headerCell("Impacto Físico en Telar", 26)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Trabajo Medio de Rotura (W)", 30, AlignmentType.LEFT, true),
                  dataCell("21,19 cN·cm", 22, AlignmentType.CENTER),
                  dataCell("16,81 cN·cm", 22, AlignmentType.CENTER, true, true),
                  dataCell("Caída del -20,7% en absorción de energía", 26)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Trabajo Mínimo Individual", 30, AlignmentType.LEFT, true),
                  dataCell("19,40 cN·cm", 22, AlignmentType.CENTER),
                  dataCell("14,74 cN·cm", 22, AlignmentType.CENTER, true, true),
                  dataCell("Puntos de fragilidad crítica", 26)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Elongación Media a la Rotura", 30, AlignmentType.LEFT, true),
                  dataCell("9,10 %", 22, AlignmentType.CENTER),
                  dataCell("7,93 %", 22, AlignmentType.CENTER, true, true),
                  dataCell("Pérdida del -12,8% en elasticidad", 26)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Elongación Mínima Individual", 30, AlignmentType.LEFT),
                  dataCell("7,71 % - 8,95 %", 22, AlignmentType.CENTER),
                  dataCell("7,29 %", 22, AlignmentType.CENTER, true, true),
                  dataCell("Hilo excesivamente rígido ('seco')", 26)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Fuerza Media de Rotura (Bf)", 30, AlignmentType.LEFT),
                  dataCell("1.026 cN (base)", 22, AlignmentType.CENTER),
                  dataCell("878 cN (Ens. 003144)", 22, AlignmentType.CENTER, true, true),
                  dataCell("Caída de tenacidad en arranque de lote", 26)
                ]
              })
            ]
          }),

          // SECCIÓN 3: DEFECTOS CORTOS
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: [
              new TextRun({ text: "2. Multiplicación de Fallas Cortas y Botones Superficiales", bold: true, size: 22, color: COLOR_TITLE })
            ]
          }),
          new Paragraph({
            spacing: { before: 0, after: 100 },
            children: [
              new TextRun({
                text: "Si bien el hilo de la OE 10 redujo notablemente las ondas largas de Moaré (cortes 'mo' bajaron de 24,4 a 10,3 por turno), sufrió un incremento sustancial en defectos cortos que actúan como frenos mecánicos:",
                size: 20, color: COLOR_BODY
              })
            ]
          }),

          // TABLA 2: DEFECTOS CORTOS
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: borderThin,
            rows: [
              new TableRow({
                children: [
                  headerCell("Variable de Detección", 30),
                  headerCell("OE 08 (Lote 141)", 20, AlignmentType.CENTER),
                  headerCell("OE 10 (Lote 142)", 20, AlignmentType.CENTER),
                  headerCell("Variación", 14, AlignmentType.CENTER),
                  headerCell("Efecto en Tejeduría", 16)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Cortes Neps / Botones ('n')", 30, AlignmentType.LEFT, true),
                  dataCell("7,9 / turno", 20, AlignmentType.CENTER),
                  dataCell("43,2 / turno (pico 94)", 20, AlignmentType.CENTER, true, true),
                  dataCell("+446 %", 14, AlignmentType.CENTER, true, true),
                  dataCell("Traba en guías y peine", 16)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Cortes Falla Corta ('s')", 30, AlignmentType.LEFT, true),
                  dataCell("52,1 / turno", 20, AlignmentType.CENTER),
                  dataCell("108,2 / turno (pico 169)", 20, AlignmentType.CENTER, true, true),
                  dataCell("+107 %", 14, AlignmentType.CENTER, true, true),
                  dataCell("Enganches en mallas", 16)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Partes Gruesas Uster (+35% / km)", 30),
                  dataCell("113,5 / km", 20, AlignmentType.CENTER),
                  dataCell("146,9 / km", 20, AlignmentType.CENTER, true),
                  dataCell("+29,4 %", 14, AlignmentType.CENTER),
                  dataCell("Mayor fricción en vuelo", 16)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Partes Gruesas Uster (+50% / km)", 30),
                  dataCell("3,25 / km", 20, AlignmentType.CENTER),
                  dataCell("4,65 / km", 20, AlignmentType.CENTER, true),
                  dataCell("+43,1 %", 14, AlignmentType.CENTER),
                  dataCell("Frena en ojal / pinza", 16)
                ]
              }),
              new TableRow({
                children: [
                  dataCell("Cortes por Moaré ('mo')", 30),
                  dataCell("24,4 / turno", 20, AlignmentType.CENTER),
                  dataCell("10,3 / turno", 20, AlignmentType.CENTER),
                  dataCell("-57,8 %", 14, AlignmentType.CENTER),
                  dataCell("Mejora en onda larga", 16)
                ]
              })
            ]
          }),

          // SECCIÓN 4: ACLARACIÓN OPERATIVA
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: [
              new TextRun({ text: "3. Esclarecimiento de Paradas de Planta y Parámetros Operativos", bold: true, size: 22, color: COLOR_TITLE })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 0, after: 60 },
            children: [
              new TextRun({ text: "Velocidad real del Disgregador (RPM CARD): ", bold: true, color: COLOR_HEADING }),
              new TextRun({ text: "Se constató que " }),
              new TextRun({ text: "no existió una apertura más suave", bold: true }),
              new TextRun({ text: ". La velocidad programada en la OE 10 fue de " }),
              new TextRun({ text: "9.500 RPM", bold: true }),
              new TextRun({ text: ", exactamente idéntica a la OE 08. El promedio preliminar de 6.333 RPM era un artefacto estadístico provocado por 3 turnos parados por cambio de lote (con valor 0 en base de datos)." })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 0, after: 120 },
            children: [
              new TextRun({ text: "Auditoría de Servicios Generales (tb_paradas): ", bold: true, color: COLOR_HEADING }),
              new TextRun({ text: "El 27/10 Turno B (20:56 a 21:25) ocurrió una parada general de 29 minutos por " }),
              new TextRun({ text: "FALTA DE ENERGIA", bold: true }),
              new TextRun({ text: " que afectó a 80 telares y redujo la producción de la OE 10 a 1.885 kg. No obstante, en los demás turnos la eficiencia en marcha fue del 75,2%, confirmando que " }),
              new TextRun({ text: "los cortes en el telar respondieron exclusivamente a fragilidad y trabamiento mecánico del hilo", bold: true }),
              new TextRun({ text: ", y no a caídas de aire o suministro eléctrico." })
            ]
          }),

          // SECCIÓN 5: ACCIONES RECOMENDADAS
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: [
              new TextRun({ text: "4. Acciones Correctivas Recomendadas", bold: true, size: 22, color: COLOR_TITLE })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 0, after: 60 },
            children: [
              new TextRun({ text: "En Hilandería (OE 10): ", bold: true, color: COLOR_HEADING }),
              new TextRun({ text: "Reducir la velocidad del disgregador a " }),
              new TextRun({ text: "8.500 RPM", bold: true }),
              new TextRun({ text: " (apertura real más suave) para minimizar la generación de botones ('n') y fallas cortas ('s'). Optimizar la depresión de aspiración en la cámara de hilado para favorecer la inserción de torsión real y recuperar la elongación a valores superiores al 8,8%." })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({ text: "En Tejeduría (Manejo de la Prueba): ", bold: true, color: COLOR_HEADING }),
              new TextRun({ text: "Aliviar la tensión de frenado en el prealimentador de trama (ajuste de cepillo/anillo) y calibrar la fuerza de inserción en pinza/tobera para no superar tensiones de " }),
              new TextRun({ text: "750 a 800 cN", bold: true }),
              new TextRun({ text: ", rango crítico en el que colapsan los tramos rígidos de esta partida." })
            ]
          })
        ]
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  const outPath = path.join(__dirname, '..', 'Informe_Tecnico_Roturas_Trama_OE10_Lote142.docx');
  fs.writeFileSync(outPath, buffer);
  console.log(`Documento Word sobrio generado con éxito en: ${outPath} (${buffer.length} bytes)`);
}

generate().catch(console.error);
