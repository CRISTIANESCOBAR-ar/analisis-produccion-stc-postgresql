# Prueba de lectura rápida de stock

La vista inicial de Informe de Planta usa StockFibraSummary.vue. El componente anterior StockFibraProjection.vue se conserva íntegro y se abre desde «Vista anterior» o «Stock y cobertura». Para volver a la presentación anterior por defecto, basta con restaurar la importación y el uso de StockFibraProjection en InformePlanta.vue.

También hay una copia previa de StockFibraProjection.vue y fibraStock.js en outputs/ui-snapshots/stock-fibra-antes-resumen. No se modificaron datos productivos para esta prueba.

El resumen usa stock físico de destino D, sin descontar reservas. Las cargas completas son el mínimo de stock/fardos por componente de la receta vigente; la ausencia de un componente identificado impide informar una autonomía completa. Los kg consumidos son cargas × peso de la receta; los kg remanentes son stock físico total − consumo previsto. El remanente no equivale a continuidad de la misma composición.

El HVI se pondera por kg de componentes, con cobertura explícita para cada variable. Los objetivos de promedio del optimizador (valor_ideal_min y promedio_objetivo_max positivos) se comparan con la mezcla; los límites absolutos y zonas de tolerancia de componentes solo se explican en el tooltip de referencia. No se usan para aprobar el promedio. La evaluación no es una garantía de calidad industrial.

Los detalles se abren bajo demanda: grilla de cobertura existente con descanso dominical, composición de la mezcla y remanente en fardos por proveedor/lote. La grilla anterior conserva sus controles de base, fecha y frecuencia; el resumen declara siempre su base física para evitar confundirlo con el saldo disponible reservado.

## Comparación HVI en tres paneles

A partir de 1351 px, relato, tabla HVI y gráfico se distribuyen en tres paneles; a menor ancho se apilan. El mouse sobre una fila, clic, foco y las teclas Arriba/Abajo/Inicio/Fin seleccionan la variable. Se conservan vista anterior y detalles.

El histórico contiene las seis últimas definiciones anteriores de MISTURA por filial, no seis días. El perfil vigente y el histórico se ponderan por kg con cobertura explícita. La proyección es una alternativa independiente desde el saldo libre actual, limitada al stock físico y descontando las reservas una sola vez; no descuenta además las cargas físicas posibles del resumen. Los saldos negativos se informan como compromisos y no se consumen. No se atribuye automáticamente continuidad de LOTE_FIACAO.

Se reutiliza optimizeBlend en modo standard con objetivos, límites absolutos y tolerancias configurados activos. La vista muestra los primeros seis bloques candidatos; los objetivos se vuelven a evaluar con ponderación por kg, y un candidato que no cumple se marca sin aprobar (incluidos desvíos en variables distintas de la seleccionada). No es un óptimo matemático certificado ni una predicción industrial validada. Las líneas horizontales representan objetivos de promedio; los límites individuales se aplican a la selección y no se dibujan como objetivos de mezcla.

## Actualización del motor: Golden Batch Estricto de la PoC

La proyección usa ahora la copia versionada de stc-mezclas-poc en backend/services/blend-poc, algoritmo stability-strict. Sustituye la política standard descrita anteriormente para esta proyección, conservando el motor anterior de producción para sus demás consumidores. Se usa el tamaño en fardos de la última mezcla activa, todas las reglas configuradas habilitadas y el saldo libre de destino D. Las recetas se buscan y validan con ponderación por kg; los cupos de tolerancia se mantienen por cantidad de fardos según la PoC.

No se agrupan lotes pequeños ni restos, ni se inventa un mínimo fijo de fardos: cada registro conserva identidad y remanente independiente. Registros con igual etiqueta proveedor/lote tampoco se fusionan. La política queda expuesta en la respuesta y en el gráfico. Si la búsqueda no encuentra un bloque que respete la norma, se muestra el diagnóstico y no se dibujan bloques incumplidores como proyección. El histórico y el perfil de la mezcla vigente siguen visibles.

## Secuencia: mezcla vigente y remanente físico

La búsqueda principal deja de ser una alternativa independiente sobre el saldo libre inicial. Primero se calculan y descuentan las cargas completas de la receta vigente por lote; después Golden Batch Estricto recibe los registros físicos remanentes, sin agrupar restos. El consumo en kg usa PESO/stock físico actual de cada registro, con PESO_MEDIO como alternativa, y se verifica stock inicial = consumo vigente + remanente. No se asigna arbitrariamente el consumo de un componente con múltiples registros indistinguibles: se detiene hasta resolver la identidad.

El gráfico incorpora un marcador hueco «Remanente» con el perfil global ponderado del algodón restante. Ese marcador no es una mezcla aprobada. Las recetas futuras se dibujan solo si el optimizador estricto las obtiene. Se añade el detalle «Proyección del remanente» con cantidades iniciales, consumo vigente, cantidades posteriores y restricciones.

Las reservas no se pueden conciliar por carga con estos CSV. Se conserva el saldo disponible original y se muestra un rango condicionado de saldo libre posterior, sin elegir una hipótesis como verdad: mínimo max(0,min(físico posterior, disponible inicial-consumo)); máximo max(0,min(físico posterior,disponible inicial)). El mínimo mantiene reservas; el máximo permite que el consumo atienda reservas existentes. No es disponibilidad confirmada ni habilita a consumir compromisos de terceros. La proyección principal se identifica expresamente como física.

Cuando no hay bloques, se busca evidencia adicional de incompatibilidad de objetivos con un cupo de tolerancia: se maximiza la suma kg×desvío del objetivo para la cantidad fija de fardos, aplicando límites absolutos y un cupo por vez. Si aun esa relajación no alcanza el objetivo, se informa la restricción como demostrable con el stock elegible; un simple fracaso heurístico sin esa evidencia no se presenta como imposibilidad matemática.
