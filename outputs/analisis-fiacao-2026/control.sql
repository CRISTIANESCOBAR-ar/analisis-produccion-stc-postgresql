SELECT right("DAT_PROD",7) mes, sum(replace(replace("METRAGEM",'.',''),',','.')::numeric) metros,
sum(CASE WHEN "QUALIDADE"='SEGUNDA' AND "GRP_DEF"='FIACAO' THEN replace(replace("METRAGEM",'.',''),',','.')::numeric ELSE 0 END) segunda
FROM tb_calidad WHERE "EMP"='STC' AND right("DAT_PROD",4)='2026' AND "TRAMA"='9/1 OE' GROUP BY 1 ORDER BY to_date('01/'||right("DAT_PROD",7),'DD/MM/YYYY');
SELECT right("DATA_PROD",7) mes,sum(replace(replace("PONTOS",'.',''),',','.')::numeric) puntos
FROM tb_defectos WHERE "FILIAL"='05' AND "QUALIDADE"='1' AND right("DATA_PROD",4)='2026' AND "COD_DEF" IN ('205','206','207','208','210','211','212','213','214','215','219','220','221','222','223','224','225','226','229','230') GROUP BY 1 ORDER BY to_date('01/'||right("DATA_PROD",7),'DD/MM/YYYY');
