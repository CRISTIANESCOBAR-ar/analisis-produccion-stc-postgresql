# Primera entrega: compras de algodón y cargas de Blendomat

Fecha: 17/10/2026. Especificación y análisis del extracto docs/Calidad_Fibra_Modelo.txt. No es una funcionalidad ya instalada. No se consultó la base viva ni se entrenó un modelo.

## Alcance confirmado por operación

- TIPO_MOV=NFE: ingreso de compra de algodón.
- TIPO_MOV=MIST: componentes de una carga definida por MISTURA + SEQ. Una mezcla puede tener múltiples secuencias y composición distinta según stock.
- DT_ENTRADA_PROD, HR_ENTRADA_PROD, TURNO_ENT_PROD y LADO registran la entrada a producción. Actualmente pueden completarse después del hecho al actualizar stock.
- El informe debe distinguir composición prevista, ingreso registrado y actualidad no confirmada. La última carga registrada no prueba cuál está trabajando ahora.

## 1. Informe de compra

Presentar documento de compra, productor, lotes exactos, fecha de movimiento y emisión por separado, fardos y kg, perfil HVI y cobertura. Agrupar para presentación por documento/productor y conservar detalle de cada lote. La clave técnica debe incluir identidad estable de origen: NF sola no es única y este extracto no trae ID/ITEM, aunque existen en el flujo completo.

Variables: SCI; MIC y MAT cuando sus definiciones se confirmen; UHML, UI, SF, STR y ELG; MST; RD y +b; indicadores de impurezas TrCNT, TrAR y TRID con sus unidades y significado confirmados. COR, TP, CLASSIFIC, CORTEZA, TAM y TIPO requieren diccionario antes de traducirlos o usarlos como criterio industrial. TIPO no es TIPO_MOV. No deducir semántica por abreviatura.

El juicio tiene tres capas: perfil medido, cumplimiento de especificaciones del destino y orientación técnica. Comparar además contra compras anteriores comparables y contra el perfil habitual de las cargas. Sin precio y condiciones contractuales no evaluar conveniencia económica. Sin destino técnico/título no emitir aprobación general para cualquier hilo.

No reducir calidad a SCI: mayor longitud o resistencia puede ser favorable, pero MIC, madurez, fibra corta, color y basura pueden limitar el uso. MIC no se interpreta como mejor cuanto más bajo. La orientación de procesabilidad es cualitativa hasta que existan modelos validados con resultados de esta planta. No pronosticar porcentajes de cortes o eficiencia usando únicamente HVI.

## 2. Informe de carga MISTURA + SEQ

Presentar composición por productor/lote, fardos, kg y participación; perfil ponderado; dispersión entre componentes; cobertura; entrada registrada y lado; cambios frente a cargas comparables. Mostrar qué componentes explican cada variación.

Media descriptiva de variable x = suma(peso_i * x_i) / suma(peso_i de componentes con x válido). Informar cobertura = peso con x válido / peso total conocido. Si hay pesos ausentes o inválidos, declarar también cobertura de ponderación desconocida. No tratar vacíos como cero. No promediar códigos de clasificación ni asumir respuesta física lineal de una mezcla: el promedio de SCI/MIC es una descripción, no un ensayo instrumental de la carga.

Mostrar mínimo, máximo y dispersión ponderada entre lotes, más participación fuera de especificación cuando exista una especificación aprobada. Si una fila representa muchos fardos con un HVI repetido, no equivale a múltiples ensayos independientes. La dispersión calculada es entre perfiles registrados; no mide variabilidad real entre todos los fardos.

Estados:

- Sin entrada registrada: no tiene fecha de entrada válida. Es planificación o carga pendiente de confirmación; no afirmar que sigue físicamente fuera de producción.
- Entrada programada: fecha/hora válida futura respecto del momento de consulta.
- Ingreso registrado: fecha y hora válidas no futuras, turno/lado informados y consistentes.
- Registro parcial: faltan campos de entrada o hay contradicciones. Una fecha sin hora no se ordena con precisión dentro del día.
- Revisión necesaria: los componentes de la misma carga discrepan en fecha/hora/turno/lado o hay identidades/valores inválidos. No tomar silenciosamente la primera fila.

La hora ':' del extracto NFE es un marcador vacío, no un horario. Un MIST parcialmente fechado conserva cantidades confirmadas y pendientes separadas. No inventar entrada para todo el grupo por una sola fila fechada.

Comparaciones distintas: (a) secuencia anterior dentro de la misma mezcla; (b) carga previa registrada en el mismo lado; (c) objetivo técnico del producto y trayectoria histórica comparable. Para (b), ordenar por entrada real registrada, no por MISTURA, SEQ ni DATA_MOVIMENTO. No atribuir a un cambio de mezcla variaciones causadas por alternar lados. Sin datos de consumo/fin, no calcular hora de agotamiento ni afirmar qué carga está activa.

