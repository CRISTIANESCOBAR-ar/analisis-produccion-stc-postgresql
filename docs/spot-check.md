# Spot Check — tarjetas y captura

Catálogo de referencia para consultas de códigos y descripciones:
[Catálogo de defectos](catalogo-defectos.md), con la lista completa suministrada
por el usuario el 16/11/2026 (234 registros). No sustituye los snapshots históricos.

Vista `/spot-check`, en Control de Calidad. Referencia visual y funcional:
`D:\STC\mod_SQL_SpotCheck.bas`, entregado el 08/11/2026. Se respetan Segoe UI,
blanco, bandas grises, entradas `#fff9e6`, metadatos, observaciones y firmas.
La versión entregada del módulo imprime una pieza por página; la vista incorpora
ese criterio en sus estilos de impresión.

Consultar una partida permite previsualizar las tarjetas. **Iniciar auditoría**
crea una copia de los originales en `tb_spot_check_auditorias`; **Guardar cambios**
persiste los hallazgos del auditor. Se puede retomar desde el historial o mediante
`?auditoria=<uuid>`. El guardado es explícito, con aviso de cambios pendientes y
control de versión para evitar sobrescribir otra ventana.

Los originales se consultan desde PostgreSQL (`tb_calidad`, `tb_defectos`, stock
opcional). No se requiere el XLSX diario ni se modifican las tablas importadas.
Las piezas con tramos suman metros y promedian `PONTUACAO`, como la macro; se
comprueba su coincidencia con la suma del detalle. Un nulo original solo se toma
como cero si existe el registro explícito de defecto 000 con cero puntos.

## Orden

Se adopta la hipótesis operativa solicitada: invertir la secuencia del revisor
porque registra los defectos a medida que los detecta. No se agrupan códigos
repetidos ni se ordena por código. La tabla histórica actual no tiene secuencia
de origen. Se captura su orden físico (`ctid` únicamente durante esa lectura), se
invierte por pieza y se congela en la auditoría con posiciones e identificadores
propios. `ctid` nunca se usa como identidad persistente ni prueba de cronología.
Esto NO recupera un orden legacy perdido: una futura importación debe guardar la
posición de origen para mejorar esa base. El snapshot registra `orderAssumed`.

## Captura y cálculo inicial

Las filas del auditor son independientes; pueden agregarse más que las originales.
Código, descripción y puntos son obligatorios para los renglones utilizados al
completar una pieza. Se requieren auditor, fecha válida, metros y ancho positivos;
una pieza sin puntos requiere confirmación explícita de revisión sin penalizaciones.
Cambiar datos de una pieza completada la devuelve a pendiente.

Las métricas se habilitan solo para piezas completas y válidas. Se reproducen las
fórmulas del módulo suministrado: puntos, `puntos*10000/(metros*ancho_cm)`, desvío
`auditor-revisor` y variación sobre el original. Si el original es cero y el auditor
asigna puntos, se muestra «Sin base». No se consideran indicadores de acierto.

Esta primera etapa no implementa correspondencias, conciliación, referencia
validada ni calificación final. Esos datos deberán conservarse separados de los
originales y de los hallazgos del auditor en la etapa siguiente.

## Validación

Pruebas del servicio: tramos, duplicados, inversión, identidad, puntos pendientes y
superficie. Pruebas HTTP: validación, snapshot inmutable y conflicto de versiones.
Pruebas Vue: vista previa, captura, filas adicionales, cierre, guardado y errores.
Contraste real: 0565513 (19 piezas, 1985 m, 378 puntos) y 0565506 (18 piezas,
1962 m, 129 puntos). Se revisó carga y recuperación de borrador en el navegador.
