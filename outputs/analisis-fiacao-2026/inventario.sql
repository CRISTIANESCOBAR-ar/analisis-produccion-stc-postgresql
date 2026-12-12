SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema='public' AND table_name IN ('tb_calidad','tb_defectos','tb_produccion','tb_produccion_oe','tb_uster_par','tb_uster_tbl','tb_tensorapid_par','tb_tensorapid_tbl','vw_calidad_fibra_efectiva','tb_fichas')
ORDER BY table_name, ordinal_position;
