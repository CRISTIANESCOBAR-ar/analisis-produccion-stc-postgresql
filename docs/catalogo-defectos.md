# Catálogo de defectos

Referencia para futuras consultas de códigos y análisis de calidad, incluido Spot Check.

El archivo [catalogo-defectos.txt](catalogo-defectos.txt) conserva íntegramente la lista entregada por el usuario el 16/11/2026: 234 registros con códigos únicos, separados por tabulaciones y con las columnas originales `COD`, `DESCRICAO`, `LOCAL` y `Local Español`.

## Uso

- Consultar este catálogo para completar las descripciones de códigos. La fuente es la lista suministrada por el usuario; no representa una consulta en vivo a la base.
- Conservar los nombres y valores originales. Los encabezados `LOCAL` y `Local Español` presentan valores como `TEJEDURIA` y `TECELAGEM`, respectivamente; no inferir el idioma ni intercambiar las columnas automáticamente.
- Comparar códigos por su valor numérico cuando tengan ceros a la izquierda, conservando el código original en los registros de auditoría.
- No asignar una descripción por similitud si el código no figura. El código `000` usado en la inspección inicial de Facundo no figura en esta lista; mantener su evidencia histórica separada del código `100 / SEM DEFEITOS` del catálogo.
- Este catálogo define descripciones y sectores. No define puntos, severidades ni umbrales de calidad y no sustituye los registros históricos anteriores a cambios de SEC.

## Códigos consultados en la auditoría de Facundo

| Código | Descripción original |
| --- | --- |
| 309 | FALTA DE FIO |
| 311 | FIO ESTICADO |
| 313 | FIO QUEBRADO |
| 321 | LIGAMENTO ERRADO |
| 386 | TRAMA DUPLA |
