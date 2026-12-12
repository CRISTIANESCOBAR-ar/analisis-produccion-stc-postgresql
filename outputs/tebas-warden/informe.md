# TEBAS y WARDEN II: históricos y costo de tiempo de telar

Fecha de extracción: 17/11/2026. Consulta local de PostgreSQL en transacción de solo lectura.

## Resultado principal

TEBAS produce 14,66 metros equivalentes acabados por hora-telar y WARDEN II 21,90 en el período comparable. Para 1.000 metros, TEBAS demanda 68,20 horas-telar frente a 45,66: 22,53 horas adicionales, 49,34% más tiempo y 33,04% menos metros por hora.

Esta brecha es histórica observada. Incluye diferencias de pasadas, RPM, eficiencia y rendimiento longitudinal; no demuestra un efecto aislado de la trama ni garantiza el comportamiento del desarrollo blanco.

## Selección de datos

- Códigos completos: PI311004G5920 (TEBAS, color 920) y AI311102G5561 (WARDEN II, color 561).
- Producción normal: COALESCE(UPPER(BTRIM("R")), '') <> 'R'. Para telar se exige SELETOR = 'TECELAGEM'. Las filas sin marca se incluyen; un simple <> 'R' excluiría los NULL.
- Calidad normal: COALESCE(UPPER(BTRIM("REPROCESSO")), '') <> 'R'. Se conserva M3 por cumplir la regla solicitada; su significado debe confirmarse si se desea excluir otros movimientos.
- Producción comparable: 17/11/2024–23/06/2025, cubriendo todo el histórico normal de telar del TEBAS disponible. WARDEN tiene registros dentro de esa ventana desde 19/11/2024.
- Calidad comparable: 27/01/2025–28/06/2025, cubriendo el histórico normal del TEBAS disponible. No hay pesos de TEBAS en 2026 en esta extracción.
- Se muestran todos los registros normales y se usa primera calidad como referencia del producto vendible y para la simulación. No se confunde primera calidad con ausencia de reproceso.
- En calidad hay etiquetas repetidas con segmentos de distintos metrajes. Se suman segmentos; no se elimina una etiqueta completa por repetición. Primera calidad no presenta duplicados exactos. Segunda puede presentar tramos repetidos por defecto: el agregado de todas las calidades es una sensibilidad, no una estimación de rendimiento comercial.

## Pesos y anchos medidos en revisión

| Indicador del período comparable | TEBAS | WARDEN II |
|---|---:|---:|
| Todas las calidades normales, g/m² | 345,00 | 361,72 |
| Todas las calidades normales, ancho cm | 164,21 | 168,46 |
| Primera calidad, g/m² | 345,03 | 361,67 |
| Primera calidad, ancho cm | 164,21 | 168,46 |
| Primera calidad, g/metro lineal | 566,56 | 609,29 |
| Metros analizados, primera | 109.381 | 603.009 |
| Partidas con primera calidad | 96 | 449 |
| Registros de segmentos, primera | 1212 | 6142 |
| Percentil 10–90 de gramaje, primera | 337,08–352,11 | 350,91–371,74 |
| Percentil 10–90 de ancho, primera, cm | 163,00–165,00 | 168,00–169,00 |

Gramaje = 1.000 × suma de kg netos / suma de área revisada en m². Ancho = suma de ancho × metros / suma de metros. Peso lineal = 1.000 × kg / metros. Los percentiles son por registro de segmento, sin ponderar; describen dispersión, no tolerancias ni intervalos de confianza. GR/M2 coincide prácticamente con el cálculo desde peso neto, ancho y metraje: no son mediciones independientes.

### Evolución de WARDEN II

| Referencia, primera calidad | g/m² | Ancho cm | g/metro lineal |
|---|---:|---:|---:|
| Período comparable | 361,67 | 168,46 | 609,29 |
| Año 2025 completo | 360,23 | 168,62 | 607,41 |
| Año 2026 hasta 17/11 | 354,88 | 168,84 | 599,18 |

