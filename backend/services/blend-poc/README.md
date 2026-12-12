# Motor de referencia de stc-mezclas-poc

Copia local incorporada desde C:/stc-mezclas-poc para la proyección de fibra de Informe de Planta. No se modifica el repositorio original ni se requiere que exista en el equipo de ejecución.

- optimizer.js: backend/src/services/blend/optimizer.js de la PoC.
- mixingRules.js: backend/src/helpers/mixingRules.js de la PoC.
- numbers.js: shared/numbers.js de la PoC.
- optimizer.test.mjs: tests/blend/optimizer.test.mjs de la PoC.

Solo se ajustaron las rutas de importación para resolver dependencias dentro de esta carpeta. source-hashes.json conserva las huellas SHA-256 de los tres archivos fuente originales para comparar futuras actualizaciones. El motor anterior de producción se conserva para sus consumidores existentes.

fibraComparison.js selecciona stability-strict (Golden Batch Estricto), activa las reglas configuradas y utiliza el tamaño en fardos de la última MISTURA. Los registros se envían individualmente, con identificadores internos únicos: no se agrupan lotes pequeños ni restos en macro-lotes. No se introduce un umbral arbitrario de fardos. El motor determina qué registros participan en cada bloque y cuáles quedan remanentes.

Ejecutar desde backend: node --test services/blend-poc/optimizer.test.mjs services/fibraComparison.test.js.
