BEGIN READ ONLY;
SELECT coalesce(json_agg(t),'[]') FROM tb_testes t WHERE lpad(regexp_replace(coalesce(to_jsonb(t)->>'partida',to_jsonb(t)->>'PARTIDA'),'[^0-9]','','g'),7,'0') IN ('0568112','0567816','0568109','0568107','0568121','0568008','0568004','0567914','0568006','0568302','0568021','1568403','0568406','0568412','0568017','1568302','0568422','0568723','0568413','0568722','0568720');
ROLLBACK;
