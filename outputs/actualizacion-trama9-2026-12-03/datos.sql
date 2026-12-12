SELECT "DAT_PROD","GRP_DEF","COD_DE","DEFEITO","TEAR","ARTIGO","PARTIDA","TRAMA","ROLADA","METRAGEM","QUALIDADE","PEÇA","ETIQUETA","LARGURA","NM MERC","DT INI TEC","DT FIM TEC" FROM tb_calidad WHERE right("DAT_PROD",4)='2026';
SELECT "PARTIDA","PECA","ETIQUETA","ARTIGO","COD_DEF","DESC_DEFEITO","QUALIDADE","DATA_PROD",SUM(replace(replace(nullif(trim("PONTOS"),''),'.',''),',','.')::numeric) puntos, count(*) eventos FROM tb_defectos WHERE right("DATA_PROD",4)='2026' AND "FILIAL"='05' GROUP BY 1,2,3,4,5,6,7,8;
SELECT "DT_BASE_PRODUCAO","FILIAL","SELETOR","PARTIDA","ROLADA","ARTIGO","MAQUINA","METRAGEM","TRAMA REDUZIDA 1","TRAMA REDUZIDA 2","LOTE FIACAO","MAQ FIACAO","RUPTURAS","RUP FIACAO","RUP URD","PARADA TEC TRAMA","BATIDAS","PONTOS_LIDOS","PONTOS_100%","TEMPO","TEMPO LEIT MIN","TOTAL MINUTOS TUR","TURNO" FROM tb_produccion WHERE right("DT_BASE_PRODUCAO",4)='2026' AND "FILIAL"='05' AND "SELETOR" IN ('TECELAGEM','URDIDEIRA');
SELECT * FROM tb_produccion_oe WHERE right(data_producao,4)='2026' AND filial='05';
SELECT p.testnr,p.nomcount,p.maschnr,p.lote,p.time_stamp,p.obs,p.nomtwist_value,p.groups_expected,p.source_labels->'parSpindles' husos,
count(t.*) n,avg(t.titulo) titulo,avg(t.cvm_percent) cvm,avg(t.h) pilosidad,avg(t.delg_minus50_km) delg50,avg(t.grue_50_km) grue50,avg(t.neps_140_km) neps140,avg(t.neps_200_km) neps200,max(t.cvm_percent) max_cvm
FROM tb_uster_par p LEFT JOIN tb_uster_tbl t USING(testnr) WHERE p.time_stamp LIKE '%2026%' GROUP BY p.testnr;
SELECT p.testnr,p.uster_testnr,p.ne_titulo,p.maschnr,p.lote,p.time_stamp,p.assay_at,p.comment_text,p.source_quality,p.length_mm,p.speed_mm_min,p.pretension_cn,p.groups_expected,p.observations_expected,
count(t.*) n,avg(t.fuerza_b) fuerza,avg(t.tenacidad) tenacidad,avg(t.elongacion) elongacion,avg(t.trabajo) trabajo,min(t.elongacion) elong_min,min(t.tenacidad) ten_min,stddev_samp(t.tenacidad) ten_sd
FROM tb_tensorapid_par p LEFT JOIN tb_tensorapid_tbl t USING(testnr) WHERE p.assay_at >= '2026-01-01' GROUP BY p.testnr;
SELECT "DATA_MOVIMENTO","TIPO_MOV","PRODUTOR","LOTE","QTDE","MISTURA","LOTE_FIAC","MIC","MAT","UHML","UI","SF","STR","ELG","TrCNT","TrAR","UM","PESO","DT_ENTRADA_PROD","_hvi_corrections" FROM vw_calidad_fibra_efectiva WHERE "TIPO_MOV"='MIST' AND right("DATA_MOVIMENTO",4)='2026';
SELECT "ARTIGO CODIGO","NOME DE MERCADO","TRAMA REDUZIDO","SGS","LARGURA","BATIDA" FROM tb_fichas;


