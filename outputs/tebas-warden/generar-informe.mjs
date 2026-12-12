import fs from 'node:fs';
const base='outputs/tebas-warden/';
const d=JSON.parse(fs.readFileSync(base+'resumen.json'));const controls=JSON.parse(fs.readFileSync(base+'controles.json'));const raw=JSON.parse(fs.readFileSync(base+'historicos.json'));
const t=d.articles.PI311004G5920,w=d.articles.AI311102G5561,T=t.commonProduction,W=w.commonProduction,Q=t.commonQuality,V=w.commonQuality;
const f=(v,k=2)=>Number(v).toLocaleString('es-AR',{minimumFractionDigits:k,maximumFractionDigits:k});
const share=199.46/(199.46+280.84);
const cases=[['TEBAS actual',20],['Objetivo WARDEN 2026 (354,88 g/m²)',20*(1+(w.qualityByYear.find(x=>x.year==='2026').gsm/Q.gsm-1)/share)],['Ensayo 22 pasadas/cm',22],['Objetivo WARDEN período comparable (361,67 g/m²)',20*(1+(V.gsm/Q.gsm-1)/share)],['Ensayo 23 pasadas/cm',23],['Ensayo 24 pasadas/cm',24]].map(([name,p])=>{const mh=T.finishedMetersH*20/p,h=1000/mh;return{name,p,mh,h,extraT:100*(p/20-1),lossT:100*(1-20/p),extraW:100*(h/W.h1000finished-1),lossW:100*(1-mh/W.finishedMetersH),costCoefficient:(h-W.h1000finished)/1000}});
fs.writeFileSync(base+'escenarios.json',JSON.stringify({weftMassFraction:share,confirmedByUser:['Misma trama PES 3×150 denier del TEBAS, cambiando a blanco','Objetivo expresado en g/m² del WARDEN II'],assumptions:['Mismo título de trama PES blanco que TEBAS (confirmado)','Ancho y rendimiento longitudinal del TEBAS constantes','RPM y eficiencia del TEBAS constantes','Consumos relativos de ficha usados como aproximación, sin calibración de muestra'],cases},null,2));
let s=`# TEBAS y WARDEN II: históricos y costo de tiempo de telar

Fecha de extracción: 17/11/2026. Consulta local de PostgreSQL en transacción de solo lectura.

## Resultado principal

TEBAS produce ${f(T.finishedMetersH)} metros equivalentes acabados por hora-telar y WARDEN II ${f(W.finishedMetersH)} en el período comparable. Para 1.000 metros, TEBAS demanda ${f(T.h1000finished)} horas-telar frente a ${f(W.h1000finished)}: ${f(T.h1000finished-W.h1000finished)} horas adicionales, ${f((T.h1000finished/W.h1000finished-1)*100)}% más tiempo y ${f((1-T.finishedMetersH/W.finishedMetersH)*100)}% menos metros por hora.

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
| Todas las calidades normales, g/m² | ${f(controls.articles.PI311004G5920.qualityAll.gsm)} | ${f(controls.articles.AI311102G5561.qualityAll.gsm)} |
| Todas las calidades normales, ancho cm | ${f(controls.articles.PI311004G5920.qualityAll.width)} | ${f(controls.articles.AI311102G5561.qualityAll.width)} |
| Primera calidad, g/m² | ${f(Q.gsm)} | ${f(V.gsm)} |
| Primera calidad, ancho cm | ${f(Q.width)} | ${f(V.width)} |
| Primera calidad, g/metro lineal | ${f(Q.gLinear)} | ${f(V.gLinear)} |
| Metros analizados, primera | ${f(Q.meters,0)} | ${f(V.meters,0)} |
| Partidas con primera calidad | ${Q.partidas} | ${V.partidas} |
| Registros de segmentos, primera | ${Q.rows} | ${V.rows} |
| Percentil 10–90 de gramaje, primera | ${f(Q.gsmP10)}–${f(Q.gsmP90)} | ${f(V.gsmP10)}–${f(V.gsmP90)} |
| Percentil 10–90 de ancho, primera, cm | ${f(Q.widthP10)}–${f(Q.widthP90)} | ${f(V.widthP10)}–${f(V.widthP90)} |

Gramaje = 1.000 × suma de kg netos / suma de área revisada en m². Ancho = suma de ancho × metros / suma de metros. Peso lineal = 1.000 × kg / metros. Los percentiles son por registro de segmento, sin ponderar; describen dispersión, no tolerancias ni intervalos de confianza. GR/M2 coincide prácticamente con el cálculo desde peso neto, ancho y metraje: no son mediciones independientes.

### Evolución de WARDEN II

| Referencia, primera calidad | g/m² | Ancho cm | g/metro lineal |
|---|---:|---:|---:|
| Período comparable | ${f(V.gsm)} | ${f(V.width)} | ${f(V.gLinear)} |
| Año 2025 completo | ${f(w.qualityByYear.find(x=>x.year==='2025').gsm)} | ${f(w.qualityByYear.find(x=>x.year==='2025').width)} | ${f(w.qualityByYear.find(x=>x.year==='2025').gLinear)} |
| Año 2026 hasta 17/11 | ${f(w.qualityByYear.find(x=>x.year==='2026').gsm)} | ${f(w.qualityByYear.find(x=>x.year==='2026').width)} | ${f(w.qualityByYear.find(x=>x.year==='2026').gLinear)} |

El objetivo de peso necesita fecha o especificación: igualar 361,67 o 354,88 g/m² exige desarrollos distintos. Igualar g/m² tampoco equivale a igualar gramos por metro lineal: los anchos actuales son diferentes.

## Trabajo de telar observado

| Indicador del período comparable | TEBAS | WARDEN II |
|---|---:|---:|
| Pasadas/cm | ${f(T.picksCm,0)} | ${f(W.picksCm,0)} |
| RPM de lectura, ponderadas por minutos | ${f(T.rpm,1)} | ${f(W.rpm,1)} |
| RPM nominales, ponderadas por minutos | ${f(T.rpmNominal,1)} | ${f(W.rpmNominal,1)} |
| Eficiencia calculada, % | ${f(T.efficiency)} | ${f(W.efficiency)} |
| Roturas/paradas de urdimbre por 100.000 pasadas | ${f(T.warp100k)} | ${f(W.warp100k)} |
| Roturas/paradas de trama por 100.000 pasadas | ${f(T.weft100k)} | ${f(W.weft100k)} |
| Metros crudos por hora-telar | ${f(T.loomMetersH)} | ${f(W.loomMetersH)} |
| Metros equivalentes acabados por hora-telar | ${f(T.finishedMetersH)} | ${f(W.finishedMetersH)} |
| Horas por 1.000 m crudos | ${f(T.h1000loom)} | ${f(W.h1000loom)} |
| Horas por 1.000 m equivalentes acabados | ${f(T.h1000finished)} | ${f(W.h1000finished)} |
| Horas-telar acumuladas | ${f(T.hours)} | ${f(W.hours)} |
| Partidas / telares | ${T.partidas} / ${T.looms} | ${W.partidas} / ${W.looms} |
| Registros de telar | ${T.rows} | ${W.rows} |

- Eficiencia = 100 × suma PONTOS_LIDOS / suma PONTOS_100%. EFICIENCIA aparece en cero en los registros de telar y no se usa.
- Horas = suma TEMPO LEIT MIN / 60. Incluye registros con cero producción y minutos asignados; no es solo marcha efectiva. No representa el plazo calendario de una partida tejida en varios telares.
- PONTOS_LIDOS y PONTOS_100% están en miles de pasadas. Roturas = 100 × suma PARADA TEC URDUME o PARADA TEC TRAMA / suma PONTOS_LIDOS, según la convención existente en el sistema. Son indicadores de paradas de telar asociados a urdimbre/trama; no roturas del proceso de urdido ni conteos físicos auditados. Hay valores fraccionarios en origen; debe confirmarse su semántica con la fuente.
- METRAGEM ENCOLH es un equivalente acabado calculado en producción. No es metraje comercial efectivamente entregado ni incorpora por sí solo el descarte de calidad. Para costo por metro vendible falta el rendimiento de primera y la conciliación de partidas.
- Las RPM de lectura se usan para describir la operación real; las nominales difieren y no deben intercambiarse.

### Controles de comparabilidad

Ambos se tejieron en el modelo JA2S-190TP-EF-T710. Hay 14 telares compartidos en la ventana. En 48 combinaciones telar/mes con ambos artículos, aplicando idénticos pesos horarios del TEBAS, los rendimientos son ${f(controls.sameLoomMonthSameWeights[0].mH)} y ${f(controls.sameLoomMonthSameWeights[1].mH)} m equivalentes/h. Esto implica ${f((1-controls.sameLoomMonthSameWeights[0].mH/controls.sameLoomMonthSameWeights[1].mH)*100)}% menos producción y ${f((controls.sameLoomMonthSameWeights[1].mH/controls.sameLoomMonthSameWeights[0].mH-1)*100)}% más tiempo para TEBAS. Confirma la dirección de la brecha; el porcentaje depende del conjunto de comparación.

Hay ${T.invalidEff} registros de TEBAS y ${W.invalidEff} de WARDEN con eficiencia individual superior a 100%. Excluirlos cambia los rendimientos a ${f(controls.articles.PI311004G5920.withoutOver100.finishedMetersH)} y ${f(controls.articles.AI311102G5561.withoutOver100.finishedMetersH)} m/h: no cambia la conclusión. No hay duplicados exactos de producción en estas cohortes.

## Construcción y estimación del desarrollo

Las fichas muestran 4.760 hilos Ne 10/1, sarja 3×1 derecha y peine 185,94 cm en ambos. Cambia el color de urdimbre: U10/1-4760920 en TEBAS y U10/1-4760561 en WARDEN II. La trama TEBAS es PES 3×150 denier negra, 20 pasadas/cm; la WARDEN es algodón 7/1 OE, 14 pasadas/cm. La composición de ficha es 64% algodón / 36% poliéster para TEBAS y 100% algodón para WARDEN.

**Definiciones confirmadas por el usuario:** la trama será el mismo PES 3×150 denier del TEBAS, cambiando solo a blanco, y el objetivo será igualar los g/m² del WARDEN II. Se mantienen como supuestos de cálculo el ancho acabado, las RPM, la eficiencia y el rendimiento longitudinal del TEBAS. Se requiere muestra para validar cambios de contracción, ondulación, terminación y roturas.

La ficha declara consumos de trama 199,46 y urdimbre 280,84 por metro. Su fracción relativa de trama es ${f(share*100)}%. Se usa como aproximación de sensibilidad de masa; no como composición final medida (no coincide exactamente con el 36% PES de ficha). Con 36%, igualar el objetivo histórico llevaría a ${f(20*(1+(V.gsm/Q.gsm-1)/.36))} pasadas/cm, frente a ${f(cases[3].p)} con consumos: es una fuente material de incertidumbre.

Modelo preliminar:

pasadas nuevas = 20 × [1 + (gramaje objetivo / gramaje TEBAS − 1) / fracción másica de trama]

m/h nuevos = m/h TEBAS × 20 / pasadas nuevas

El aumento de masa total no puede aplicarse directamente al número de pasadas porque la urdimbre aporta una parte importante del peso.

| Escenario | Pasadas/cm | m equivalentes/h | h por 1.000 m | Más tiempo vs TEBAS | Menos m/h vs TEBAS | Más tiempo vs WARDEN histórico |
|---|---:|---:|---:|---:|---:|---:|
${cases.map(x=>`| ${x.name} | ${f(x.p)} | ${f(x.mh)} | ${f(x.h)} | ${f(x.extraT)}% | ${f(x.lossT)}% | ${f(x.extraW)}% |`).join('\n')}

Las pasadas calculadas son puntos de ensayo, no ajustes de fabricación aprobados. Si se requiere además el ancho del WARDEN, hay que recalcular área, gramaje y rendimiento: el escenario anterior conserva el ancho del TEBAS.

## Traducción a precio

Para el objetivo histórico de ${f(V.gsm)} g/m², la estimación central demanda ${f(cases[3].h)} h/1.000 m, o ${f(cases[3].h-W.h1000finished)} h adicionales respecto de WARDEN II y ${f(cases[3].h-T.h1000finished)} h adicionales respecto del TEBAS actual.

Si C_h es el costo de una hora-telar:

- Costo de tejido por metro equivalente = C_h / (metros equivalentes por hora).
- Incremento frente a WARDEN II = ${f(cases[3].costCoefficient,5)} × C_h por metro.
- Incremento frente a TEBAS = ${f((cases[3].h-T.h1000finished)/1000,5)} × C_h por metro.
- Con margen bruto objetivo M, el incremento de precio atribuible a ese costo es incremento de costo / (1 − M). Un recargo sobre costo usa otra fórmula.

El ${f(cases[3].extraW)}% adicional corresponde al componente de tiempo/costo de tejido frente a WARDEN, no al precio total de la tela. Para cerrar precio faltan costo hora-telar, precio de trama blanca, consumo adicional, costos de acabado y rendimiento vendible. Si se calcula lucro cesante por capacidad ocupada, debe tratarse como criterio comercial separado y evitar sumar dos veces el mismo costo de capacidad.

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
`;
fs.writeFileSync(base+'informe.md',s);
let annex='# Históricos por partida\n\nProducción: todas las partidas normales del histórico disponible por artículo. Calidad: primera normal del histórico disponible. Cohortes independientes; no se deben interpretar como un balance de entrada/salida.\n';
for(const [code,a]of Object.entries(d.articles)){
 annex+=`\n## ${code}: producción\n\n| Partida | Desde | Hasta | Horas-telar | m crudos | m equivalentes | RPM | Eficiencia % | URD/100k | TRA/100k |\n|---|---|---|---:|---:|---:|---:|---:|---:|---:|\n`;
 annex+=a.byPartida.sort((a,b)=>a.partida.localeCompare(b.partida)).map(x=>`| ${x.partida} | ${x.range[0]} | ${x.range[1]} | ${f(x.hours)} | ${f(x.meters)} | ${f(x.finishedEquivalent)} | ${f(x.rpm,1)} | ${f(x.efficiency)} | ${f(x.warp100k)} | ${f(x.weft100k)} |`).join('\n')+'\n';
 annex+=`\n## ${code}: calidad\n\n| Partida | Desde | Hasta | Metros | g/m² | Ancho cm | g/metro |\n|---|---|---|---:|---:|---:|---:|\n`;
 annex+=a.qualityByPartida.sort((a,b)=>a.partida.localeCompare(b.partida)).map(x=>`| ${x.partida} | ${x.range[0]} | ${x.range[1]} | ${f(x.meters)} | ${f(x.gsm)} | ${f(x.width)} | ${f(x.gLinear)} |`).join('\n')+'\n';
}
fs.writeFileSync(base+'partidas.md',annex);
console.log(JSON.stringify(cases,null,2));console.log('Informe y anexo generados.');
