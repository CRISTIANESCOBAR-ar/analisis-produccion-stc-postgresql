# Stock de algodón y continuidad del lote de hilandería

Análisis de solo lectura del 19/10/2026. Fuentes: C:\STC\rptMistPadr.xlsx; C:\Users\crist\Downloads\mod_SQL_Consulta_DENIM.bas; C:\Users\crist\Downloads\Modelo_Proyeccion_Stock..xlsx; PostgreSQL local, tb_est_mp y tb_calidad_fibra; código existente del optimizador. No se ejecutaron macros ni se modificó la base o la vista.

## Hallazgos de los archivos

El reporte rptMist tiene 156 filas posteriores al primer encabezado: 79 TOTAIS ID, 36 TOTAIS PRODUTOR, 21 TOTAIS MISTURA y 20 encabezados repetidos. Para receta se usan las filas TOTAIS ID; los totales se conservan como controles y no se suman con el detalle. La columna fuente «MISTURA » trae espacios. Hay campos numéricos de QTDE_MIST interpretados como fechas de 1900 en algunas filas de total: no son fechas operativas.

La asociación del archivo es filial 05 / lote de hilandería 141 / mezclas 250, 251 y 252. La receta de 252 suma 55 fardos y 11.237,4356 kg; la 250 suma 52 y la 251 suma 33. El archivo registra períodos solapados: 250 y 251 del 30/09 al 17/10; 252 del 14/10 al 19/10. Regla operativa confirmada: la última MISTURA generada es la que se consume. Por ello, 252 es la referencia vigente, asociada a LOTE_FIACAO 141. El solapamiento de fechas históricas no implica consumos concurrentes.

Las fechas de inicio/fin del reporte no identifican por sí mismas lado, instante de consumo ni finalización física. La tabla de movimientos contiene secuencias, fechas/horas y lados, pero existen registros sin entrada confirmada y retrasos posibles. La última MISTURA generada determina la receta vigente; las entradas registradas permiten medir el consumo y la actualidad de los datos.

Los campos QTDE y PESO describen cantidades de componentes de la receta en las últimas mezclas revisadas. QTDE_MIST es una cantidad adicional que debe confirmarse semánticamente antes de usarla como número de ejecuciones: para 252 figura 6, mientras la base revisada contiene SEQ 01 a 04 y solo 01 a 03 con fecha de entrada. No multiplicar automáticamente cada componente por ese número ni sumarlo entre filas.

Los subtotales HVI del archivo están ponderados por fardos. En la mezcla 252, STR del subtotal es 27,754545..., coincide con la ponderación por QTDE. Recalculado por PESO resulta 27,808390... g/tex. No comparar un promedio por fardos con otro por kg como si el cambio fuera industrial. Propuesta: conservar ambos criterios, usar peso para el perfil de masa y mostrar la diferencia de metodología; validar con operación cuál define hoy la continuidad de LOTE_FIACAO.

## Hallazgos de la macro y el modelo

SQL_DENIM depende de la hoja Menu, de una base Access y sus tablas tb_STOCK/tb_MISTURAS, y de MX_DENIM, cuyo origen no está definido en el módulo entregado. El Excel recibido solo tiene la hoja DENIM, referencias de nombres #REF! y la mezcla histórica 161, con vigencia 27/02/2026. Es una referencia del procedimiento, no un pronóstico actual completo.

La macro filtra stock USO=DENIM, relaciona la receta por lote y ordena por grado y antigüedad. La primera columna proyectada resta Stock - Cantidad de receta; las posteriores vuelven a restar esa cantidad. Las fechas avanzan de a un día. Esto supone implícitamente una ejecución de la receta por día si no hay otra conversión en módulos no entregados. No calcula por sí sola kg/día ni cargas/día observadas, ni el perfil HVI futuro ni sustituciones.

En el ejemplo DENIM hay 1.081 fardos de stock y una receta de 41 fardos. Dividir ambos totales daría unas 26 ejecuciones, pero la receta fija se limita a siete ejecuciones completas por LANGELLOTTI lote 644 (37 disponibles / 5 por receta). Los lotes con stock sin participación en la receta no extienden su autonomía. El ejemplo no representa siete días sin confirmar la frecuencia.

