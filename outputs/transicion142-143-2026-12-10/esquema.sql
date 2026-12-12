SELECT table_name,column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND (lower(table_name) LIKE '%parada%' OR lower(column_name) LIKE '%energia%') ORDER BY table_name,ordinal_position;
SELECT * FROM tb_paradas LIMIT 3;
