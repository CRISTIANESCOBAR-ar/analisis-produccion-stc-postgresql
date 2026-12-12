# Plan de inteligencia operativa y predicción para planta denim

Fecha: 17/10/2026. Estado: propuesta de implementación, sin modelos entrenados ni validación de datos reales en esta revisión.

## 1. Resultado esperado

Al ingresar a la aplicación, cada usuario encuentra qué cambió desde su última visita, qué problemas requieren atención, qué lotes y máquinas pueden verse afectados, quién debe actuar y qué evidencia respalda cada aviso. Puede recorrer desde fardos y mezclas hasta inspección final.

La vista muestra la última situación conocida de la planta. Con archivos CSV no puede certificar el estado físico presente entre exportaciones. Toda tarjeta debe indicar período observado, última importación y vigencia de las fuentes necesarias. Una fuente atrasada genera un aviso de cobertura; nunca un estado verde por ausencia de datos.

Objetivo inicial de rendimiento propuesto: novedades visibles dentro de 60 segundos posteriores a una importación validada, para el volumen acordado en la prueba de aceptación. Medirlo antes de convertirlo en compromiso. La demora de exportación corporativa se informa por separado.

## 2. Base existente y decisiones de alcance

En Producción V2 existen importación CSV, ensayos Uster/Tensorapid, HVI, producción de cardas y OE, producción y calidad de tejido, paradas y residuos, además de cruces y narrativas Gemini. El mapeo está en backend/import-manager.js. Los esquemas históricos de cardas y OE contienen variables útiles, pero no prueban cobertura ni calidad de la base actual.

En C:\stc-mezclas-poc existen análisis de mezclas con recomendaciones, diagnóstico OE y un payload trazabilidad-hilo-v1. Su auditoría Tensorapid documenta problemas históricos de contrato entre archivo y base; verificar su resolución. Reutilizar cálculos y contratos probados, sin copiar ambos sistemas completos ni crear dos motores de alertas.

Antes de programar, definir cuál aplicación será el acceso principal y qué módulos de la otra consume. El motor de eventos, incidentes y modelos debe ser único. No depender de acceso corporativo, sensores nuevos ni servicios de IA externos para operar las alertas.

## 3. Flujo de datos compatible con CSV

1. Recepción manual o desde carpeta local configurable. Registrar archivo, hash, origen, usuario, momento de recepción y período contenido. No leer archivos mientras se están copiando.
2. Guardar una copia original inmutable y una manifestación de importación. Cargar primero en staging; validar columnas, formatos, unidades, identidades, duplicados, integridad y períodos.
3. Aplicar actualización transaccional con política explícita por fuente. Un CSV parcial no significa borrar todos los registros ausentes. Distinguir instantáneas completas, ventanas de fechas y movimientos incrementales.
4. Registrar filas nuevas, corregidas y retiradas, con versión y fecha de disponibilidad. Conservar historia aunque las tablas operativas se reemplacen.
5. Después del commit, publicar un evento duradero mediante outbox transaccional. Un trabajador recalcula únicamente las entidades y períodos afectados. Reintentar tareas fallidas sin duplicar efectos y mostrar el estado de procesamiento.
6. Evaluar reglas, anomalías y modelos autorizados; actualizar incidentes, destinatarios y resumen persistido. El ingreso del usuario lee el resumen, sin esperar a Gemini.
7. Revisar también la antigüedad de las fuentes mediante una tarea periódica: la falta de importaciones no produce eventos de llegada.

Una reimportación idéntica no genera nuevas alertas. Una corrección histórica actualiza el incidente afectado con trazabilidad y se identifica como revisión histórica. No debe presentarse como una nueva falla actual. Registrar si la corrección cambia la evaluación de un modelo anterior.

## 4. Contrato común y trazabilidad

Normalizar fecha de producción, fecha de ensayo, turno, máquina, lado, sector, título y unidad, aplicación urdimbre/trama, artículo, lote y mezcla. Confirmar significado de cada campo con operación; por ejemplo, no asumir qué mide % ROB ni su denominador. Preservar valor original y normalizado.

