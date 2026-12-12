# Conteo de partidas de Índigo por S

El endpoint `/api/produccion-indigo-resumen` conserva `{ s_valores: [{ S, count }] }`.
Cuenta partidas, no filas de producción. Tanto el gráfico mensual como el diario usan ese endpoint.

## Criterio

1. Seleccionar exclusivamente `SELETOR = 'INDIGO'`.
2. Preservar `PARTIDA` como texto de siete dígitos; únicamente quitar espacios externos. No convertir a número ni completar ceros.
3. Consolidar todos los tramos históricos por PARTIDA. Obtener el mínimo timestamp formado por `DT_INICIO` + `HORA_INICIO`, sin usar `DT_BASE_PRODUCAO`.
4. Aplicar el período después de consolidar: desde el inicio del primer día hasta el inicio del día posterior al último, exclusivo. La partida pertenece al día de su primer inicio, aunque termine otro día o mes.
5. Agrupar las partidas resultantes por S. No hace falta calcular el fin consolidado para este resumen de cantidades; ninguna duración se devuelve en este endpoint.

## Datos ambiguos

PARTIDA nula, vacía o distinta de siete dígitos: excluir del conteo. No se agrupan filas sin identificador, no se cuentan como partidas independientes ni se inventan claves. Sin identificador no se puede determinar si son tramos de una misma partida.

Si algún tramo no tiene un inicio interpretable, se excluye la partida completa para evitar asignarla al inicio de otro tramo posterior. Si sus tramos tienen estados diferentes, también se excluye; un S nulo se considera un estado distinto a uno informado. Estas exclusiones son defensivas y no afectan los datos observados.

Se reutiliza el helper SQL de fechas existente (DD/MM/YYYY y YYYY-MM-DD, opcionalmente con hora). Las horas aceptadas son HH:mm o HH:mm:ss, entre 00:00:00 y 23:59:59. No se usa el fallback a medianoche de otro helper local, porque inventaría una hora. El helper de fechas existente no valida exhaustivamente fechas calendarias imposibles; una futura fecha corrupta podría producir un error de consulta y requerir corrección en origen.

## Auditoría de la base local (27/10/2026)

- PARTIDA, DT_INICIO, HORA_INICIO, DT_FINAL, HORA_FINAL, DT_BASE_PRODUCAO y S son columnas TEXT.
- 20.924 tramos INDIGO, 18.640 partidas; 2.284 partidas tienen más de un tramo.
- Cero identificadores nulos/vacíos, de longitud/formato incorrectos o con espacios externos.
- Cero fechas de inicio fuera del formato DD/MM/YYYY y cero horas fuera de HH:mm[:ss]; cero partidas con S contradictorios.
- Ejemplo real: PARTIDA 0516308 inicia el 22/01/2025 00:34, pero DT_BASE_PRODUCAO es 21/01/2025.
- La consulta nueva sobre el historial devuelve E=1, L=77, N=14.956, P=3.443, Q=163: total 18.640.

## Verificación

Desde backend, en PowerShell:

```powershell
$env:INDIGO_TEST_DB = '1'
node --test services/produccionIndigoResumen.test.mjs
```

Usa la configuración PG del backend y una tabla temporal de sesión que oculta tb_produccion; las tablas reales no se modifican. Incluye ocho casos SQL: tramo único, división de turno, medianoche, cruce de mes con filtro del segundo tramo, ceros iniciales, identificadores vacíos, selector/formatos alternativos e información ambigua. Sin INDIGO_TEST_DB=1, la suite se omite explícitamente.

Verificados: ocho casos aprobados (nueve tests contando el contenedor), `node --check backend/server.js` y `npm --prefix frontend run build`. La compilación terminó con avisos de dependencias/CSS y tamaño de chunks. No se reinició ni desplegó el servidor en ejecución.