## 3. Resultados calculados del extracto

Los números siguientes corresponden únicamente a las filas recibidas, sin asumir que sean compras/cargas completas. PESO se interpretó como kg y QTDE como fardos según el contexto; contrastar con el diccionario del CSV completo. Cálculo con formato regional coma decimal y punto de miles.

### Compras

| Productor / NF | Fardos | kg | SCI | MIC | UHML | UI | SF | STR | ELG |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| SNAIDER / 00004381 | 144 | 29.223,99 | 125 | 4,58 | 28,32 | 81,60 | 9,70 | 32,10 | 8,20 |
| SUDOESTE / 00003424 | 140 | 27.570,00 | 96 | 4,60 | 25,96 | 78,70 | 12,80 | 26,50 | 6,50 |
| SUDOESTE / 00003425 | 146 | 29.181,01 | 99 | 4,48 | 26,43 | 78,70 | 12,70 | 26,50 | 7,10 |

SNAIDER presenta en esta muestra mayor longitud, uniformidad, resistencia y elongación, menor SF y mayor SCI que las dos compras SUDOESTE. Esto respalda una evaluación relativa favorable en esas dimensiones; no demuestra el comportamiento de hilatura ni el cumplimiento de un destino aún no especificado. La humedad registrada también difiere y debe revisarse con condiciones y procedencia del ensayo.

Los lotes 824 y 824/1 repiten el mismo perfil HVI; 822 y 822/1 también. Mantener identidades exactas y mostrar la repetición. No asumir que el sufijo carece de significado ni que cada fardo fue ensayado individualmente. Las diferencias en clasificación comercial no invalidan automáticamente el HVI repetido: pedir procedencia del dato si se necesita granularidad por fardo.

### Cargas: perfiles ponderados por PESO

| Mezcla/SEQ | Entrada registrada | Turno/lado | Fardos | kg | SCI | MIC | UHML | UI | SF | STR | ELG |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 252/02 | 15/10/2026 15:10 | B / A | 55 | 11.289,93 | 104,416 | 4,382 | 26,707 | 79,500 | 11,772 | 28,284 | 7,271 |
| 251/21 | 16/10/2026 03:00 | C / B | 33 | 6.871,51 | 103,520 | 4,314 | 26,680 | 79,578 | 11,748 | 27,900 | 7,336 |
| 252/03 | 16/10/2026 07:40 | A / B | 55 | 11.237,43 | 102,927 | 4,342 | 26,616 | 79,495 | 11,948 | 27,808 | 7,245 |

En 252/03 frente a 252/02 hay reducción descriptiva de STR de 0,476 (aprox. 1,68%), aumento de SF de 0,176 puntos y descenso de UHML de 0,091. No asignar criticidad por estos cambios aislados sin tolerancias y variación histórica. Entre los cambios de composición está la sustitución de SNAIDER 796 por 797. Comparar también 252/03 con 251/21 por ser las entradas consecutivas registradas del lado B en este extracto; no consta qué carga precedió a 252/02 en el lado A.

Que 251/21 tenga 33 fardos frente a 55 de las otras cargas no prueba un faltante: puede ser composición diferente o extracto parcial. Todos los MIST del ejemplo tienen entrada registrada; el archivo no aporta un ejemplo real de carga sin fecha.

## 4. Novedades que debe generar el sistema

- Compra nueva: perfil, cantidad, cobertura, diferencias con referencias y variables que requieren revisión.
- HVI nuevo o corregido de una compra existente: versión anterior/nueva y recálculo de cargas relacionadas que correspondan.
- Carga definida: composición, orientación de uso y comparación con el objetivo aunque aún no tenga entrada registrada.
- Cambio de composición: variación de cantidades/productores/lotes y del perfil previsto.
- Entrada registrada: transición de pendiente a ingreso registrado, con hora del hecho y hora en que se recibió el dato.
- Corrección de fecha/turno/lado: revisar cronología y comparativas afectadas; emitir corrección, no una segunda carga.
- Cambio relevante entre cargas: variables, magnitud, componentes explicativos y alcance según evidencia.
- Calidad de información: HVI faltante, pesos inválidos, carga inconsistente, origen de ensayo desconocido o fuente atrasada.

Una compra y su consumo MIST no se suman como dos adquisiciones. Una compra nueva no prueba que ese algodón ya entró a Blendomat. LOTE de algodón y LOTE_FIAC son identidades diferentes. El extracto contiene LOTE_FIAC 141 en las mezclas 251 y 252: preservar ambos niveles.

## 5. Memoria del análisis, fines de semana y cargas tardías

No usar 'fecha máxima analizada' ni 'desde ayer' como cursor. Son útiles para visualizar cobertura, pero omiten correcciones y altas tardías. No usar tampoco el número mayor de mezcla como frontera.

