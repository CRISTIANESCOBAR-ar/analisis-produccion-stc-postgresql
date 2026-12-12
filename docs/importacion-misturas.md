# Importación de recetas Blendomat

El Control de Importaciones incorpora **Detalle de mezclas Blendomat**, desde `C:\STC\CSV\rptMistPadr.csv` hacia `tb_mistura_detalhe`. Se utiliza el mismo flujo individual y masivo de los demás CSV. Reiniciar el backend para registrar el nuevo importador; la estructura se crea en la primera importación.

## Datos y controles

- Se importan únicamente las filas `TOTAIS ID`: componentes por filial/MISTURA, LOTE_FIACAO, proveedor, lote de algodón, cantidad de fardos, kg, HVI, grado, corteza y demás campos originales.
- Los encabezados repetidos y los subtotales no se suman al detalle. Cada receta se valida contra su `TOTAIS MISTURA` en fardos y kg.
- Se rechazan duplicados de ID dentro de una receta, identificaciones inválidas, cantidades inválidas, recetas incompletas y asociaciones ambiguas con LOTE_FIACAO. Un error revierte la importación completa.
- Un HVI ausente o ilegible se registra como advertencia; no se convierte en cero. El archivo original y su informe quedan en `tb_mistura_import_history`, con huella SHA-256, fecha de archivo y fecha de importación.
- Reimportar reemplaza los componentes de las mezclas incluidas en el archivo. Las mezclas históricas que no aparecen se conservan.

La vista `vw_mistura_actual` selecciona por filial la mayor MISTURA generada y su LOTE_FIACAO asociado. Esta es la regla operativa confirmada: la última mezcla es la que se consume. El solapamiento de fechas de recetas anteriores no implica consumos simultáneos. No se modifica automáticamente el lote de hilandería por similitud HVI.

## Archivo comprobado

La muestra disponible contiene 79 componentes, 21 mezclas, 36 subtotales de productor, 21 subtotales de mezcla y 20 encabezados repetidos. Se importan 79 filas y se omiten 77. La última mezcla del archivo es 252, asociada al lote de hilandería 141.

Las fechas de exportación e importación permiten conocer la antigüedad del dato; importar un archivo no actualiza el sistema corporativo. Esta etapa prepara la receta para conciliarla con `tb_est_mp`: aún no calcula días de cobertura ni garantiza continuidad de calidad. Eso requiere stock y reservas conciliados, consumo y calendario de producción.

## Matriz al inicio de Informe de Planta

`GET /api/produccion/fibra-overview/stock` consulta el stock importado y las últimas mezclas por filial. La vista muestra proveedor, pila, grado, color, clasificación de micronaire, lote, tamaño, stock y fardos por receta; luego, 31 fechas con el saldo acumulado. El usuario puede cambiar la fecha inicial, las cargas diarias (1 a 20) y la base física/disponible. Es un escenario explícito de consumo de lunes a sábado. Los domingos son descanso de hilandería: la columna se identifica como Dom y conserva el saldo anterior sin descontar cargas, incluso si la proyección comienza un domingo. No se infiere una frecuencia real del archivo.

Los saldos proyectados negativos se conservan y resaltan como faltantes. El stock físico no descuenta reservas; el disponible conserva el saldo informado por el sistema. Las dos bases no se suman ni se descuentan otra vez. No se informa autonomía completa si un componente carece de stock identificado de forma única. El enlace valida ID cuando está disponible, proveedor y lote exacto, grado, color y clase informados. Si la tabla de stock no retiene el ID corporativo, exige una coincidencia única por los restantes atributos; nunca utiliza el id autogenerado como ID corporativo.

La matriz requiere importar primero rptMistPadr.csv. En ausencia de esa importación muestra la acción pendiente y no sustituye datos por un ejemplo.

## Verificación

`node --test services/misturaImport.test.js` desde backend ejecuta las pruebas locales. `MISTURA_IMPORT_PG_TEST=1` habilita la prueba PostgreSQL en un esquema temporal dentro de una transacción revertida; `MISTURA_IMPORT_SAMPLE` permite comprobar además el CSV real por el flujo normal de importación y sus metadatos. No deja tablas ni datos de prueba persistidos.


## Subtotal final compacto del exportador corporativo

El archivo puede terminar con TOTAIS MISTURA de 31 campos frente a las 42 columnas del encabezado: conserva las primeras 30 posiciones (hasta QTDE_MIST) y coloca el selector al final, omitiendo los campos no aplicables de componentes. Se reconoce únicamente cuando la fila comienza con TOT MIST:, termina con TOTAIS MISTURA y coincide exactamente con ese esquema. Se normaliza en memoria, sin modificar el CSV original; compactTotals registra la cantidad. El subtotal sigue validando los fardos y kg del detalle. Cualquier otra fila corta/larga, incluidos componentes truncados, se rechaza indicando línea y cantidad de campos.

## Revisión y autorización de cambios de columnas

El aviso de Control de Importaciones incluye rptMistPadr y compara el encabezado normalizado con el último formato autorizado (las 42 columnas originales si no hay autorizaciones). Las columnas internas de auditoría no se comparan con el CSV. Se muestran nuevas y faltantes; los subtotales compactos no son cambios de columnas porque no modifican el encabezado.

Toda importación de mezclas, individual o masiva, se bloquea si el formato cambió. El usuario debe revisar «Sincronizar Columnas». Se agregan columnas nuevas TEXT y se registra el encabezado autorizado en tb_mistura_schema_approvals con fecha, archivo y diferencias. Los valores nuevos se conservan tanto en su columna como en el registro original. Las columnas ausentes no se eliminan de PostgreSQL: las opcionales quedan en NULL al reimportar. FILIAL, MISTURA, NOME_PRODUTOR, LOTE_FIACAO, QTDE, PESO, LOTE, ID y SELETOR son indispensables y su ausencia no es autorizable. Se valida el archivo completo antes de aceptar el formato. No se aprueban automáticamente diferencias detectadas.