## Estado leído de PostgreSQL

tb_est_mp: 27 registros de destino D; 2.175 fardos de stock, 429 reservados y saldo aritmético neto 1.746. Stock físico estimado a partir de cantidad × peso medio: 452.296,72 kg. No confundir estos kg calculados con una nueva pesada.

Hay siete saldos disponibles negativos: CARAM 798 (-13), 803 (-4), 803/1 (-5), 809 (-50); SUDOESTE 799 (-9), 802 (-24), 805 (-22). Son reservas superiores al stock registrado, no algodón negativo. No ocultarlos recortando a cero: deben mantenerse como compromisos no cubiertos hasta conciliar. Sumar solo saldos positivos da 1.873 fardos y 391.868,02 kg estimados; tampoco es una medida suficiente de autonomía porque omite compromisos pendientes de cobertura.

Se detectaron cinco secuencias sin fecha: 169/01, 243/01, 251/22, 251/23 y 252/04. Las antiguas podrían estar pendientes de actualización, anuladas o realmente abiertas; no se puede decidir por fecha vacía. El total de estas filas no concilia automáticamente con los 429 reservados: requieren identidad y semántica de reserva.

Ejemplo físico condicionado: si se destina exclusivamente el stock registrado a la receta 252, sin descontar reservas ni otras mezclas ni cargas en curso, alcanza para cuatro cargas completas de 55 fardos. El primer componente limitante es SUDOESTE lote 805 (38 fardos / 8 por carga). Esto NO constituye disponibilidad libre ni días de producción; sirve para verificar el motor de receta fija. No debe encabezar la UI como pronóstico aprobado.

## Propuesta de cálculo

### 1. Importar la definición de mezclas

Agregar el CSV equivalente al flujo de importación con staging, validación y versiones. Implementación inicial: tb_mistura_detalhe para componentes, tb_mistura_import_history para archivos y vw_mistura_actual para la referencia vigente; conservar filial, MISTURA, LOTE_FIACAO, ID de origen, código/productor, lote de algodón exacto, cantidades, pesos, HVI y período informado. Preservar referencia del archivo y fila. Rechazar duplicidades ambiguas; controlar totales. No inferir posiciones físicas de fardos que no existen en la fuente.

Mantener nombres diferentes: LOTE de algodón, LOTE_FIACAO de hilandería, MISTURA de receta y SEQ de ejecución. Normalizar LOTE_FIACAO frente al alias LOTE_FIAC existente sin perder el original. Vincular con stock mediante identidad validada (material, proveedor, lote exacto y demás discriminantes disponibles), no solo por número de lote. El ID de la receta no se debe confundir con el id autogenerado de tb_est_mp.

### 2. Conciliar inventario y compromisos

Mostrar stock físico, reservas, saldo reportado y compromisos identificados por separado. Alinear la fecha de corte de stock, movimientos y definición. Confirmar si una carga reservada ya está descontada del saldo y si una carga con entrada está descontada del físico. No restar el mismo consumo dos veces. No sumar producto en proceso al algodón disponible para nueva apertura.

Si persiste una inconsistencia, permitir simulación física explícita y mantener el escenario libre como no determinado. No introducir una cifra favorable de días a partir de saldos negativos ocultos. No asumir recepciones futuras sin un dato de compra pendiente y una fecha verificable.

### 3. Identificar el contexto vigente

Seleccionar la mayor MISTURA generada por filial y obtener su LOTE_FIACAO asociado. No seleccionar primero el máximo LOTE_FIACAO ni inferir recetas simultáneas por períodos históricos solapados. El archivo revisado demuestra que el máximo global de lote no es la única regla: mezcla 236 vuelve a lote 118.

La similitud HVI puede respaldar que se continúe un lote de hilandería, pero la aplicación no debe reasignarlo automáticamente. Usar la asociación explícita del sistema y proponer revisión al salir de bandas de continuidad acordadas.

### 4. Escenario A: repetir la receta sin cambios