Conservar por importación una instantánea/versionado semántico del origen, con identidad y huella de contenido. Comparar contra la última versión importada, conservando cantidad de duplicados; no usar el número de fila como identidad. Eliminar espacios periféricos y normalizar números para no emitir novedades por formato, preservando el original. Resolver identidad estable con los campos reales del CSV completo; si es ambigua, informar antes de fusionar. No eliminar filas idénticas sin conocer su significado.

Tres memorias separadas:

1. Recepción: qué se incorporó/cambió y cuándo estuvo disponible.
2. Análisis: cada versión de compra/carga, entradas utilizadas, versión de reglas, resultado y eventos ya emitidos. El cursor avanza solo después del procesamiento exitoso; un fallo no marca analizado.
3. Usuario: eventos notificados y leídos, última visita y pendientes. Abrir el inicio no marca todo como leído ni cierra incidentes. Usar identificadores ordenados de eventos/entregas y lectura individual; no depender solo de la hora del navegador.

Si la última revisión fue el viernes y se vuelve el lunes, mostrar todas las novedades no leídas acumuladas y los incidentes pendientes, agrupados por compra/carga y criticidad. Si el lunes se incorpora una entrada del sábado, informar 'ocurrió el sábado, registrado/recibido el lunes'. Si cambia luego, emitir la corrección y mantener historia. Una reimportación idéntica no produce novedades.

Si la PC permaneció apagada y un registro cambió varias veces entre las dos exportaciones disponibles, solo puede conocerse el estado final y su diferencia con la instantánea anterior. No inventar los eventos intermedios. Guardar futuros archivos originales permite reducir esa pérdida.

Configurar calendario de trabajo/importación por fuente. El fin de semana no se considera parada de planta ni atraso automáticamente. Distinguir ausencia esperada de exportación de falta de datos durante una operación que sí continúa. Mostrar antigüedad real siempre. No inferir inexistencia de producción por falta de CSV.

Primera ejecución: construir línea de base del histórico e informar su cobertura y problemas pendientes. No presentar todas las compras antiguas como nuevas. A partir de allí, versionar y emitir diferencias; permitir un informe histórico separado y explícito.

## 6. Integración con correcciones HVI existentes

Analizar con vw_calidad_fibra_efectiva, conservando original, valor efectivo y procedencia. Una estimación local no se muestra como ensayo instrumental. Cambios/retiradas/conflictos de correcciones también disparan recálculo aunque no llegue un CSV nuevo. Respetar la propagación por identidad ya implementada; no asociar NFE y MIST solo por productor o prefijo de lote.

El endpoint existente /api/calidad-fibra-mistura agrupa por SEQ y usa un denominador de peso común, convierte valores con Number y toma fecha/hora de la primera fila. No reutilizar ese cálculo sin revisar nulos, cobertura por variable y consistencia de toda la carga. El nuevo informe debe mostrar además turno, lado y procedencia.

## 7. Criterios de aceptación antes de habilitar avisos

- Los totales y perfiles del extracto reproducen las tablas de esta especificación con redondeo acordado.
- Compra NFE y consumo MIST no se confunden; sufijos de lotes se preservan.
- Un valor ausente no se transforma en cero ni diluye el promedio; se muestra cobertura.
- Una secuencia sin fecha se analiza como composición sin entrada confirmada.
- Fechas futuras, campos parciales y discrepancias dentro de una carga se distinguen.
- El lunes aparecen novedades no leídas del fin de semana y entradas tardías; la reimportación no duplica.
- Un CSV reordenado no genera compras nuevas. Una desaparición de una ventana parcial no se interpreta como anulación ni resolución.
- Una corrección HVI o de composición vuelve a analizar las entidades afectadas y conserva versiones previas.
- Cada usuario conserva su lectura y los responsables mantienen los incidentes pendientes.
- Comparaciones temporales usan fechas parseadas en la zona horaria de planta y explicitan precisión faltante.

## Fuentes técnicas

- Extracto facilitado por el usuario: docs/Calidad_Fibra_Modelo.txt. Las definiciones de NFE/MIST y entrada se tomaron del mensaje del usuario.
- Código existente: backend/services/hviImportValidation.js; backend/services/hviCorrections.js; backend/server.js, endpoint /api/calidad-fibra-mistura.
- Uster HVI: https://www.uster.com/products/cotton-classing/uster-hvi/
- Cotton Incorporated, clasificación y relación de longitud/MIC con procesabilidad: https://www.cottoninc.com/cotton-production/quality/classification-of-cotton/classification-of-upland-cotton/

Las comparaciones numéricas describen el extracto. La previsión industrial es una hipótesis cualitativa a contrastar; aún no constituye una predicción validada.
