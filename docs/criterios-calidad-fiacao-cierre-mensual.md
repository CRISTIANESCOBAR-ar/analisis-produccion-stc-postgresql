# Criterios y Parámetros Oficiales: Auditoría y Cierre Mensual de Calidad - Sector FIAÇÃO (Hilandería)

**Destino:** Reutilización para cierres mensuales de calidad (STC) — Cierre Noviembre 2026 y subsiguientes.  
**Fecha de Homologación:** 03 de Noviembre de 2026.  
**Autoridad de Aplicación:** Coordinación Corporativa de Calidad y Gerencia Industrial.  

---

## 1. Parámetros y Metas Oficiales de Hilandería

| Parámetro | Valor Oficial | Fuente de Verificación | Descripción |
|:---|:---:|:---|:---|
| **Meta de Segunda Calidad FIAÇÃO** | **0,15%** | Matriz `/calidad-sectores` (`tb_metas` / `server.js:3671`) | Porcentaje máximo admisible de metros degradados a segunda calidad atribuibles a Hilandería sobre la producción total revisada. |
| **Piso de Primera Calidad de Planta** | **95,50%** | Matriz `/calidad-sectores` | Mínimo admisible de primera calidad global de fábrica (tolerancia acumulada de 2da + retazo de todos los sectores: 4,50%). |
| **Base de Cálculo Pts/100 m²** | **Solo 1ra Calidad** | Disposición Corporativa | Se calculan única y exclusivamente sobre rollos conformes clasificados como Primera Calidad (`QUALIDADE ILIKE 'PRIMEIRA%'` y `tb_defectos.QUALIDADE = '1'`). |
| **Ancho para Cálculo de Superficie** | **Ficha Técnica (`tb_fichas`)** | Disposición Corporativa | Para calcular los metros cuadrados ($m^2$), el ancho **NO** se toma de la lectura del revisor en mesa (`tb_calidad.LARGURA`), sino del ancho nominal oficial registrado en la ficha técnica (`tb_fichas.LARGURA`), garantizando una base estandarizada sin distorsiones por tensión de enrollado. |

---

## 2. Definición del Universo de Defectos de Hilandería

Para filtrar los eventos atribuibles a **FIAÇÃO** en `tb_calidad` (columna `COD_DE`) y `tb_defectos` (columna `COD_DEF`):

```sql
COD_DEF IN ('205','206','207','208','210','211','212','213','214','215','219','220','221','222','223','224','225','226','229','230')
```

