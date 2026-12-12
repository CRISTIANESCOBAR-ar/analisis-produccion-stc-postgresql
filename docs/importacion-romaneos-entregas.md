# Entregas de tejido: integración y validación

Implementado y cargado en PostgreSQL local el 20/11/2026. Se amplió `backend/import-manager.js` y la pantalla existente `ImportControl.vue` (`/import-control`, también `/importaciones`). No se agregó otra pantalla ni un importador operativo por comandos.

## Inspección del origen y decisión de identidad

Origen: `C:\STC\Romaneio_Tecido.xlsx`, hoja **lista de tecidos**. SHA-256 del archivo inspeccionado/cargado: `965299815f9630274f864e39ce984e79b15a64ce1b22badf1062ced2cdcc1637`.

El XML declara `dimension=A1`, pero contiene 92.580 filas incluyendo el encabezado, hasta AJ92580. La lectura recorre las celdas reales con SheetJS, dependencia ya utilizada en el frontend e incorporada explícitamente al backend. Una prueba reproduce un XLSX con dimensión falsa.

| Control del archivo | Resultado |
|---|---:|
| Líneas de entrega | 92.579 |
| Romaneos | 2.754 |
| Pedidos | 375 |
| Etiquetas distintas | 92.523 |
| Códigos PECA + SEQ distintos | 92.523 |
| Metros de pieza | 10.407.706,15 |
| Rango de fechas de entrega | 10/11/2025 a 18/11/2026 |

No se usó un corte por fecha de entrega: el archivo contiene datos anteriores a 2026.

| Clave candidata | Distintos | Grupos duplicados |
|---|---:|---:|
| ROMANEIO | 2.754 | 2.653 |
| ETIQUETA | 92.523 | 56 |
| EMP + ROMANEIO + PECA + SEQ | 92.579 | 0 |
| EMP + ROMANEIO + ETIQUETA | 92.579 | 0 |

La identidad de entrega adoptada es **empresa + romaneo + PECA + SEQ**. La etiqueta puede corregirse y es además única dentro del romaneo. Si una etiqueta existente en ese documento cambia de identidad física, la carga se rechaza para conciliar el origen antes de insertar otra entrega. No se usa número de fila, fecha, artículo, cliente o metros como identidad.

PECA tiene 8 dígitos en todas las líneas; SEQ tiene 3. Por ejemplo, `50562506` + `015` = `50562506015`: unidad `5`, partida `0562506`, secuencia `015`. Se preservan los siete dígitos de partida, incluido su primer dígito cuando identifica subpartida/reproceso. Todos los EMP observados son STC y todas las unidades son 5; nuevas correspondencias se rechazan hasta verificarlas.

Las 56 repeticiones de código/etiqueta entre documentos se conservan como eventos de entrega distintos. El archivo no aporta un ID inmutable global que permita distinguir automáticamente una renumeración de romaneo de una nueva entrega de la misma pieza; no se fusionan documentos por etiqueta.

## Modelo y transacción

- `tb_entregas_tejido`: una fila por línea/pieza de entrega, con campos tipados y todos los campos originales en `payload`. Identificadores en TEXT; metros, ancho y puntos en NUMERIC; fechas en DATE.
- `tb_entregas_importaciones`: cada intento, fecha de importación, nombre/ruta, fecha del archivo, SHA-256, estado y reporte completo de conciliación.
- `tb_entregas_cambios`: inserciones/correcciones, antes/después, entrega e importación responsables. Una reimportación idéntica no modifica las filas de entrega ni agrega revisiones de piezas.
- `tb_import_metadata.last_delivery_result`: resultado persistente para la UI. Se conserva la fecha de la última carga aplicada cuando falla una carga posterior. El resultado se mantiene separado de los reportes HVI.
- `backend/sql/romaneio.sql`: esquema idempotente aplicado desde el mismo flujo de importación.

Se toma una copia de los bytes leídos y se validan **todas** las líneas antes de modificar entregas. Encabezados, longitudes, identidad, duplicados, fechas reales, números y totales de cabecera inconsistentes bloquean la carga. La actualización de datos, revisiones, conciliación y metadata aplicada ocurre en una transacción con bloqueo asesor para serializar cargas. Si falla, se revierte y se registra el intento rechazado en una transacción separada. Nunca se borra por ausencia en una exportación.