El objetivo de peso necesita fecha o especificación: igualar 361,67 o 354,88 g/m² exige desarrollos distintos. Igualar g/m² tampoco equivale a igualar gramos por metro lineal: los anchos actuales son diferentes.

## Trabajo de telar observado

| Indicador del período comparable | TEBAS | WARDEN II |
|---|---:|---:|
| Pasadas/cm | 20 | 14 |
| RPM de lectura, ponderadas por minutos | 624,4 | 748,8 |
| RPM nominales, ponderadas por minutos | 620,0 | 710,3 |
| Eficiencia calculada, % | 88,23 | 80,59 |
| Roturas/paradas de urdimbre por 100.000 pasadas | 1,16 | 1,60 |
| Roturas/paradas de trama por 100.000 pasadas | 2,97 | 3,62 |
| Metros crudos por hora-telar | 16,53 | 25,86 |
| Metros equivalentes acabados por hora-telar | 14,66 | 21,90 |
| Horas por 1.000 m crudos | 60,51 | 38,66 |
| Horas por 1.000 m equivalentes acabados | 68,20 | 45,66 |
| Horas-telar acumuladas | 9.712,65 | 38.173,63 |
| Partidas / telares | 118 / 14 | 650 / 51 |
| Registros de telar | 1331 | 5417 |

- Eficiencia = 100 × suma PONTOS_LIDOS / suma PONTOS_100%. EFICIENCIA aparece en cero en los registros de telar y no se usa.
- Horas = suma TEMPO LEIT MIN / 60. Incluye registros con cero producción y minutos asignados; no es solo marcha efectiva. No representa el plazo calendario de una partida tejida en varios telares.
- PONTOS_LIDOS y PONTOS_100% están en miles de pasadas. Roturas = 100 × suma PARADA TEC URDUME o PARADA TEC TRAMA / suma PONTOS_LIDOS, según la convención existente en el sistema. Son indicadores de paradas de telar asociados a urdimbre/trama; no roturas del proceso de urdido ni conteos físicos auditados. Hay valores fraccionarios en origen; debe confirmarse su semántica con la fuente.
- METRAGEM ENCOLH es un equivalente acabado calculado en producción. No es metraje comercial efectivamente entregado ni incorpora por sí solo el descarte de calidad. Para costo por metro vendible falta el rendimiento de primera y la conciliación de partidas.
- Las RPM de lectura se usan para describir la operación real; las nominales difieren y no deben intercambiarse.

### Controles de comparabilidad

Ambos se tejieron en el modelo JA2S-190TP-EF-T710. Hay 14 telares compartidos en la ventana. En 48 combinaciones telar/mes con ambos artículos, aplicando idénticos pesos horarios del TEBAS, los rendimientos son 14,62 y 21,08 m equivalentes/h. Esto implica 30,65% menos producción y 44,19% más tiempo para TEBAS. Confirma la dirección de la brecha; el porcentaje depende del conjunto de comparación.

Hay 5 registros de TEBAS y 14 de WARDEN con eficiencia individual superior a 100%. Excluirlos cambia los rendimientos a 14,66 y 21,89 m/h: no cambia la conclusión. No hay duplicados exactos de producción en estas cohortes.

## Construcción y estimación del desarrollo

Las fichas muestran 4.760 hilos Ne 10/1, sarja 3×1 derecha y peine 185,94 cm en ambos. Cambia el color de urdimbre: U10/1-4760920 en TEBAS y U10/1-4760561 en WARDEN II. La trama TEBAS es PES 3×150 denier negra, 20 pasadas/cm; la WARDEN es algodón 7/1 OE, 14 pasadas/cm. La composición de ficha es 64% algodón / 36% poliéster para TEBAS y 100% algodón para WARDEN.

**Definiciones confirmadas por el usuario:** la trama será el mismo PES 3×150 denier del TEBAS, cambiando solo a blanco, y el objetivo será igualar los g/m² del WARDEN II. Se mantienen como supuestos de cálculo el ancho acabado, las RPM, la eficiencia y el rendimiento longitudinal del TEBAS. Se requiere muestra para validar cambios de contracción, ondulación, terminación y roturas.

