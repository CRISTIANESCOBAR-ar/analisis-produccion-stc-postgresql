# Guía de trabajo para STC Producción V2

Esta guía se aplica a todo el repositorio. STC analiza la producción textil. La interfaz usa Vue, Vue Router y Pinia en `frontend/`. La API usa Node.js y Express en `backend/`. Los datos se almacenan en PostgreSQL.

## Al comenzar una tarea

1. Identifica el objetivo, el alcance autorizado y la etapa pendiente. Si el usuario pide solo análisis, mantén el trabajo en modo de lectura salvo la documentación que haya solicitado.
2. Consulta el plan o la guía del módulo en `docs/` y las secciones pertinentes de `README.md`. Limita la lectura al contexto y las dependencias necesarios.
3. Retoma las decisiones documentadas sin pedir que se repita el análisis. Distingue acuerdos, propuestas e implementación comprobada. Si hay contradicciones, explica su impacto y aclara solo lo que impida avanzar.
4. Revisa `git status --short` antes de editar. Respeta los cambios previos y los archivos sin seguimiento. Evita sobrescribir, revertir o incluir trabajo ajeno en la entrega.

## Reutilización y simplificación

- Busca primero las vistas, componentes, servicios, consultas y exportaciones que ya resuelven la necesidad. Justifica cualquier elemento nuevo.
- Mantén una sola definición de cálculo por indicador. Reutilízala en pantallas, informes y exportaciones. Verifica fuentes, unidades, filtros y redondeos antes de unificar resultados.
- Distingue semejanza visual de duplicación de lógica. Antes de fusionar o retirar algo, identifica consumidores, rutas, permisos y funciones que deben preservarse. Documenta la evidencia y los riesgos.

## Alcance y protección de datos

- Respeta las etapas y aprobaciones del plan vigente. En una auditoría, presenta hallazgos y propuestas por separado. Espera la aprobación acordada antes de modificar código productivo o retirar funciones.
- Haz cambios acotados al objetivo. Evita refactorizaciones generales, archivos generados y modificaciones incidentales.
- En auditorías, consulta bases de datos solo con autorización y en modo de lectura. No expongas credenciales ni datos sensibles en código, documentación, registros o respuestas.
- No hagas commits, publicaciones ni despliegues sin autorización.

## Verificación y continuidad

- Ejecuta las pruebas pertinentes al cambio y revisa las diferencias finales. Comprueba los casos límite y la compatibilidad con los flujos afectados. Indica qué verificaste y qué quedó pendiente.
- Usa la documentación del repositorio como memoria del proyecto. Registra avances relevantes, decisiones, evidencias, riesgos y próximo paso en el plan o guía existente del módulo. Evita documentos duplicados y transcripciones del chat.
- Marca una etapa como completada solo cuando haya evidencia. Al cerrar, resume en español el resultado, los archivos modificados y cualquier decisión que requiera aprobación.
