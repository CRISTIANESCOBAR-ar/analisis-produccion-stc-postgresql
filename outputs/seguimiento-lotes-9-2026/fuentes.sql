SELECT p.testnr,p.nomcount,p.maschnr,p.lote,p.time_stamp,p.obs,p.nomtwist_value,p.groups_expected,p.source_labels->'parSpindles' husos,
 count(t.*) n, count(t.cvm_percent) n_cvm,avg(t.titulo) titulo,avg(t.cvm_percent) cvm,avg(t.h) pilosidad,avg(t.delg_minus50_km) delg50,avg(t.grue_50_km) grue50,avg(t.neps_140_km) neps140,avg(t.neps_200_km) neps200,max(t.cvm_percent) max_cvm,stddev_samp(t.cvm_percent) sd_cvm
FROM tb_uster_par p LEFT JOIN tb_uster_tbl t USING(testnr) WHERE p.nomcount='9' AND p.time_stamp LIKE '%2026%' GROUP BY p.testnr;
SELECT p.testnr,p.uster_testnr,p.ne_titulo,p.maschnr,p.lote,p.time_stamp,p.assay_at,p.comment_text,p.length_mm,p.speed_mm_min,p.pretension_cn,p.groups_expected,p.observations_expected,
 count(t.*) n,count(t.tenacidad) n_ten,avg(t.fuerza_b) fuerza,avg(t.tenacidad) tenacidad,avg(t.elongacion) elongacion,avg(t.trabajo) trabajo,min(t.elongacion) elong_min,min(t.tenacidad) ten_min,stddev_samp(t.tenacidad) ten_sd
FROM tb_tensorapid_par p LEFT JOIN tb_tensorapid_tbl t USING(testnr) WHERE p.ne_titulo='9' AND p.assay_at BETWEEN '2026-01-01' AND '2026-12-04 23:59:59' GROUP BY p.testnr;
SELECT * FROM tb_produccion_oe WHERE filial='05' AND trim("TÍTULO")='9' AND to_date(data_producao,'DD/MM/YYYY') BETWEEN '2026-09-01' AND '2026-12-04';
