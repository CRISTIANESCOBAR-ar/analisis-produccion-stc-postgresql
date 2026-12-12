# Telares a revisar

Vista: `/telares-a-revisar`, menú **Producción → Telares a revisar**. API de solo lectura: `GET /api/produccion/telares-revision`.

Implementada el 4 de diciembre de 2026. Todos los telares son del mismo modelo, según confirmación del usuario; no se filtra ni compara por modelo.

## Cálculo

- Fecha de corte: ayer en Argentina por defecto; seleccionable hasta hoy.
- Período reciente: siete días inclusive. Referencia histórica: los 28 días anteriores, sin solapamiento.
- Producción: filial 05, selector TECELAGEM, metraje positivo. Eficiencia = suma de PONTOS_LIDOS / suma de PONTOS_100% × 100, solamente pares válidos. Los registros incompletos se informan. No se promedian porcentajes.
- Calidad: EMP STC, primera y segunda, metraje positivo. Se usa DT FIM TEC y se exige DAT_PROD hasta el corte. No se utiliza la fecha de revisión como sustituto de la de tejido. Las fechas de fin pueden concentrar una partida completa; no son una reconstrucción de los metros tejidos por día.
- Segunda total = metros de segunda / metros revisados de primera y segunda. Retalhos excluidos.
- La alerta usa solamente segunda atribuida a tejeduría: sector histórico GRP_DEF; catálogo de códigos como respaldo cuando falta el sector. Desconocidos y otros sectores se muestran sin atribuirlos al telar.
- Se aprovechan las equivalencias ya validadas de planta: producción 035074, calidad 5074 → Telar 74. Se informan códigos sin equivalencia y calidad sin fecha de tejido.
- Comparables de eficiencia: otros telares del período reciente con el mismo artículo, trama y base de urdimbre no vacíos. La referencia pondera cada combinación por los puntos teóricos del propio telar, excluyéndolo del grupo. Exige volumen mínimo de pares y al menos 50% de cobertura del propio denominador para alertar. El cambio histórico sin ajustar por mezcla de artículos se identifica como tal en los criterios.

## Umbrales orientativos, ajustables en pantalla

Valores iniciales: eficiencia 85%, segunda de tejeduría 3%, mínimo 500 metros por indicador y tres días medidos para eficiencia. Calidad requiere volumen; no exige tres fechas distintas de fin de partida. Los umbrales no se presentan como metas oficiales. Cada indicador se evalúa por separado; ausencia de datos no equivale a cero defectos.

Puntaje acumulativo: eficiencia bajo umbral 25; caída histórica de cinco puntos 15; caída frente a comparables de cinco puntos 15; segunda de tejeduría elevada 30; aumento histórico de dos puntos 15; repetición de eficiencia baja durante los días mínimos 10. Prioridad alta desde 55, media desde 25 y seguimiento para puntajes positivos menores. Desempate por metros de segunda de tejeduría. El puntaje no es una probabilidad de falla ni un diagnóstico mecánico.

## Validación y continuidad

El botón **Descargar informe PDF** genera un archivo local con la captura consultada, el filtro de telares elegido y los umbrales efectivamente aplicados. Incluye resumen, ranking, advertencias de datos excluidos y fichas con tendencias, motivos, defectos y partidas de los telares con recomendación incluidos en el filtro. No hace una consulta adicional ni modifica la base. Se deshabilita durante la consulta o generación, sin resultados y cuando hay criterios pendientes de aplicar. La generación usa jsPDF bajo demanda y no necesita un servicio de conversión externo.

El segundo botón **Informe de prioridades PDF** conserva el detallado y agrega una versión ejecutiva de dos o tres páginas. Selecciona como máximo cinco telares con puntaje positivo dentro del filtro aplicado, ordenados por puntaje, metros de segunda de tejeduría e identificador numérico. No completa la lista con telares sin alertas. La primera página contiene orden de intervención, indicadores, motivos breves y una primera revisión sugerida; las páginas restantes muestran eficiencia y segunda de tejeduría con escalas compartidas, umbrales punteados y fechas sin datos vacías. Se identifica la evidencia insuficiente. Los textos extensos se abrevian, sin agregar páginas; el detalle completo permanece en el otro informe. Si no hay recomendaciones, solo se habilita el informe detallado. El ejecutivo no vuelve a consultar la base ni cambia el puntaje.

El botón **Copiar resumen WhatsApp** conserva el título `PRIORIDADES DE REVISIÓN DE TELARES` y utiliza la misma selección y las mismas señales que el PDF ejecutivo. La fecha es el corte efectivamente aplicado, no la fecha del dispositivo ni un cambio pendiente. Incluye hasta cinco telares, sus motivos principales con valores actuales, emojis y negritas con asteriscos simples de WhatsApp. Respeta el filtro y advierte sobre indicadores con muestra insuficiente. Copia texto al portapapeles; el usuario lo pega y adjunta el PDF. No envía mensajes ni consulta de nuevo la base. Si el navegador impide copiar, ofrece el mismo texto seleccionable para copia manual.

Pruebas: `node --test tests/api/telares-revision.test.mjs tests/api/partidas-telar.test.mjs`; en frontend, `npx vitest run src/components/produccion/TelaresRevision.test.js src/components/produccion/PartidasPorTelar.test.js --environment jsdom`.

La compilación de validación final usa `npm run build -- --outDir ../outputs/telares-review/build-final` para conservar los archivos de distribución existentes. El código debe pasar por el procedimiento habitual de puesta en servicio de la aplicación para aparecer en la instancia publicada.

La validación de solo lectura contra PostgreSQL local, con corte 03/12/2026 y criterios iniciales, encontró 80 telares: cuatro de prioridad alta, 21 con recomendación y 13 con algún indicador insuficiente. Se excluyeron 156 metros revisados sin fecha de fin de tejido. Estos números corresponden a una captura, no a valores fijos de la vista; cambiarán con nuevas importaciones o criterios.
