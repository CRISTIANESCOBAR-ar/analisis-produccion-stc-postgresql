# Control previo de tejeduría

`/import-control` valida `rptProducaoMaquina.csv`, la fuente efectiva de `tb_produccion`, antes de cargar datos. El Excel original debe volver a exportarse a CSV después de completar los datos en origen.

El día requerido es el anterior al día de la importación, calculado en Buenos Aires. Se filtra `SELETOR = TECELAGEM` y se agrupa por filial, fecha base de producción, máquina y turno. Se suman todas las partidas de cada turno usando `TEMPO LEIT MIN`; las columnas repetidas `TOTAL MINUTOS TUR` no intervienen.

La configuración `backend/config/tecelagem-import.json` contiene el padrón inicial verificado: filial 05, telares 035001 a 035080. Debe actualizarse ante altas, bajas o cambios del calendario de trabajo. Cada telar debe informar 480 minutos para cada turno A/B/C y 1440 minutos diarios (tolerancia 0,01 min). Una parada debe estar informada dentro de ese tiempo; producción cero no excluye un telar del padrón.

Se bloquea ante máquinas o turnos ausentes, minutos insuficientes o excedidos, números/fechas inválidos, columnas requeridas ausentes o duplicadas y máquinas fuera del padrón. Si falta el día completo, se muestran todos los telares y turnos como ausentes.

La pantalla muestra fecha, conteos, filial, telar, turno, estado y minutos informados/esperados/faltantes. Refrescar vuelve a analizar el archivo. Actualizar y Forzar Todo quedan bloqueados antes de iniciar el lote; también se bloquea Forzar de producción. Las cargas individuales de otras tablas siguen disponibles.

El backend aplica el mismo control a las rutas de lotes y dentro de `importCSV` para producción, incluso en cargas forzadas o reimportaciones. Los rechazos devuelven HTTP 422 y `productionValidation`; no se borran ni cargan registros de producción. La carga utiliza una copia temporal de los mismos bytes validados y registra la fecha de modificación de esa copia de origen.

Este control comprueba cobertura temporal. No certifica que puntos, metros y paradas estén actualizados si el origen ya informa todo el tiempo.