### Catálogo de Códigos Homologados:
* **205:** FIO IRREGULAR (CV% general de masa)
* **206:** LARGURA IRREGULAR SSM
* **207:** TRAMA IRREGULAR SSM
* **208:** FIO ESCURO (Fibras contaminadas oscuras)
* **210:** CONTAMINACAO POLIPROPILENO (Fibras plásticas de fardos)
* **211:** CONTAMINACAO DE PES (Poliéster no deseado)
* **212:** TRAMA COM PILOSIDADE
* **213:** SUJEIRA AGREGADA NO FIO DE URDUME
* **214:** SUJEIRA AGREGADA NA TRAMA OE
* **215:** FIO MISTURADO
* **219:** EMENDA IRREGULAR (Empalmes de hilado defectuosos)
* **220:** FAIXA DE TRAMA
* **221:** **TRAMA IRREGULAR (PEDACO)** *(Defecto Crítico #1)*
* **222:** TRAMA IRREGULAR (INTEIRA)
* **223:** **NEPS** *(Defecto Crítico #3)*
* **224:** SUJEIRA AGREGADA NA TRAMA CONVENCIONAL
* **225:** TRAMA IRREGULAR PEDACO TERCERIZADO
* **226:** **MOARE** *(Defecto Crítico #2 - Periodicidad de masa en sargas)*
* **229:** DESENVOLVIMENTO FIACAO
* **230:** FIO ATRITADO

---

## 3. Fórmulas Matemáticas de Cierre Mensual

### A. Porcentaje de Segunda Calidad de FIAÇÃO
$$\% \text{ Segunda FIAÇÃO} = \frac{\sum \text{METRAGEM}_{\text{SEGUNDA, GRP\_DEF='FIACAO'}}}{\sum \text{METRAGEM}_{\text{TOTAL REVISADO (1ra + 2da + Ret)}} } \times 100$$

* **Desvío respecto a la Meta:**
$$\Delta_{\text{Meta}} = \% \text{ Segunda FIAÇÃO} - 0,15\%$$

### B. Densidad de Puntos Oficial (Pts/100 m² sobre Primera Calidad)
$$\text{Área 1ra Calidad } (m^2) = \sum \left( \text{METRAGEM}_{\text{1ra}} \times \frac{\text{COALESCE}(f.\text{LARGURA}, c.\text{LARGURA})}{100} \right)$$

$$\text{Pts/100 m}^2_{\text{1ra (FIAÇÃO)}} = \frac{\sum \text{Puntos}_{\text{FIAÇÃO en 1ra Calidad}} \times 100}{\text{Área 1ra Calidad } (m^2)}$$

---

## 4. Reglas Operativas Confirmadas de Planta

1. **Incompatibilidad de Mezcla de Bobinas (Flame vs Liso):**
   * Queda descartada la hipótesis de mezcla en sala de tejeduría entre hilados lisos y de fantasía (Flame):
     * Los conos/tubos poseen colores y formas de núcleos físicos distintos.
     * El hilado Flame se destina exclusivamente a la Urdidora (Urdimbre); nunca ingresa a la batería de trama de telares de telas lisas.
2. **Discriminación en Ensayos Uster (`tb_uster_par`):**
   * Los hilos **Flame** tienen $CV_m\%$ natural entre $15\%$ y $18\%$ por diseño (efecto programado). Se identifican en la columna `obs` con la palabra clave **`FLAME`** y serie de ensayo `003XX`.
   * Los hilos **Normales / Lisos** se identifican en `obs` con la designación **`Nec`** (ej. `9/1Nec`, `10/1Nec`, `12.5/1Nec`) y deben evaluarse bajo las tolerancias estándar de $CV_m\% \le 12,0\%$.
3. **Puntos Críticos de Causa Raíz en Hilandería OE:**
   * La máquina **Rieter R60 OE 08 (`050408`)** es la hiladora designada para el título **9/1 OE Liso** (trama de CAPRI y TYSON).
   * Monitorear en `tb_produccion_oe` los **cortes naturales (`CORT NAT`)** y los disparos específicos del **canal MO (`mo`)** (Moiré / variaciones periódicas de masa). Un valor $> 10\text{ cortes/turno}$ en el canal `mo` activa alerta inmediata de ensuciamiento de rotor o tobera.
4. **Parámetros Críticos de Fibra en Blendomat (`vw_calidad_fibra_efectiva`):**
   * Para hilados de trama 9/1 OE y superiores:
     * Contenido de Fibras Cortas: **$SF \le 11,00\%$** (un valor $> 11,5\%$ detona ensuciamiento de rotores y Moaré en sargas 3x1).
     * Índice de Uniformidad: **$UI \ge 80,0\%$**.
     * Resistencia de Fibra: **$STR \ge 28,0\text{ g/tex}$**.

---

## 5. Consultas SQL Canónicas para el Cierre de Noviembre 2026

### Consulta 1: Tablero Mensual de Segunda Calidad y Pts/100m² con Ancho de Ficha Técnica
```sql
WITH area_primera AS (
  SELECT 
    to_char(to_date(c."DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM') as mes,
    sum(
      replace(nullif(c."METRAGEM",''), ',', '.')::numeric * 
      coalesce(
        nullif(replace(nullif(f."LARGURA",''), ',', '.'), '')::numeric,
        nullif(replace(nullif(c."LARGURA",''), ',', '.'), '')::numeric
      ) / 100.0
    ) as area_m2_ficha,
    sum(replace(nullif(c."METRAGEM",''), ',', '.')::numeric) as metros_primera
  FROM tb_calidad c
  LEFT JOIN tb_fichas f ON trim(c."ARTIGO") = trim(f."ARTIGO CODIGO")
  WHERE c."EMP" = 'STC'
    AND c."QUALIDADE" ILIKE 'PRIMEIRA%'
    AND c."DAT_PROD" ~ '^\d{2}/\d{2}/\d{4}$'
    AND to_date(c."DAT_PROD", 'DD/MM/YYYY') >= '2026-01-01'
  GROUP BY to_char(to_date(c."DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM')
),
defectos_primera AS (
  SELECT 
    to_char(to_date(d."DATA_PROD", 'DD/MM/YYYY'), 'YYYY-MM') as mes,
    sum(nullif(regexp_replace(d."PONTOS", '[^0-9.]', '', 'g'), '')::numeric) as pts_fiacao_primera
  FROM tb_defectos d
  WHERE d."FILIAL" = '05'
    AND d."QUALIDADE" = '1'
    AND d."DATA_PROD" ~ '^\d{2}/\d{2}/\d{4}$'
    AND d."COD_DEF" IN ('205','206','207','208','210','211','212','213','214','215','219','220','221','222','223','224','225','226','229','230')
    AND to_date(d."DATA_PROD", 'DD/MM/YYYY') >= '2026-01-01'
  GROUP BY to_char(to_date(d."DATA_PROD", 'DD/MM/YYYY'), 'YYYY-MM')
),
calidad_totales AS (
  SELECT 
    to_char(to_date("DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM') as mes,
    sum(replace(nullif("METRAGEM",''), ',', '.')::numeric) as total_metros_planta,
    sum(CASE WHEN trim("QUALIDADE") = 'SEGUNDA' AND "GRP_DEF" = 'FIACAO' 
             THEN replace(nullif("METRAGEM",''), ',', '.')::numeric ELSE 0 END) as metros_segunda_fiacao
  FROM tb_calidad
  WHERE "EMP" = 'STC'
    AND "DAT_PROD" ~ '^\d{2}/\d{2}/\d{4}$'
    AND to_date("DAT_PROD", 'DD/MM/YYYY') >= '2026-01-01'
  GROUP BY to_char(to_date("DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM')
)
SELECT 
  c.mes,
  round(c.total_metros_planta, 0) as mts_total_planta,
  round(c.metros_segunda_fiacao, 0) as mts_segunda_fiacao,
  round((c.metros_segunda_fiacao / nullif(c.total_metros_planta, 0) * 100), 2) as pct_fiacao_real,
  0.15 as meta_oficial,
  round((c.metros_segunda_fiacao / nullif(c.total_metros_planta, 0) * 100) - 0.15, 2) as desvio_meta_pp,
  coalesce(dp.pts_fiacao_primera, 0) as pts_fiacao_1ra,
  round((coalesce(dp.pts_fiacao_primera, 0) * 100.0 / nullif(ap.area_m2_ficha, 0)), 2) as pts_100m2_oficial
FROM calidad_totales c
JOIN area_primera ap ON c.mes = ap.mes
LEFT JOIN defectos_primera dp ON c.mes = dp.mes
ORDER BY c.mes;
```

### Consulta 2: Desglose por Bases de Urdido de Noviembre 2026
```sql
SELECT 
  coalesce(nullif(trim("URDUME"), ''), 'SIN URDUME') as base_urdido,
  count(*) as piezas_noviembre,
  sum(replace(nullif("METRAGEM",''), ',', '.')::numeric) as metros_revisados_nov,
  sum(CASE WHEN trim("QUALIDADE") = 'SEGUNDA' AND "GRP_DEF" = 'FIACAO' 
           THEN replace(nullif("METRAGEM",''), ',', '.')::numeric ELSE 0 END) as metros_segunda_fiacao_nov,
  round(
    sum(CASE WHEN trim("QUALIDADE") = 'SEGUNDA' AND "GRP_DEF" = 'FIACAO' 
             THEN replace(nullif("METRAGEM",''), ',', '.')::numeric ELSE 0 END) / 
    nullif(sum(replace(nullif("METRAGEM",''), ',', '.')::numeric), 0) * 100, 2
  ) as pct_segunda_fiacao_nov,
  string_agg(DISTINCT "TRAMA", ', ') as tramas_usadas
FROM tb_calidad
WHERE "EMP" = 'STC'
  AND "DAT_PROD" ~ '^\d{2}/\d{2}/\d{4}$'
  AND to_char(to_date("DAT_PROD", 'DD/MM/YYYY'), 'YYYY-MM') = '2026-11'
GROUP BY coalesce(nullif(trim("URDUME"), ''), 'SIN URDUME')
ORDER BY metros_segunda_fiacao_nov DESC;
```

### Consulta 3: Monitoreo de Cortes por Moaré (`mo`) en Hiladoras OE Rieter R60 en Noviembre 2026
```sql
SELECT 
  data_producao,
  turno,
  maquina,
  nome_maquina,
  "LOTE PRODUC" as lote,
  "CORT NAT" as cortes_totales,
  mo as cortes_moire,
  l as tramos_largos,
  s as tramos_cortos
FROM tb_produccion_oe
WHERE nullif(trim("CORT NAT"), '') IS NOT NULL 
  AND "CORT NAT" != '0'
  AND data_producao ~ '^\d{2}/\d{2}/\d{4}$'
  AND to_char(to_date(data_producao, 'DD/MM/YYYY'), 'YYYY-MM') = '2026-11'
ORDER BY to_date(data_producao, 'DD/MM/YYYY') DESC, nullif(regexp_replace(mo, '[^0-9.]', '', 'g'), '')::numeric DESC;
```

---

## 6. Procedimiento para Generar el DOCX Actualizado a Cierre de Noviembre

El generador automatizado está ubicado en:  
`c:\stc-produccion-v2\scripts\generate_informe_fiacao.cjs`

Para ejecutar el informe en cualquier momento:
```powershell
node c:\stc-produccion-v2\scripts\generate_informe_fiacao.cjs
```
Este comando toma los criterios corporativos (márgenes de 1 cm, Segoe UI, paginación dinámica, cálculo con `tb_fichas` y exclusión de Flame) y compila directamente:
`c:\stc-produccion-v2\Informe_Gerencial_Calidad_Fiacao_2026.docx`