Cadena objetivo: fardo → mezcla y secuencia consumida → preparación/carda → OE/lado/lote de hilo → urdida/plegador → partida de índigo → plegador de telar → pieza/rolada → inspección final. Adaptar el orden a la ruta real de cada artículo, incluido urdido, teñido y encolado cuando corresponda.

Representar divisiones, mezclas y consumos parciales mediante relaciones con cantidad y vigencia. Un mismo número de lote no garantiza identidad entre sectores. Cada vínculo debe ser confirmado, inferido o desconocido, con evidencia y método. Las relaciones inferidas no justifican por sí solas una retención de producto.

Si falta un vínculo, mantener el análisis local y mostrar la limitación aguas abajo. Incorporar carga manual acotada para relaciones y parámetros críticos que no vienen en CSV, con responsable y auditoría. No inventar caudal, humedad, química o tensiones ausentes.

## 5. Cobertura industrial por etapa

| Etapa | Variables a confirmar en fuentes | Señales y uso operativo |
|---|---|---|
| Fardos y mezclas | HVI: MIC, longitud, uniformidad, resistencia, elongación, fibra corta, color y basura cuando existan; proveedor, cantidades y consumo | Variación dentro de la mezcla y entre secuencias; cambios de proveedor o perfil; riesgo por destino del hilo; verificación de ensayos faltantes |
| Cardas y preparación | Velocidad/RPM, producción, título, CV/CVm con definición del instrumento, desviación de título, ensayos Uster de cinta, desperdicio si está disponible | Deterioro de uniformidad, desviación de título y cambios respecto de régimen estable; separar cambio de producto de deterioro |
| Open End | Cortes naturales y de purga separados, exposición, título, rotor/RPM, torsión/alfa, producción, eficiencia, indicadores de cada robot y lado, Uster y Tensorapid | Aumento de cortes normalizados, caída de eficiencia o empalme, dispersión entre lados/husos, resistencia o elongación desfavorables; diferenciar hipótesis de fibra, preparación, purga y mantenimiento |
| Urdidora | Lotes consumidos, metros, cantidad de hilos, roturas, velocidad y paradas si existen | Roturas por exposición comparable, concentración por lote y riesgo para plegadores posteriores |
| Índigo y encolado | Partida, ruta, lotes, velocidad, paradas, residuos, ensayos y recetas; química, humedad, tensión o pickup solo si se registran | Inestabilidad de proceso, residuos y defectos por partida; cambios de tono y resistencia con evidencia disponible. Declarar cobertura insuficiente si faltan variables de baño o encolado |
| Tejeduría | Telar, artículo, plegador, trama, eficiencia, paradas de urdimbre/trama, velocidad, metros y defectos | Pérdida de rendimiento, repetición del problema entre telares que comparten insumo y separación de causas locales |
| Inspección final | Pieza, partida, defectos, sector atribuido, longitud/área, clasificación y ensayos físicos | Calidad por unidad inspeccionada, concentración por origen, costos si están registrados y realimentación de resultados para los modelos |

No fijar un límite universal de CVm, resistencia o cortes para todos los títulos y aplicaciones. Comparar contra especificación aprobada y cohortes técnicamente comparables. Considerar cambios de máquina, título, artículo, torsión, mezcla, condiciones de ensayo y régimen de trabajo.

## 6. Tres clases de análisis visibles

- Desviación observada: una condición medida incumple una especificación o un límite de control validado.
- Anomalía: el comportamiento se aparta del patrón esperado para condiciones comparables. No implica que se conozca la causa.
- Predicción: un modelo estima un resultado futuro, para una ventana y población definidas, con desempeño validado y cobertura informada.

Gemini puede redactar una explicación a partir de hechos y resultados estructurados. No calcula el nivel de criticidad, no reemplaza el modelo entrenado y no autoriza acciones. Si no está disponible, el resumen y los avisos siguen funcionando con plantillas locales. No enviar identificadores personales innecesarios.

## 7. Primer caso: cortes naturales en OE

