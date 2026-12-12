# Parte diario de planta

Primera integración: 29/10/2026. Vista `/parte-planta`. Conserva `/informe-planta` para fibra y Blendomat.

## Flujo

Consultar día (ayer en Argentina por defecto), revisar evidencia por bloque, editar relato y observaciones, marcar cada bloque y aprobar el texto. Copiar habilita el portapapeles de texto; no envía a WhatsApp ni programa mensajes. Actualizar, cambiar fecha o editar revoca la revisión. La revisión es temporal en el navegador, sin auditoría persistente ni usuarios.

El relato local usa plantillas y cálculos deterministas: no es un modelo de IA local. La preparación de evidencia de IA es solo una vista previa. No se realiza ninguna llamada a un proveedor. La clave existente del backend no se lee desde el navegador ni forma parte del payload. Se anonimiza el nombre de revisores en la propuesta para IA.

## Fuentes y cálculos

| Bloque | Fuente | Alcance |
|---|---|---|
| HVI Blendomat | vw_calidad_fibra_efectiva / buildFibraOverview | Última entrada registrada por lado hasta el cierre del día; perfil ponderado por PESO con cobertura por variable. No certifica consumo actual. |
| Cardas | tb_produccion_carda | Día operativo, máquina y título. Kilos y RPM ponderadas por kilos válidos. Acepta fecha DD/MM/YY. RPM no se presenta como velocidad de entrega. |
| OE | tb_produccion_oe / evolucionOE.mjs | Misma ventana de 7 días y reglas de la vista individual. Cortes naturales/kg, última fecha y kilos informados. |
| Uster | vw_uster_ensayos / tb_uster_tbl | Fecha de ensayo; promedio de CVm y Neps+200 por ensayo, máquina, título y lote. |
| Tensorápido | vw_tensorapid_ensayos / tb_tensorapid_tbl | Fecha de ensayo; tenacidad y elongación por ensayo. |
| Urdidora | tb_produccion | Roturas × 1e6 / suma(metros × hilos), únicamente registros con exposición válida. |
| Índigo | tb_produccion / produccionIndigoResumen.mjs | Metros, roturas/1000m y cavalhos; partidas por estado usando inicio único, sin inicios/estados ambiguos. |
| Tejeduría | tb_produccion | Eficiencia por cociente de sumas de pasadas. Roturas URD/TRA × 100 / PONTOS_LIDOS (miles). Resumen del sector y detalle por telar. |
| Paradas | tb_paradas, processo TEARES | Energía con motivo 401, falta de urdimbre por descripción. Duración numérica en minutos, acorde al servicio existente. Totales simultáneos expresados como minutos-telar. |
| Acabamento | tb_produccion / tb_testes | Metros por máquina; ENC URD de ensayos aprobados, ponderado por metros válidos y separado por artículo/máquina. |
| Revisores | tb_calidad | Metros excluyendo retalho; puntos por área de primera calidad. Agrupa pieza, etiqueta, partida, artículo y calidad, siguiendo el alcance de revisión existente. No califica al revisor por calidad del material asignado. |

Los promedios nunca imputan datos ausentes como cero. No se agregan metros de sectores distintos como producción total. Un bloque con registros queda por revisar: no se certifican turnos completos. Los errores de consulta se distinguen de ausencia de registros.

## Nombres coloquiales

`shared/plantaLabels.js`: 050409 → OE 9; 053001 y 035001 → Telar 1; 0000000142 → Lote 142. Acepta identificadores de laboratorio OR07, 007 y 003 LP sin perder el sufijo. Solo cambia visualización; no altera claves de relación. Códigos desconocidos no se atribuyen a una máquina conocida.

Pendiente de confirmar: operación nombra Mercerizadora 125001; la fuente actual contiene 125010. Se conserva 125010 con su identificador, sin equipararlo automáticamente.

## API local

- GET `/api/produccion/parte-planta?date=YYYY-MM-DD`: consulta consolidada, hash de contenido, evidencia y relato local.
- POST `/api/produccion/parte-planta/preparar-ia` con `{date, hash}`: vuelve a consultar y rechaza con 409 si cambió la evidencia. Devuelve propuesta de datos, sin envío externo.

## Pendiente

Autorizar destino y payload de IA; luego integrar proveedor con timeout, validación de respuesta, referencias por bloque y fallback al relato local. Incorporar relaciones verificadas entre mezcla, lote y tela antes de atribuir causalidad. Acordar metas por artículo, cobertura esperada de turnos, identidad de Mercerizadora y criterios de rendimiento ENC URD. Agregar versión breve y exportación del conjunto de imágenes, y después persistencia de revisión e historial de envíos.

## Validación

