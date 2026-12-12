# Vista Situación de Fibra

Vista funcional para validación con usuarios. Nombre: **Informe de Planta**, ruta `/informe-planta`, con botón directo en el sidebar y acceso desde el buscador de vistas. `/situacion-fibra` redirige a la nueva ruta para conservar los enlaces anteriores. El componente contenedor es `frontend/src/components/produccion/InformePlanta.vue`; el módulo de narrativa HVI sigue siendo específico del primer sector incorporado.

## Informe y gráficos (segunda iteración)

### Formato editorial según referencia PDF

Las compras NFE del período se presentan ahora en una tabla por registro de lote, con fecha de movimiento, productor/NF, lote exacto, kg y MIC, UHML, STR, ELG, SF y UI. No se fusionan sufijos ni se convierten nulos en cero. La interpretación de materia prima se ubica al costado desde 1400 px y debajo en pantallas menores; no se repite en el resto del relato. Los encabezados y correcciones usan Tippy. Pulsar un lote abre la evidencia de la compra correspondiente. La tabla describe compras del período, no altas desde la última visita.

Los kg se muestran redondeados sin decimales; el total se calcula con los pesos originales y luego se redondea. El color se limita a celdas HVI: rojo suave y ! fuera de límites absolutos, ámbar y ~ dentro de la zona de tolerancia inclusiva. Se utiliza la misma versión de configuración que devuelve el optimizador, conservada en la evidencia del informe. No se reproducen las casillas locales de una simulación ni se aplican objetivos de promedio de mezcla como límites individuales. Sin regla o con dato faltante la celda queda neutra. Tippy informa límites y versión; la leyenda identifica el alcance de la referencia.

La tercera iteración utiliza el PDF «INFORME DE PROYECCIÓN DE DESEMPEÑO - LOTES 141 Y 142 (Agregado de CHARATA y COCONNARG)» como referencia de estructura: impacto de materia prima, continuidad de cargas, implicaciones por sector y conclusión operativa. El PDF no se incorpora como fuente de datos ni como instrucciones operativas. No se adoptan sus garantías de eficiencia, eliminación de cortes ni cambios de receta derivados solo de HVI.

La entrada se simplifica a un informe legible, sin encabezados duplicados, contadores, avisos repetidos ni gráficos abiertos. Los controles de alcance, gráficos y evidencia son discretos y se despliegan bajo demanda. Las referencias se reducen a un icono por conclusión. El histórico mantiene su vista de consulta separada. El prompt de Gemini sigue la misma estructura editorial; su ejecución continúa requiriendo autorización explícita. La lectura local también se reorganizó con ese formato y se etiqueta sin atribuirla a IA.

La entrada principal presenta cuatro bloques narrativos y tres gráficos complementarios: STR, UHML y SF. Las series están separadas por lado, con hasta ocho cargas del período por lado; los ejes se ajustan a los valores y no representan tolerancias. Un valor con cobertura incompleta se omite del gráfico y no se une atravesando el punto faltante.

El alcance inicial es siete días anclados a la última fecha registrada, más hasta veinte cargas sin ingreso completo confirmado/programadas. Se indica el total y el subconjunto incluido. Este alcance es un informe de período, no novedades personales. El resto del histórico permanece en la pestaña de exploración.

La lectura local se genera al abrir sin enviar datos fuera de la PC. Gemini requiere pulsar su botón y autorizar el envío después de revisar el destino y los campos. La revisión automática de permisos exigió esta separación al bloquear la apertura con envío automático de datos internos. No se ejecutó esa generación externa durante la validación.

Los informes conservan su evidencia/versiones en `outputs/fibra-reports`; los de Gemini se reutilizan para idénticos datos/modelo/alcance. No es aún un trabajador que precalcule después de importar: la preparación ocurre al consultar el informe. Cada referencia o punto del gráfico abre la copia de datos utilizada en esa versión, con componentes, valores registrados efectivos y metadatos de correcciones locales, incluidos valores originales cuando están informados. Se puede descargar el informe y su evidencia en JSON. La exploración general consulta el histórico actual, que puede diferir de esa copia.

## Flujo diario

1. Consultar compras y cargas reales del histórico importado, o elegir explícitamente el ejemplo del TXT.
2. Revisar fecha de importación y calidad de la información. La hora de consulta no equivale a la hora del proceso ni a la de importación.
3. Filtrar compras/Blendomat, buscar productor, documento, mezcla o lote, y abrir el detalle de composición y HVI ponderado.
4. Para cargas con entrada confirmada, comparar con la entrada anterior registrada del mismo lado.
5. Tomar el histórico como referencia cuando termine la primera revisión. Desde entonces las entidades nuevas o con versión distinta se muestran como novedades hasta marcarlas revisadas.

La consulta se actualiza cada 60 segundos mientras la vista permanece abierta. Una consulta fallida conserva la información anterior con aviso. No se modifica la tabla de fibra ni se ejecutan importaciones desde esta vista.

## Límites explícitos

- HVI describe los promedios de componentes registrados, sin distribución individual por fardo ni predicción entrenada.
- La gravedad industrial requiere especificaciones por destino; esta entrega identifica problemas de información y diferencias descriptivas.
- Seguimiento y lectura se guardan en localStorage de este navegador, separados para ejemplo y datos reales. No es todavía bandeja por usuario, ni auditoría central de eventos. Borrar almacenamiento pierde esa referencia. Cambiar de navegador/equipo no conserva lecturas.
- La comparación de versiones recupera diferencias persistentes aunque el movimiento sea anterior a la última visita. No reconstruye cambios intermedios entre exportaciones/consultas ni interpreta desapariciones como anulaciones.
- La clave de compra para presentación es productor + NF + fecha de movimiento. Cambiar esos campos puede producir una entidad nueva: el seguimiento central deberá resolver identidad con el contrato de origen completo. Las identidades incompletas se señalan.
- No se estima qué carga está trabajando ahora ni su agotamiento. Fechas y horas de entrada contradictorias no se ordenan como entradas confirmadas.
- Se consultan los valores de `vw_calidad_fibra_efectiva` y se avisa sobre correcciones locales. No se crean esquemas ni correcciones desde el endpoint.
- El ejemplo requiere `docs/Calidad_Fibra_Modelo.txt` disponible en el servidor. Su ausencia produce un error, sin sustitución por datos inventados.

## Verificación

- `node --test backend/services/fibraOverview.test.js`: totales reales del extracto, orden temporal por lado, cobertura y nulos, versiones, entradas parciales y contradictorias.
- Desde frontend: `npx vitest run src/components/produccion/InformePlanta.test.js --environment jsdom`: referencia explícita, persistencia de pendientes, separación de modos y errores.
- Compilación de validación: `npm run build -- --outDir dist_test/fibra-preview`; no reemplaza el build existente en dist.

Próxima evolución: identidad central de usuarios, historial de eventos en servidor, reglas industriales aprobadas, interpretación comparativa de compras y vínculos con cardas. La interfaz permite validar antes el recorrido diario con datos existentes.
