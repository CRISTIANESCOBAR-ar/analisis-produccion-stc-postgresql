# Artículos y desarrollos

Ruta de la aplicación: `/articulos-desarrollos`, en Producción.

## Inicio y fuentes

1. En **Importar y capturar**, capturar `tb_fichas` vigente. Esa captura inicia el historial; no acredita una fecha de vigencia en planta.
2. Elegir el XLSX `rptListaReceitaPadrao.xlsx` (hoja `rptReceitasPadroes`) o su CSV con las mismas 23 columnas. Ambas columnas UM conservan su posición y significado.
3. Previsualizar y aplicar la carga. El archivo original se guarda como bytes en PostgreSQL junto con su SHA-256; las copias originales quedan incluidas en los respaldos de la base.
4. Las futuras cargas normales de `fichaArtigo.csv` conservan la primera imagen de la base y capturan las fichas nuevas dentro de la misma transacción que reemplaza `tb_fichas`. Si la carga falla, se revierten datos e historial. Se conserva la interfaz actual de `tb_fichas`.

No se escribe en Legacy ni se modifica el archivo de origen. Las rutas del módulo son `/api/produccion/articulos-desarrollos`.

## Historial

El esquema se instala idempotentemente desde `backend/sql/articulos-desarrollos.sql` al utilizar el módulo o importar fichas. Las tablas separan importaciones, versiones, punteros actuales y revisiones guardadas. Las versiones y comparaciones no tienen rutas de edición o borrado. Las correcciones recibidas generan otra versión.

Identidad: receta por filial + código completo; ficha por código completo del catálogo STC. Cada receta se captura completa por artículo. El estado actual apunta a una versión, conserva última observación y presencia. El contenido normalizado determina cambios técnicos; usuarios y fechas Legacy determinan cambios administrativos. El orden de las filas y la representación decimal equivalente no crean revisiones técnicas. Una reversión real A → B → A genera una tercera versión.

Una exportación **parcial** reemplaza recetas completas solo de los artículos incluidos y conserva los ausentes. No se admite una receta parcial dentro de un artículo. Una exportación **completa** debe declarar una única filial y marca sus artículos no incluidos como ausentes, sin borrar su historial. La UI impide aplicar un archivo con un estado o alcance distintos de los previsualizados. Una exportación vacía, duplicados ambiguos o cantidades incompatibles se rechazan.

Las líneas de Legacy con concentración/cantidad vacía se conservan como `null`, se informan al importar y no se interpretan como cero. El operador de carga es un nombre informado por el usuario, no una identidad autenticada. El usuario/fecha de modificación Legacy permanece separado en los metadatos de origen. La fecha de captura no demuestra cuándo se aplicó una receta a producción.

## Comparar

Seleccionar independientemente las versiones de ficha y receta de cada artículo. Elegir el mismo artículo a ambos lados permite comparar sus versiones. Se muestran todos los campos de la ficha física y diferencias numéricas cuando se pueden interpretar como tales.

Las líneas de recetas se corresponden por proceso + máquina + insumo; secuencia se muestra y compara aparte. Cambiar el código de un insumo no presupone equivalencia química. Insumos duplicados dentro de un proceso/máquina se rechazan porque no existe una correspondencia inequívoca.

Se debe informar la base de metros representada por los refuerzos/acabado de **cada** receta. No se infiere del lote patrón. Consumo por metro = cantidad de producto / base de metros. En modo kg, esperado por metro = consumo base por metro × peso crudo desarrollo / peso crudo base. En modo metro el factor es 1. El esperado en kg se presenta para la base de metros del desarrollo.

Los baños iniciales se identifican por INI/INIC/INICIAL en el proceso y se distribuyen por su lote patrón. No se les asigna automáticamente el factor de peso: la carga depende del baño de arranque. La identificación debe revisarse al incorporar nuevos procesos de Legacy. Los porcentajes de pick up no vienen en el archivo; las proyecciones por peso suponen el criterio elegido, no una validación del pick up real.

El motor conserva concentración, volumen y cantidad separados. La tolerancia aplica a consumo, no aprueba equivalencia química, diferencias físicas o secuencias. Las observaciones documentan excepciones y validaciones de preproducción.

Guardar una revisión fija las cuatro versiones, configuración y resultado del motor v1. Recibir nuevos archivos no modifica esa revisión. La lista avisa de versiones más recientes o artículos ausentes. Se puede abrir el conjunto original y guardar otra revisión; no se sobrescribe el análisis anterior. La pantalla permite exportar CSV y copiar observaciones.

## Verificación

Pruebas unitarias: `node --test backend/services/articulos.test.js`.

Integración PostgreSQL: establecer `RUN_ARTICULOS_DB_TEST=1` y ejecutar `node --test backend/services/articulos.integration.test.js`. Usa las credenciales de `backend/.env`, crea un esquema temporal `test_articulos_<hex>` y lo elimina al finalizar. No reemplaza tablas de producción.

La trazabilidad empieza con las capturas disponibles. No se reconstruyen ediciones intermedias perdidas en Legacy ni se atribuye una receta histórica a una partida sin evidencia adicional de vigencia.
