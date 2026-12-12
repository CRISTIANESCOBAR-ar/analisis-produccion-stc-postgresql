# Validación de HVI durante la importación

`importCSV` revisa el CSV completo de `tb_calidad_fibra` antes de ejecutar la estrategia de reemplazo. CSV mal formado, sin registros o sin columnas obligatorias provoca rollback. Los valores sospechosos son advertencias: se importan sin corrección automática.

Las reglas iniciales de revisión están en `backend/config/hvi-validation.json`. No son especificaciones oficiales del equipo ni límites de aceptación comercial. Deben acordarse con el laboratorio. Se controlan 14 variables HVI, formato numérico regional, identificadores MIST y coherencia de cantidad, peso y peso medio. Los campos HVI vacíos se avisan en MIST y NFE; los valores informados se revisan en todos los tipos de movimiento. Un punto decimal aislado se marca ambiguo, sin convertirlo automáticamente.

La agrupación usa ID, ITEM, lote MP, productor, FIAC, mezcla, variable, valor y motivo; conserva secuencias y filas CSV (línea final si hay un campo multilínea). Un ID repetido en varias secuencias no es un duplicado descartable.

Se conserva la última revisión en `tb_import_metadata.last_validation` y cada revisión de una importación exitosa en `tb_hvi_import_validation`, dentro de la misma transacción. Ambas estructuras se crean de forma compatible al ejecutar el importador. La primera revisión no inventa un historial anterior. Una incidencia ausente en la siguiente carga puede representar corrección, retiro del registro o cambio de identidad; no se informa automáticamente como corregida.

El modal final muestra una tabla de registros NFE observados, con todas las columnas HVI, orden descendente por DATA_MOVIMENTO y celdas resaltadas. Cada registro de origen se muestra una vez aunque tenga varias variables observadas; no se expande por movimientos MIST. TIPO se conserva como código original, sin tratarlo como magnitud HVI. Por defecto se seleccionan los últimos 90 días respecto de la revisión, con fechas editables y opción de todo el historial. Las fechas inválidas se ubican al final y solo aparecen sin filtro temporal, con un aviso explícito.

El botón PDF genera un A3 horizontal paginado con encabezados y leyenda repetidos; la copia para WhatsApp produce únicamente un resumen breve para acompañar el PDF. Ya no se ofrece TXT extenso. No se envían mensajes automáticamente. Si el navegador no permite portapapeles, selecciona el resumen para copia manual. La consulta de estado devuelve también la última revisión para recuperar el detalle después de un timeout. Las revisiones anteriores sin nfeRows requieren una nueva importación para generar el PDF: no se inventan campos faltantes.

La prioridad de las celdas se calcula por distancia fuera del rango dividida por la amplitud del rango: amarillo hasta 10%, naranja mayor a 10% y hasta 25%, rojo mayor a 25% o valor faltante/ilegible. Los umbrales son configurables y no representan gravedad industrial o calidad del algodón. Se preservan los valores originales y las observaciones NFE en el historial de revisión, independientemente del filtro de fechas elegido al descargar.

Esta entrega no modifica los cálculos HVI de otros módulos ni excluye valores de sus promedios. La vinculación entre campañas y roladas, comparaciones históricas de HVI, cambios de valores válidos, reglas de coherencia entre propiedades y detección de caída del volumen del archivo requieren reglas adicionales. No se bloquea una corrección masiva legítima por una reducción de filas.

Pruebas: `node --test backend/services/hviImportValidation.test.js`. Las pruebas de importación usan un cliente simulado y no modifican la base real.