Se comparan hashes de contenido normalizado y solo se actualizan cambios reales, incluidos cliente, pedido/ítem, etiqueta, artículo, calidad, metros, fechas y campos adicionales. El estado del archivo se compara por SHA-256, sin depender solamente de su fecha de modificación. Una corrección histórica se procesa igual que cualquier fila nueva.

## Significado de los campos y controles

La primera columna METROS (K) es `metros_documento`; se conserva como control, nunca se suma repetidamente. La segunda (Z) es `metros`, correspondiente a la pieza. El CSV generado las llama `METROS_DOCUMENTO` y `METROS_PIEZA`. También se acepta el encabezado original con dos METROS en sus posiciones exactas.

PEDIDO se guarda como pedido; ROMANEIO como romaneo. No se crea ninguna factura ausente. DATA se guarda como fecha de entrega/expedición STC, sin atribuirle significado de facturación. DT.REVIS. se conserva aparte.

Se concilian, por empresa/romaneo y empresa/pedido, líneas, códigos físicos distintos y metros del archivo contra **las mismas claves importadas** en PostgreSQL. Así, una exportación parcial no se compara con entregas ajenas a su alcance. El reporte descargable contiene todas las conciliaciones.

Hay **151 romaneos con diferencias** entre el total declarado y la suma de metros de pieza; todos son de tipo DIVERSAS. Los datos disponibles no justifican equiparar o corregir esas magnitudes. Se preservan ambos valores y se muestran las diferencias como advertencias; no son diferencias entre el archivo y PostgreSQL.

Se importaron todas las calidades/tipos:

| QUAL | PECAS | Líneas | Metros de pieza |
|---|---|---:|---:|
| 1 | GRANDE | 81.170 | 9.656.030,10 |
| 1 | DIRECIONAD | 6.659 | 443.581,00 |
| 1 | AMOSTRA | 51 | 935,20 |
| 2 | DIVERSAS | 4.396 | 302.306,00 |
| R | DIVERSAS | 303 | 4.853,85 |

Los filtros analíticos QUAL=1 y PECAS=GRANDE corresponden a consultas posteriores (`calidad='1' AND tipo_pieza='GRANDE'`), nunca a la importación.

## Trazabilidad y clientes

`v_entregas_trazabilidad` conserva una fila por entrega. Vincula calidad por empresa + partida completa + últimos 3 dígitos de PEÇA + etiqueta + artículo; defectos por FILIAL normalizada a unidad + partida completa + PECA de 3 dígitos + etiqueta + artículo. Cada origen se agrupa antes del JOIN. Las revisiones y defectos quedan como arrays JSON, con cantidad de filas de origen; no se suman puntos repetidos de revisiones ni se multiplica el puntaje entregado por los defectos.

En la base real, 92.352 líneas tienen coincidencia con calidad y 86.891 con defectos. Las demás permanecen disponibles sin inventar coincidencias. El cruce completo conserva **92.579 líneas, 10.407.706,15 metros y 581.325 puntos de entrega**, iguales a la tabla base.

`v_entregas_por_partida` ofrece entregas agregadas por empresa/unidad/partida/artículo/cliente original para alimentar los cruces existentes de producción e hilatura. Para filtros por calidad/tipo, filtrar las líneas antes de agregarlas. No se eliminó ni se redujo el primer dígito de partida para forzar coincidencias. No se encontró un modelo persistente de reclamos en el repositorio; entrega ID, código físico completo y etiqueta quedan disponibles para que los reclamos referencien la entrega concreta. Este cambio no crea ni infiere reclamos.

`cliente_original` nunca se reemplaza por alias. `tb_entregas_contexto_cliente` registra las relaciones explícitamente informadas por el usuario, con contexto y fuente: KATALINA/KATALINAS/BUNADER como alias contextuales de TEXTIL KATALINA S S.A.; LV Jeans/Rumaju como clientes finales de Katalina; LISCIO MAXIMILIANO ARMANDO como atención comercial. Esta tabla no fusiona cuentas ni se une automáticamente a las entregas. La selección y el análisis comercial continúan fuera de esta integración.

## Operación desde la interfaz habitual

