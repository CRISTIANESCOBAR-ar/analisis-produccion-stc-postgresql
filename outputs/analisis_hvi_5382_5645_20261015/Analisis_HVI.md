# Analisis HVI para comparar las roladas 5382 y 5645

Fecha de consulta 15 de octubre de 2026

La atribucion de la caida de azul a una diferencia de +b de 4,49 puntos no se sostiene con la trazabilidad actual. El promedio 12,605994 se reproduce al unir movimientos con LOTE_FIAC 54 de dos periodos distintos, incluyendo valores anormales de +b de 94 y 42. La mezcla 138 de octubre de 2025 ofrece una referencia temporal provisional de +b 8,534120; falta confirmar su asignacion efectiva a 5382.

## Fuente y metodo

Consulta de solo lectura de tb_calidad_fibra. Filtro TIPO_MOV = MIST, LOTE_FIAC normalizado 54, 140 o 141. Se conservaron todos los movimientos. Promedio de cada variable = SUM(valor * PESO) / SUM(PESO con valor disponible). PESO ya representa el peso del movimiento: no se multiplica nuevamente por QTDE. Fardos = SUM(QTDE), interpretados como cantidades consumidas registradas, sin deduplicar ID repetidos entre secuencias. Conversion decimal regional de los campos de texto. Desviacion poblacional ponderada por peso, minima y maxima de registros, y cobertura de peso por parametro en los CSV.

## Comparacion provisional

| Grupo | Fardos | Peso kg | MIC | MAT | RD | +b |
|---|---:|---:|---:|---:|---:|---:|
| FIAC 54 todos los movimientos | 1472.0 | 297199.52 | 4.339414 | 0.841584 | 68.730852 | 12.605994 |
| FIAC 54 mezcla 138 | 898.0 | 181565.94 | 4.151401 | 0.821695 | 68.65948 | 8.53412 |
| FIAC 54 mezcla 54 | 574.0 | 115633.58 | 4.63463 | 0.872813 | 68.84292 | 18.999582 |
| FIAC 140 todos los movimientos | 1039.0 | 224485.13 | 4.752383 | 0.863079 | 69.670275 | 8.237361 |
| FIAC 140 mezcla 247 | 510.0 | 109679.79 | 4.750018 | 0.86332 | 69.732183 | 8.176705 |
| FIAC 140 mezcla 248 | 504.0 | 109237.53 | 4.756496 | 0.863023 | 69.626142 | 8.278371 |
| FIAC 140 mezcla 249 | 25.0 | 5567.81 | 4.718272 | 0.859421 | 69.31664 | 8.627628 |
| FIAC 141 todos los movimientos | 1322.0 | 278428.78 | 4.508677 | 0.853817 | 67.636924 | 7.993344 |
| FIAC 141 mezcla 250 | 728.0 | 154058.71 | 4.493446 | 0.853541 | 67.837698 | 7.98445 |
| FIAC 141 mezcla 251 | 594.0 | 124370.07 | 4.527543 | 0.854158 | 67.388223 | 8.004361 |

## Trazabilidad del valor 94

LOTE_FIAC 54, MISTURA 54, ID 135233, lote de materia prima 205/1, productor LANGELLOTTI, COR BCO, PLUS_B almacenado literalmente como 94,00. Siete movimientos en secuencias 01 a 07 de agosto de 2024: 72 fardos y 13965,12 kg. El 94 existe antes del calculo del exportador; no es un redondeo del promedio. No se pudo determinar si nacio en una carga manual o importacion anterior. No se corrige a 9,4 sin documento de origen.

Adicionalmente: ID 134242, lote 201/1, productor ROMANIUK, mezcla 54, PLUS_B 42,00 en cinco movimientos (20 fardos, 3575,35 kg). ID 220176, lote 546, productor CARAM, mezcla 138, MAT 0,08 en cinco movimientos (28 fardos, 6417,09 kg). Este ultimo valor exige verificacion y limita interpretar la diferencia de madurez.

## Limites para unir fibra con laboratorio

FIAC 54 incluye mezcla 54 de agosto de 2024 y mezcla 138 de octubre de 2025. La fecha y la mezcla deben formar parte de la clave historica; el numero de lote aislado no identifica necesariamente una unica campana.

FIAC 140 comprende mezclas 247, 248 y 249; FIAC 141 comprende 250 y 251. Hay 40 registros del 141 sin DT_ENTRADA_PROD: se mantienen en el total del lote y estan visibles en el detalle. El total extraido no equivale necesariamente a los kilos presentes en una rolada particular. No se combinaron 140 y 141 en un unico promedio porque falta su proporcion efectiva en 5645.

Respecto a mezcla 138: MIC aumenta 0,600982 en 140 y 0,357276 en 141; +b baja 0,296759 y 0,540776 respectivamente. RD sube 1,010795 en 140 y baja 1,022556 en 141. Estos cambios describen materia prima, no prueban su efecto sobre el azul.

La observacion actual procede de un adelanto de tres partidas, de hasta 24 por rolada. No debe generalizarse a toda 5645. Para la futura colcha cada 140 m, conservar rolada, partida, identificacion de rollo/corte, posicion en metros, tratamiento de la muestra y medicion de color; vincular lote/mezcla solo cuando exista trazabilidad real.

## Archivos

- Resumen_HVI.csv: todos los parametros y estadisticas por lote y mezcla.
- HVI_por_mezcla_y_secuencia.csv: detalle para el cruce con laboratorio.
- Movimientos_fuente.csv: 736 movimientos extraidos, conservando sus valores de texto originales.
- Registros_a_verificar.csv: 17 movimientos con +b mayor a 20 o MAT menor a 0,5.

No se modificaron datos de la base, el exportador ni los documentos previos.