Unidad inicial: máquina + lado + título/aplicación + lote + período disponible. Puede ser turno o día; no prometer resolución horaria si el CSV no la contiene.

Primero confirmar si CORT NAT es conteo, tasa o acumulado y qué exposición le corresponde. Solo si es un conteo y se dispone de exposición válida, calcular una tasa como cortes por 1.000 rotor-hora efectivas. Alternativas por kg o longitud tienen otra interpretación y deben identificarse. Si ya viene normalizado, no volver a dividirlo. No evaluar períodos con exposición nula o insuficiente.

Combinar tres señales: límite técnico aprobado, cambio frente a su historia comparable y persistencia. Anexar eficiencia, indicadores de robot, purgas, velocidad, título y ensayos disponibles. Distinguir acumulación real de cortes de un turno más largo o una mayor cantidad de rotores activos.

Ejemplo ilustrativo, sin valores reales: al importar el turno anterior aumenta la tasa de cortes en OE-XX, lado A. Se abre un solo incidente: aviso general resumido para coordinación, aviso técnico para hilandería y aviso a mantenimiento solo si sus condiciones de intervención se cumplen. Calidad recibe seguimiento si hay un lote comprometido. Urdido se incorpora si existe una relación verificable con material pendiente o ya consumido.

Contención propuesta: verificar ensayo y muestra del lote, inspeccionar puntos de hilatura y empalme, contrastar preparación y cambios de parámetros, e identificar material en proceso. Muestreo reforzado, segregación o cambios de velocidad requieren criterios aprobados y decisión del responsable. Registrar acción, momento, material afectado y resultado. El sistema no modifica máquinas automáticamente.

Criterios de aceptación: importar dos veces no duplica; una corrección revisa el incidente; un cambio de título no usa un patrón incompatible; falta de exposición impide una tasa engañosa; la ausencia de un ensayo se ve; cada destinatario tiene su estado de lectura; una recuperación sostenida permite cerrar según política.

## 8. Alertas, usuarios e incidentes

Crear usuarios, roles, pertenencia a sectores y permisos antes de habilitar bandejas personales. Si la aplicación principal ya autentica, integrar con su identidad existente. Verificar autorización en backend, no solo en la pantalla.

Un incidente tiene: identificador, origen de detección, entidad y período, criticidad, evidencia y versión, impacto observado/estimado, vigencia de datos, responsable, destinatarios, estado y acciones. Una matriz configurable decide sectores y personas por regla, gravedad y entidad.

Estados operativos: nuevo, asignado, en análisis, en contención, en seguimiento y cerrado. El estado leído/no leído es individual y separado; leer no resuelve el problema. Permitir reconocimiento, comentario, asignación, silenciamiento temporal justificado y reapertura si recurre.

Niveles: crítico — atención prioritaria por impacto y evidencia; alto — intervención del turno; advertencia — seguimiento preventivo; informativo — cambios relevantes. Una predicción incierta no escala automáticamente a crítico. Separar severidad de proceso y confiabilidad/cobertura del dato.

Agrupar señales del mismo evento para evitar avalanchas. Usar persistencia, histéresis y períodos de enfriamiento. Escalar incidentes pendientes conforme a tiempos acordados por operación. La alerta general y la sectorial son vistas del mismo incidente, no problemas duplicados. Empezar por avisos dentro de la aplicación; otros canales quedan como etapa posterior.

## 9. Pantalla de inicio

Orden propuesto:

1. Hora de última actualización por sector; fuentes vencidas y fallas de procesamiento.
2. Novedades desde la última visita, ordenadas por criticidad, con distinción entre observadas y predictivas.
3. Mis pendientes: incidentes asignados, acciones vencidas y verificaciones requeridas.
4. Cadena de planta: materia prima, cardas, OE, urdido, índigo/encolado, tejido e inspección, con estado y cobertura.
5. Lotes en riesgo y material potencialmente afectado, sin sumar dos veces cantidades compartidas.
6. Evolución frente a períodos comparables y efecto de las contenciones registradas.