La ficha declara consumos de trama 199,46 y urdimbre 280,84 por metro. Su fracción relativa de trama es 41,53%. Se usa como aproximación de sensibilidad de masa; no como composición final medida (no coincide exactamente con el 36% PES de ficha). Con 36%, igualar el objetivo histórico llevaría a 22,68 pasadas/cm, frente a 22,32 con consumos: es una fuente material de incertidumbre.

Modelo preliminar:

pasadas nuevas = 20 × [1 + (gramaje objetivo / gramaje TEBAS − 1) / fracción másica de trama]

m/h nuevos = m/h TEBAS × 20 / pasadas nuevas

El aumento de masa total no puede aplicarse directamente al número de pasadas porque la urdimbre aporta una parte importante del peso.

| Escenario | Pasadas/cm | m equivalentes/h | h por 1.000 m | Más tiempo vs TEBAS | Menos m/h vs TEBAS | Más tiempo vs WARDEN histórico |
|---|---:|---:|---:|---:|---:|---:|
| TEBAS actual | 20,00 | 14,66 | 68,20 | 0,00% | 0,00% | 49,34% |
| Objetivo WARDEN 2026 (354,88 g/m²) | 21,38 | 13,72 | 72,89 | 6,88% | 6,43% | 59,61% |
| Ensayo 22 pasadas/cm | 22,00 | 13,33 | 75,02 | 10,00% | 9,09% | 64,28% |
| Objetivo WARDEN período comparable (361,67 g/m²) | 22,32 | 13,14 | 76,12 | 11,61% | 10,41% | 66,69% |
| Ensayo 23 pasadas/cm | 23,00 | 12,75 | 78,43 | 15,00% | 13,04% | 71,75% |
| Ensayo 24 pasadas/cm | 24,00 | 12,22 | 81,84 | 20,00% | 16,67% | 79,21% |

Las pasadas calculadas son puntos de ensayo, no ajustes de fabricación aprobados. Si se requiere además el ancho del WARDEN, hay que recalcular área, gramaje y rendimiento: el escenario anterior conserva el ancho del TEBAS.

## Traducción a precio

Para el objetivo histórico de 361,67 g/m², la estimación central demanda 76,12 h/1.000 m, o 30,45 h adicionales respecto de WARDEN II y 7,92 h adicionales respecto del TEBAS actual.

Si C_h es el costo de una hora-telar:

- Costo de tejido por metro equivalente = C_h / (metros equivalentes por hora).
- Incremento frente a WARDEN II = 0,03045 × C_h por metro.
- Incremento frente a TEBAS = 0,00792 × C_h por metro.
- Con margen bruto objetivo M, el incremento de precio atribuible a ese costo es incremento de costo / (1 − M). Un recargo sobre costo usa otra fórmula.

El 66,69% adicional corresponde al componente de tiempo/costo de tejido frente a WARDEN, no al precio total de la tela. Para cerrar precio faltan costo hora-telar, precio de trama blanca, consumo adicional, costos de acabado y rendimiento vendible. Si se calcula lucro cesante por capacidad ocupada, debe tratarse como criterio comercial separado y evitar sumar dos veces el mismo costo de capacidad.

## Contexto que falta confirmar

1. Referencia de gramaje WARDEN: histórica comparable (361,67 g/m²), actual 2026 (354,88 g/m²), o una especificación acordada; ancho acabado y tolerancias.
2. RPM y eficiencia esperadas a las pasadas de ensayo y acabado previsto.
3. Costo hora-telar y criterio de margen para convertir horas adicionales en precio.

## Archivos y trazabilidad

- historicos.json: extracción de registros y fichas.
- resumen.json: históricos por artículo, año, mes, telar y partida.
- controles.json: sensibilidad por calidad, eficiencia y telar/mes.
- escenarios.json: supuestos y resultados sin redondear.
- analizar.mjs y controles.mjs: cálculos reproducibles sobre la extracción.
- ../../backend/analisis-tebas-warden.mjs: consulta de extracción, sin escritura a base de datos.

No se modificó la aplicación ni la base de datos.
