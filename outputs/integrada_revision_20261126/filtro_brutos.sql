-- Consulta de solo lectura. Conserva el prefijo de reproceso:
-- 0-5676.05 y 1-5676.05 son claves distintas.
WITH base AS (
  SELECT p.*,
    lpad(regexp_replace(trim("PARTIDA"), '[^0-9]', '', 'g'), 7, '0') AS clave_partida,
    upper(trim("PROCESSO")) AS estado,
    lpad(trim("FILIAL"), 2, '0') AS clave_filial
  FROM tb_proceso p
), avanzadas AS (
  SELECT DISTINCT clave_filial, clave_partida
  FROM base
  WHERE estado IN ('INTEGRADA', 'EM REVISAO')
)
SELECT b.* FROM base b
WHERE b.estado IN ('TECELAGEM', 'A ENROLAR')
  AND b.clave_filial = '05'
  AND NOT EXISTS (
    SELECT 1 FROM avanzadas a
    WHERE a.clave_filial = b.clave_filial
      AND a.clave_partida = b.clave_partida
  )
ORDER BY b.estado, b.clave_partida;
