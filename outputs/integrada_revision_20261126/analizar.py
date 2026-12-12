import json, csv
from pathlib import Path
from collections import defaultdict
from datetime import datetime, timedelta

ROOT = Path(__file__).parent
snapshot = json.loads((ROOT/'tb_proceso_snapshot.json').read_text(encoding='utf-8'))
def norm(value):
    return ''.join(c for c in str(value or '').strip() if c.isdigit()).zfill(7)
def meters(value):
    return float(str(value or '0').replace('.', '').replace(',', '.'))
def display(value):
    k=norm(value)
    return f'{k[0]}-{k[1:5]}.{k[5:]}'
raw = '''CAPRI|0-5676.17|1938|26 09:54|54
CAPRI|0-5676.14|1893|26 10:48|53
CAPRI|0-5676.16|1949|26 11:41|54
CAPRI|0-5676.11|1869|26 12:35|52
DOHA|0-5670.24|828|26 13:28|23
DOHA|0-5671.06|194|26 13:51|5
DOHA|0-5671.24|548|26 13:56|15
WARDEN II|0-5674.23|464|26 14:12|13
WARDEN II|0-5677.12|1920|26 14:25|56
CAPRI|0-5676.19|1932|26 15:22|56
CAPRI|0-5676.18|1971|26 16:19|57
TINIAN|0-5675.23|1745|26 17:17|51
TINIAN|1-5666.04|757|26 18:08|22
LAREDO A|0-5674.04|2062|26 18:30|60
LAREDO A|0-5674.20|1793|26 19:31|52
NUUK II|0-5675.14|2005|26 20:24|58
NUUK II|0-5675.15|2101|26 21:23|61
NUUK II|0-5675.26|2014|26 22:24|59
NUUK II|0-5675.27|989|26 23:24|29
NUUK II|0-5675.12|2041|26 23:53|60
NUUK II|0-5675.25|2041|27 00:53|60
NUUK II|0-5675.18|2041|27 01:53|60
NUUK II|0-5675.21|2041|27 02:53|60
TALLIN II|0-5675.04|2006|27 03:53|59
TALLIN II|0-5675.06|2043|27 04:52|60
TALLIN II|0-5675.20|2039|27 05:52|59
TALLIN II|0-5675.16|2123|27 06:52|62
WARDEN II|0-5677.20|1920|27 07:54|56
WARDEN II|0-5664.23|1115|27 08:51|32
WARDEN II|0-5674.08|1920|27 09:24|56
DOHA|0-5671.21|1848|27 10:20|54
DOHA|0-5671.23|1774|27 11:14|52
CAPRI|0-5676.12|1558|27 12:07|45
CAPRI|0-5676.13|1932|27 12:52|56'''
rows=[]
for r in snapshot['rows']:
    r={**r,'clave':norm(r['PARTIDA']),'metros':meters(r['MT_DISPONIV'])}
    rows.append(r)
advanced={r['clave'] for r in rows if r['PROCESSO'] in ('INTEGRADA','EM REVISAO')}
bykey=defaultdict(list)
for r in rows: bykey[r['clave']].append(r)
excluded=[r for r in rows if r['PROCESSO'] not in ('INTEGRADA','EM REVISAO') and r['clave'] in advanced]
# EM REVISAO takes precedence where the same partida appears in both downstream states.
reviewkeys={r['clave'] for r in rows if r['PROCESSO']=='EM REVISAO'}
review=[r for r in rows if r['PROCESSO']=='EM REVISAO']
ready=[r for r in rows if r['PROCESSO']=='INTEGRADA' and r['clave'] not in reviewkeys]
program=[]
cutoff=datetime(2026,11,27,13,45)
for line in raw.splitlines():
    name,part,m,start,duration=line.split('|')
    start=datetime.strptime('2026-11-'+start,'%Y-%m-%d %H:%M')
    duration=int(duration)
    end=start+timedelta(minutes=duration)
    key=norm(part)
    states=list(dict.fromkeys(r['PROCESSO'] for r in bykey[key]))
    state='EM REVISAO' if key in reviewkeys else 'INTEGRADA' if key in advanced else ' / '.join(states) or 'SIN COINCIDENCIA'
    eligible=key not in advanced
    before=int(m) if end<=cutoff else 0
    partial=round(int(m)*max(0,min(1,(cutoff-start).total_seconds()/(duration*60))),2)
    program.append(dict(articulo=name,partida=part,metros_programa=int(m),ingreso=start.isoformat(' '),fin_calculado=end.isoformat(' '),estado_actual=state,pendiente_integrada=eligible,metros_lote_completo_al_corte=before,metros_estimados_al_corte=partial,metros_stock_estados_avanzados=sum(r['metros'] for r in bykey[key] if r['PROCESSO'] in ('INTEGRADA','EM REVISAO'))))
def summary(items,field='metros'):
    d=defaultdict(lambda:dict(partidas=set(),metros=0))
    for r in items:
        name=r.get('DESC_NM_MERC',r.get('articulo'))
        d[name]['partidas'].add(r.get('clave',r.get('partida')))
        d[name]['metros']+=r[field]
    return {k:dict(partidas=len(v['partidas']),metros=round(v['metros'],2)) for k,v in d.items()}
result=dict(consulta=snapshot['consultado'],filas=len(rows),fechas_stock=sorted({r['DT_PROD'] for r in rows if r['DT_PROD']}),estados={s:dict(filas=sum(r['PROCESSO']==s for r in rows),metros=round(sum(r['metros'] for r in rows if r['PROCESSO']==s),2)) for s in sorted({r['PROCESSO'] for r in rows})},en_mesas=summary(review),listo_revisar=summary(ready),brutos_excluidos=excluded,duplicadas={display(k):[dict(estado=r['PROCESSO'],metros=r['metros']) for r in v] for k,v in bykey.items() if len(v)>1},programa=program,resumen_programa=summary(program,'metros_programa'),resumen_programa_pendiente=summary([p for p in program if p['pendiente_integrada']],'metros_programa'),totales=dict(programa=sum(p['metros_programa'] for p in program),programa_ya_avanzado=sum(p['metros_programa'] for p in program if not p['pendiente_integrada']),programa_pendiente=sum(p['metros_programa'] for p in program if p['pendiente_integrada']),programa_completo_al_corte=sum(p['metros_lote_completo_al_corte'] for p in program),programa_estimado_al_corte=sum(p['metros_estimados_al_corte'] for p in program),pendiente_estimado_al_corte=sum(p['metros_estimados_al_corte'] for p in program if p['pendiente_integrada']),en_mesas=sum(r['metros'] for r in review),listo_revisar=sum(r['metros'] for r in ready)))
(ROOT/'analisis.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
def export(name,data):
    with (ROOT/name).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(data[0]),delimiter=';');w.writeheader();w.writerows(data)
export('programa_cruzado.csv',program)
export('stock_revision.csv',[dict(estado=r['PROCESSO'],partida=display(r['clave']),articulo=r['DESC_NM_MERC'],metros=r['metros'],maquina=r['MAQUINA']) for r in review+ready])
export('brutos_depurados.csv',[r for r in rows if r['PROCESSO'] in ('TECELAGEM','A ENROLAR') and r['clave'] not in advanced])
print(json.dumps({k:v for k,v in result.items() if k not in ('programa','brutos_excluidos','fechas_stock')},ensure_ascii=False,indent=2))
print('EXCLUIDOS',json.dumps([dict(estado=r['PROCESSO'],partida=display(r['clave']),metros=r['metros']) for r in excluded]))
print('CRUCE',json.dumps(program,ensure_ascii=False))