Pruebas backend con `node --test tests/api/parte-planta.test.mjs`. Pruebas de UI con Vitest y jsdom. Comprobación con datos locales del 28/10/2026, 11 bloques, sin desbordamiento horizontal a 1368×762 y 1900×1200. El informe es largo y utiliza scroll vertical por diseño.

## Matriz de Cardas

El bloque de Cardas debajo de Blendomat integra `tb_produccion_carda.PROD KG/H` y laboratorio `tb_uster_carda_par`, `tb_uster_carda_tbl`, `tb_uster_carda_titulo_tbl`. Cada relación de laboratorio usa equipo (`source_prefix`) y ensayo (`testnr`). Se preserva el identificador completo, por ejemplo STC01_21016.

Fecha productiva local argentina: A 06:00–14:00, B 14:00–22:00, C 22:00–06:00 del día siguiente. Se conserva fecha y hora calendario en el detalle. Matriz por familia y título nominal; una fila de entrega por turno y una fila por recorrida/reensayo. Los reensayos se interpretan como ajustes, salvo observaciones que indiquen control adicional. Las recorridas agrupan cronológicamente el primer/segundo ensayo de cada máquina: el rango horario no confirma simultaneidad.

Entrega muestra el valor registrado o su rango mínimo–máximo dentro del turno, sin sustituirlo por kg producidos/horas. No se asigna entrega exacta a un ensayo porque el registro es por turno. MANUAR se presenta como pasador y no recibe producción de cardas aunque coincida su número. Familias contradictorias quedan sin asignación de producción confirmada.

CVm es el indicador inicial; se pueden seleccionar U, CVm 1/3/10 m y título promedio/CV. Referencia CVm editable, inicial 4% como la matriz de referencia; no se aplica ese umbral a otras variables. Cambiar indicador o referencia revoca revisión del bloque. Los títulos promedio, CV y desvío solo se evalúan con exactamente tres mediciones. Su ausencia no bloquea el informe.

Debajo se presenta una lectura determinista local, identificada como respaldo de IA: identifica resultados fuera de referencia y evolución después de ajustes sin atribuir causalidad a kg/h ni a etapas posteriores. No se envía información a un proveedor. La copia como imagen incluye matriz y lectura y requiere revisión del bloque.

### Panorama compacto de la matriz

La ruta `/matriz-control-uster` de este proyecto conserva el estilo de la referencia: una sola tabla con máquinas en columnas y filas agrupadas por turno y familia, fecha y laboratoristas en celdas combinadas, insignias de turno y reensayo. Kg/h aparece en una segunda línea de cada celda, como contexto de producción del turno, sin añadir filas de entrega. Los resultados del ensayo siguen siendo clicables.

El mismo componente aparece en el parte, con acceso al panorama dedicado. Este acceso consulta solo producción y laboratorio mediante GET `/api/produccion/parte-planta/cardas?date=YYYY-MM-DD`. El resumen breve está debajo de la tabla y se puede desplegar el detalle de ajustes y faltantes. Las pantallas de altura hasta 850px usan filas más compactas; no se ocultan ensayos ni se escala globalmente la página. Validado el 28/10/2026 con las 12 filas y máquinas actuales a 1368×762 y 1900×1200: sin scroll vertical ni horizontal en el panorama dedicado con el detalle de lectura cerrado. Ampliar la lectura o una cantidad extraordinaria de reensayos puede requerir scroll.

### Navegación, vigencia y redondeo

El parte se conserva en memoria mediante KeepAlive, exclusivamente para ParteDiarioPlanta. Volver de la matriz no ejecuta una nueva consulta consolidada ni reinicia borrador, observaciones, revisiones o controles. Se restaura la posición de lectura. Recargar el navegador inicia una sesión nueva; no se guardan informes en almacenamiento persistente.

El enlace al panorama lleva la fecha consultada como query `date`. Allí se puede cambiar de día sin alterar el parte conservado. La consulta ligera GET `/api/produccion/parte-planta/version` compara importaciones y actualizaciones de laboratorio/títulos/configuración al volver y cada dos minutos mientras el parte está activo. Si hay fuentes actualizadas, se ofrece Actualizar este parte: nunca se reemplaza el borrador automáticamente. Actualizar explícitamente conserva el comportamiento de requerir una nueva revisión.

Kg/h se redondea a cero decimales en matriz integrada, panorama, detalle y evidencia del parte. Los cálculos y registros conservan sus valores originales. El contexto por turno mantiene todas las entregas distintas; si hay cambios se muestra un rango y el detalle lista los valores. No se suman tasas kg/h ni se atribuye una entrega exacta a un ensayo sin registro horario de esa relación.