Cada tarjeta responde: qué cambió, cuánto, cuándo ocurrió, cuándo se supo, qué se puede afectar, qué revisar y quién lo atiende. El resumen debe indicar si hubo importaciones después de la última visita y conservar incidentes pendientes aunque no sean nuevos.

## 10. Modelos entrenados: plan de validación

No empezar con un modelo universal de toda la planta. Primer candidato: anticipar cortes naturales elevados en el próximo período comparable de OE, usando exclusivamente información disponible antes de emitir la predicción. Si los CSV no dejan margen de anticipación útil, comenzar con detección y cambiar el horizonte o el objetivo predictivo.

Posibles siguientes objetivos: caída de eficiencia OE; exceso de roturas en urdido para un lote identificado; deterioro de eficiencia de tejido; riesgo de defecto final por partida. Cada uno necesita resultado objetivo, vínculo fiable y cantidad suficiente de casos.

Procedimiento:

1. Auditar historia: cobertura por máquina/turno/título, frecuencia, incidentes positivos, cambios operativos, faltantes, unidades y exposición. Evaluar suficiencia por cantidad y diversidad de eventos, no solo por meses acumulados.
2. Definir objetivo y horizonte antes de entrenar; fijar qué información estaba disponible al emitir cada predicción. Si un ensayo se importó después, no puede entrar retrospectivamente como predictor. Antes de existir snapshots, declarar límites de la reconstrucción histórica.
3. Construir ejemplos con variables retrasadas, tendencias y dispersión por períodos comparables. Agregar contexto HVI/laboratorio solo con identidad y disponibilidad verificadas. No usar resultados de inspección futuros para predecir su propia partida.
4. Comparar una regla de operación y un pronóstico simple con un modelo interpretable; evaluar árboles con boosting si los datos lo justifican. Ajustar transformaciones e imputación solo en entrenamiento.
5. Separar entrenamiento, ajuste y prueba final en orden temporal. Evitar fuga entre ventanas solapadas y lotes relacionados; introducir separación temporal según el horizonte. Evaluar generalización a máquinas/lotes nuevos por separado. Congelar la prueba final hasta seleccionar el modelo.
6. Medir precisión y sensibilidad de alertas, falsos avisos por máquina y semana, anticipación útil y calibración de probabilidades; para tasas continuas, error de pronóstico y cobertura de intervalos. Evaluar por título, máquina y régimen. No resumir todo en un porcentaje de exactitud.
7. Acordar antes de la prueba cuánto cuesta omitir un evento y cuánto toleran los usuarios las falsas alarmas. Aprobar el modelo si supera el método simple con utilidad operacional, muestra suficiente y límites conocidos. No inventar ahora metas numéricas sin conocer la frecuencia real de fallas.
8. Ejecutar en sombra: guardar predicciones al llegar datos y contrastarlas con resultados posteriores, sin presentarlas como alarmas operativas. Incluir suficientes eventos; si no ocurren, la validación sigue abierta.
9. Activar con aprobación del responsable de proceso. Guardar versión, variables, datos de entrenamiento, métricas, umbral y predicción emitida. Monitorear cambios de distribución y desempeño cuando llegan resultados; permitir retirar el modelo y volver a reglas.
10. Reentrenar mediante un proceso controlado y revalidar antes de sustituir una versión. Ingresar nuevos CSV habilita inferencia, no implica aprender automáticamente con cada archivo.

El efecto de una contención cambia el resultado observado: registrar intervenciones para no contar toda predicción evitada como falso positivo ni atribuir causalidad solo por una mejora posterior.

## 11. Implementación por entregas y criterios de salida

