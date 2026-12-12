WITH p AS (SELECT (
    CASE
      WHEN "DT_BASE_PRODUCAO" IS NULL OR "DT_BASE_PRODUCAO" = '' THEN NULL
      WHEN "DT_BASE_PRODUCAO" ~ '^[0-3][0-9]/[0-1][0-9]/[0-9]{4}' THEN to_date(substring("DT_BASE_PRODUCAO" from 1 for 10), 'DD/MM/YYYY')
      WHEN "DT_BASE_PRODUCAO" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN substring("DT_BASE_PRODUCAO" from 1 for 10)::date
      ELSE NULL
    END
  ) fecha,"SELETOR" sector,trim("MAQUINA") maquina,(
    CASE
      WHEN "METRAGEM" IS NULL OR "METRAGEM" = '' THEN NULL
      WHEN "METRAGEM" ~ '^-?[0-9]{1,3}(\.[0-9]{3})+(,[0-9]+)?$' THEN replace(replace("METRAGEM", '.', ''), ',', '.')::numeric
      WHEN "METRAGEM" ~ '^-?[0-9]+([.,][0-9]+)?$' THEN replace("METRAGEM", ',', '.')::numeric
      ELSE NULL
    END
  ) metros,(
    CASE
      WHEN "METRAGEM ENCOLH" IS NULL OR "METRAGEM ENCOLH" = '' THEN NULL
      WHEN "METRAGEM ENCOLH" ~ '^-?[0-9]{1,3}(\.[0-9]{3})+(,[0-9]+)?$' THEN replace(replace("METRAGEM ENCOLH", '.', ''), ',', '.')::numeric
      WHEN "METRAGEM ENCOLH" ~ '^-?[0-9]+([.,][0-9]+)?$' THEN replace("METRAGEM ENCOLH", ',', '.')::numeric
      ELSE NULL
    END
  ) enc FROM tb_produccion WHERE "FILIAL"='05'),
prod AS (SELECT fecha,'Índigo' sector,sum(metros) metros,count(*) registros FROM p WHERE sector='INDIGO' GROUP BY 1 UNION ALL SELECT fecha,'Tejeduría',sum(enc),count(*) FROM p WHERE sector='TECELAGEM' GROUP BY 1 UNION ALL SELECT fecha,'Integrada',sum(metros),count(*) FROM p WHERE maquina='165001' GROUP BY 1 UNION ALL SELECT (
    CASE
      WHEN "DAT_PROD" IS NULL OR "DAT_PROD" = '' THEN NULL
      WHEN "DAT_PROD" ~ '^[0-3][0-9]/[0-1][0-9]/[0-9]{4}' THEN to_date(substring("DAT_PROD" from 1 for 10), 'DD/MM/YYYY')
      WHEN "DAT_PROD" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN substring("DAT_PROD" from 1 for 10)::date
      ELSE NULL
    END
  ),'Revisión',sum((
    CASE
      WHEN "METRAGEM" IS NULL OR "METRAGEM" = '' THEN NULL
      WHEN "METRAGEM" ~ '^-?[0-9]{1,3}(\.[0-9]{3})+(,[0-9]+)?$' THEN replace(replace("METRAGEM", '.', ''), ',', '.')::numeric
      WHEN "METRAGEM" ~ '^-?[0-9]+([.,][0-9]+)?$' THEN replace("METRAGEM", ',', '.')::numeric
      ELSE NULL
    END
  )),count(*) FROM tb_calidad WHERE "EMP"='STC' GROUP BY 1),
metas AS (SELECT "Dia" fecha,v.* FROM tb_metas CROSS JOIN LATERAL (VALUES ('Índigo',"Indigo"),('Tejeduría',"Tejeduria"),('Integrada',"Integrada"),('Revisión',"Revision")) v(sector,meta)),
dias AS (SELECT generate_series('2025-01-01'::date,'2026-11-25'::date,'1 day')::date fecha),sectores AS (SELECT unnest(ARRAY['Índigo','Tejeduría','Integrada','Revisión']) sector)
SELECT d.fecha::text fecha,extract(isodow from d.fecha)::int dow,s.sector,m.meta::float8 meta,p.metros::float8 produccion,coalesce(p.registros,0)::int registros FROM dias d CROSS JOIN sectores s LEFT JOIN metas m ON m.fecha=d.fecha AND m.sector=s.sector LEFT JOIN prod p ON p.fecha=d.fecha AND p.sector=s.sector ORDER BY 1,3