WITH base AS (SELECT (
    CASE
      WHEN "DAT_PROD" IS NULL OR "DAT_PROD" = '' THEN NULL
      WHEN "DAT_PROD" ~ '^[0-3][0-9]/[0-1][0-9]/[0-9]{4}' THEN to_date(substring("DAT_PROD" from 1 for 10), 'DD/MM/YYYY')
      WHEN "DAT_PROD" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN substring("DAT_PROD" from 1 for 10)::date
      ELSE NULL
    END
  ) fecha,coalesce(nullif(nullif(trim("REVISOR FINAL"),''),'--'),'Sin revisor') revisor,(
    CASE
      WHEN "METRAGEM" IS NULL OR "METRAGEM" = '' THEN NULL
      WHEN "METRAGEM" ~ '^-?[0-9]{1,3}(\.[0-9]{3})+(,[0-9]+)?$' THEN replace(replace("METRAGEM", '.', ''), ',', '.')::numeric
      WHEN "METRAGEM" ~ '^-?[0-9]+([.,][0-9]+)?$' THEN replace("METRAGEM", ',', '.')::numeric
      ELSE NULL
    END
  ) metros FROM tb_calidad WHERE "EMP"='STC') SELECT fecha::text fecha,extract(isodow from fecha)::int dow,revisor,sum(metros)::float8 metros,count(*)::int registros,count(*) filter(where metros is null)::int metros_invalidos FROM base WHERE fecha>='2026-01-01' AND fecha<='2026-11-25' GROUP BY 1,2,3 ORDER BY 1,3