SELECT column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='tb_proceso' ORDER BY ordinal_position;
SELECT * FROM tb_proceso LIMIT 3;