| Entrega | Resultado revisable | Condición para avanzar |
|---|---|---|
| 0. Inventario y diseño | Diccionario de fuentes reales, mapa de cobertura, identidad/trazabilidad, frecuencia y disponibilidad; elección de aplicación principal | Confirmar significado de cortes y robots, períodos, exposición y primer objetivo con operación |
| 1. Ingesta histórica confiable | Originales, staging, versiones, idempotencia, outbox y control de vigencia | Reimportaciones/correcciones comprobadas; ninguna pérdida silenciosa; actualización medible |
| 2. Piloto OE y bandejas | Reglas acordadas, incidente único, usuarios/sectores, inicio con novedades y acciones | Validación del caso OE con archivos representativos y sin duplicación de avisos |
| 3. Predicción OE | Dataset reproducible, comparación con base simple, validación temporal y modo sombra | Evidencia de anticipación y utilidad; aprobación documentada o decisión de seguir recolectando |
| 4. Extensión de hilandería | Mezclas, cardas y laboratorio ligados a OE | Cobertura de vínculos visible y análisis contextual verificado |
| 5. Flujo hasta calidad final | Urdido, índigo/encolado, telares y piezas; nuevos modelos según datos | Seguimiento de material y contenciones, con resultados trazables |

Las entregas 1 y 2 producen utilidad antes de disponer de un modelo aprobado. El calendario de la entrega 3 depende de la historia utilizable y la frecuencia de eventos, no solo del desarrollo de software. No comprometer una fecha de precisión predictiva antes de la auditoría.

## 12. Arquitectura mínima propuesta

Mantener Vue, Express y PostgreSQL. Agregar módulos delimitados de ingesta/versionado, métricas industriales, evaluación, incidentes/notificaciones y resumen de inicio. Un trabajador con cola persistente en PostgreSQL puede ser suficiente al comienzo; medir volumen antes de incorporar infraestructura adicional.

Para entrenamiento, usar un proceso Python reproducible si conviene a las bibliotecas elegidas. Ejecutar inferencia fuera de la petición de inicio; empaquetar versiones y dependencias. La PC debe estar encendida para procesar: al iniciar, retomar importaciones/tareas pendientes y revisar fuentes atrasadas. Si se necesita operación continua con la PC apagada, hará falta un equipo siempre disponible.

Entidades lógicas nuevas: importación y archivo original, versión de registro, evento outbox, ejecución analítica, definición/versionado de regla, incidente, destinatario, acción y verificación, vínculo de trazabilidad, modelo y predicción. Definir esquema físico después de auditar lo existente.

Pruebas necesarias: archivos duplicados y parciales, correcciones tardías, reinicio después de commit, reintentos, permisos por sector, unidades inválidas, denominadores cero, desfase de fuentes, cierre/reapertura y disponibilidad temporal de variables del modelo. Conservar fixtures sin datos personales innecesarios.

## 13. Primer trabajo concreto

Realizar una auditoría de solo lectura sobre CSV representativos, PAR/TBL y PostgreSQL actual. Entregar: cobertura por período, máquina y sector; significado/unidad de variables; frecuencia y retraso; calidad de vínculos; historia recuperable; y especificación del piloto OE con ejemplos reales anonimizados. Requerir validación humana solo de semántica y decisiones industriales que los archivos no puedan resolver.

El resultado permite elegir una primera regla útil y establecer si ya se puede entrenar el modelo OE o qué datos deben empezar a conservarse. No requiere acceso a los sistemas corporativos.

## Fuentes técnicas

- Código local revisado: backend/import-manager.js; backend/server.js (análisis HVI, narrativa por lotes y cruces de laboratorio); init-db/08-recreate-tb-produccion-oe.sql; init-db/19-recreate-tb-produccion-carda.sql. Los esquemas SQL no sustituyen una auditoría de la base viva.
- PoC: backend/src/routes/hviRoutes.js, dashboardRoutes.js y oeRoutes.js; docs/tensorapid-modelo-plan.md. No se comprobó aquí el estado actual de las reparaciones documentadas.
- Uster, parámetros de calidad del hilo y su aplicación: https://www.uster.com/fileadmin/user_upload/Downloads/2_ValueAddesServices/Usterized/UNB/UNB_No.50_Managing_a_spinning_mill_with_quality_in_mind.pdf
- Scikit-learn, validación temporal: https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html

Las acciones y arquitectura son propuestas para esta planta. Los límites industriales deberán validarse por producto y operación; no se derivan automáticamente de las fuentes bibliográficas.