Para cada componente i, calcular cargas completas = floor(fardos utilizables_i / fardos por carga_i). El mínimo limita la receta. Validar cantidades enteras, identidades y datos antes de calcular. Proyectar la receta vigente sobre el stock conciliado. Las recetas anteriores se conservan como historial, sin atribuirles consumo actual por el solapamiento de fechas.

Cada ejecución consume fardos enteros y recalcula kg con su peso medio. La receta fija conserva el perfil promedio de los componentes registrados bajo esa hipótesis, no garantiza que cada fardo individual ni el proceso conserve su comportamiento.

### 5. Convertir cargas en tiempo

Usar demanda y calendario por lado: cargas/día o kg de algodón alimentado/día; nunca sustituirlo directamente por kg de hilo terminado sin rendimiento y desfase. Tomar la historia de MIST con entradas confirmadas, mostrar período y días cubiertos, y permitir un programa operativo explícito. Escenarios base y mayor consumo dan un rango útil. Un intervalo entre entradas no prueba una duración completa de carga sin conocer inicios/finales y concurrencia.

Días de producción y fecha calendario son resultados distintos. Los fines de semana consumen si el programa de planta trabaja; que no haya exportación no equivale a que no haya producción. Expresar siempre fecha de corte y momento en que la aplicación recibió los datos. Si no hay consumo validado, informar cargas disponibles y no inventar días.

### 6. Escenario B: sostener perfil mediante sustituciones

Cuando se agota un componente, proponer otra receta con el stock remanente. Reutilizar el optimizador como generador de candidatos, agregando bandas respecto de la receta/lote de referencia, restricciones de stock compartido, tamaño de carga y calendario. Evaluar MIC, UHML, STR, ELG y las demás variables aprobadas (UI, SF, color/Rd/+b, madurez, grado/corteza), su cobertura y dispersión entre perfiles.

Las tolerancias de selección del optimizador no definen automáticamente cuánto cambio admite conservar LOTE_FIACAO. Acordar bandas de continuidad y su referencia fija; no permitir que pequeños cambios encadenados alejen progresivamente el perfil sin comparación con esa referencia. Los cupos de fardos en tolerancia y límites absolutos siguen teniendo su propia función.

Separar cuatro resultados: autonomía física indicativa, autonomía de receta actual, autonomía con perfil conservado mediante recetas alternativas, y remanente que exige revisar lote/destino. Un algoritmo heurístico devuelve una solución factible, no una garantía del máximo matemático de días. Identificar versiones y restricciones de cada escenario.

## Presentación antes de las compras

Bloque «Stock y continuidad del lote», con fecha de corte y estado de conciliación; lote de hilandería y recetas consideradas; fardos y kg físicos/reservados; cargas posibles de receta fija; días y fecha de cobertura solo con consumo validado; componente limitante y primera fecha de acción; continuidad de calidad estimada dentro de bandas, alternativa propuesta o dato insuficiente.

Tabla por proveedor/lote: grado, corteza, fardos físicos, reservas, saldo, kg estimados, participación en recetas, autonomía individual y HVI relevante. La narrativa explica el cuello de botella y la decisión; no confunde mucho stock global con continuidad de la receta. El detalle de saldo futuro por ejecución/fecha se abre bajo demanda. Un gráfico compacto puede mostrar el perfil por bloques propuestos y el momento de agotamiento.

La IA redacta a partir de esta simulación y sus supuestos. Los cálculos de consumo, agotamiento y factibilidad se hacen en código determinista. La continuidad de perfil HVI es una proyección de composición, no un modelo entrenado de calidad de hilo o rendimiento de planta.

## Primer alcance recomendable

Importación del CSV de mezclas + conciliación de stock/reservas + receta fija vigente + consumo/calendario explícitos. Después, recetas alternativas con bandas de continuidad y validación técnica. No habilitar un pronóstico de días confiable antes de confirmar QTDE_MIST, semántica de reservas y consumo por lado. Los datos faltantes no impiden mostrar el stock ni los conflictos; impiden presentar una autonomía definitiva.