1. Abrir la vista de importaciones existente y usar su carpeta habitual (localmente `C:\STC\CSV`).
2. La misma grilla contiene **Romaneos/Entregas**, su archivo, hoja, estado y última carga aplicada. Usar Actualizar, Forzar por tabla o Forzar todas, como para los otros datos.
3. Si está disponible el Excel y es al menos tan reciente como el CSV, esa misma acción lo lee y genera/renueva `Romaneio_Tecido.csv` en la carpeta seleccionada. Localmente busca el Excel en esa carpeta y su padre; `ROMANEIO_XLSX_PATH` permite configurar otra ruta. No se necesita abrir Excel ni ejecutar scripts.
4. Si solo está disponible el CSV hermano, se usa el mismo validador y el mismo upsert. No hay otro camino de carga. El CSV se escribe de forma atómica y conserva la fecha del origen para evitar ciclos de archivo desactualizado. Un fallo al escribir ese cache se muestra como advertencia persistente sin invalidar los datos conciliados en PostgreSQL.
5. La pantalla y el resumen muestran nuevos, actualizados, sin cambios, rechazados, errores y última importación. El panel permite descargar el control completo por romaneo/pedido. Una carga rechazada mantiene la fecha de la última carga aplicada; después de corregir el archivo puede reintentarse desde esa vista.

El CSV hermano no existía en `C:\STC\CSV` durante la inspección. Fue generado por esta misma integración (30.618.528 bytes); no se modificaron los exportadores externos de Access. Se acepta también un CSV original exportado con los 36 encabezados y los dos METROS originales, con coma o punto y coma, UTF-8 o Windows-1252. Un esquema distinto se rechaza, sin sincronizar columnas genéricas contra el modelo tipado.

En contenedor se mantiene `/data/csv` como carpeta operativa. Compose añade `/data/xlsx` de solo lectura; configurar `STC_XLSX_HOST_PATH=C:/STC` y `STC_CSV_HOST_PATH=C:/STC/CSV` al desplegar desde ese host. El valor predeterminado del montaje XLSX es `./csv`, por lo que el funcionamiento con CSV solamente sigue disponible. Las cargas normales requieren únicamente los botones existentes. El código actualizado de backend/frontend debe estar ejecutándose para visualizar esta nueva fila.

## Pruebas y resultados

La carga real se ejecutó a través de `importCSV`, la misma función usada por los endpoints de la UI:

| Ejecución | Nuevos | Actualizados | Sin cambios | Rechazados | Metros |
|---|---:|---:|---:|---:|---:|
| Inicial | 92.579 | 0 | 0 | 0 | 10.407.706,15 |
| Reimportación idéntica | 0 | 0 | 92.579 | 0 | 10.407.706,15 |

El estado final del importador es `UP_TO_DATE`. Cada grupo por romaneo y pedido coincidió con el archivo. Las correcciones de prueba se hicieron en un esquema temporal separado, sin alterar las entregas reales.

- `backend/services/romaneioImport.test.js`: 14 pruebas con PostgreSQL habilitado. Incluyen dimensión XLSX falsa, columnas METROS duplicadas, ceros iniciales, subpartidas, formatos regionales, todas las calidades/tipos, claves duplicadas, reimportación idéntica sin modificar filas/auditoría, corrección de metros/cliente con antes/después, exportación parcial, fechas históricas tardías, concurrencia, error durante escritura con rollback, rechazo de identidad ambigua, multiplicidad de calidad/defectos, generación del CSV con reimportación sin cambios y advertencia persistente ante un fallo al escribir ese cache.
- `frontend/src/components/configuracion/DeliveryImportResult.test.js`: 4 pruebas. Incluyen los contadores/advertencias, el botón Forzar de ImportControl con su solicitud existente, refresco del resultado y visualización de un rechazo HTTP conservando la última fecha aplicada.
- Regresión de los importadores vecinos: stock de piezas, mezclas y HVI sin fallos en las pruebas ejecutadas. La prueba optativa de PostgreSQL de mezclas no se habilitó.
- Compilación de producción del frontend completada, con salida aislada en `outputs/romaneio-ui-build`, conservando el dist preexistente. Advertencias preexistentes de tamaño de chunks/deprecaciones no bloquearon la compilación.

Para desarrollo: desde backend, `RUN_ROMANEIO_PG_TESTS=1` habilita las pruebas PostgreSQL sobre un esquema temporal con la configuración habitual PG_*; sin esa variable solo corren las pruebas puras. No se usan estas órdenes para las cargas operativas.
