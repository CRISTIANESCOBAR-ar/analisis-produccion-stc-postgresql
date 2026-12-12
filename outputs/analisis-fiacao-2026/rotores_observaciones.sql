SELECT testnr,nomcount,maschnr,lote,time_stamp,obs,nomtwist_value,source_labels,source_settings
FROM tb_uster_par WHERE trim(nomcount) IN ('7','9') ORDER BY to_date(left(time_stamp,10),'DD/MM/YYYY');
SELECT testnr,uster_testnr,ne_titulo,maschnr,lote,time_stamp,assay_at,comment_text,comment,source_labels,source_settings
FROM tb_tensorapid_par WHERE ne_titulo IN (7,9) ORDER BY assay_at;
SELECT table_name,column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND (lower(column_name) ~ 'rotor|tobera|navel|cardina|diametro|diameter|guarn' OR lower(table_name) ~ 'rotor|tecnolog|config_hil|config_oe') ORDER BY table_name,ordinal_position;
SELECT data_producao,maquina,turno,lado,"TÍTULO","LOTE PRODUC",rpm,"RPM CARD",alfa,"TORCAO P METRO","TORCAO P POLEG","T.BOB.","PROD INFORMADA" FROM tb_produccion_oe WHERE filial='05' AND "TÍTULO" IN ('7','9') AND to_date(data_producao,'DD/MM/YYYY') BETWEEN '2026-10-01' AND '2026-11-21' ORDER BY to_date(data_producao,'DD/MM/YYYY');
