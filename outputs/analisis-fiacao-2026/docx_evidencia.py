from pathlib import Path
import json,statistics
R=Path(__file__).parent
c,d,p,o,u,t,h,f=json.loads((R/'datos.json').read_text(encoding='utf-8'))
fifo=json.loads((R/'fifo_resultado_10pct.json').read_text(encoding='utf-8'))
chart=json.loads((R/'grafico_trama9_datos.json').read_text(encoding='utf-8'))
def num(v):
    return None if v is None or str(v).strip()=='' else float(str(v).replace('.','').replace(',','.'))
def day(v):
    return v[6:10]+'-'+v[3:5]+'-'+v[:2] if v and len(v)>=10 and v[2]=='/' else (v or '')[:10]
ua=[r for r in u if float(r['nomcount'])==9 and 'FLAME' not in (r['obs'] or '').upper()]
title=[float(r['titulo']) for r in ua if r['titulo'] is not None]
q1,_,q3=statistics.quantiles(title,n=4,method='inclusive')
bad=[r for r in c if r['TRAMA']=='9/1 OE' and r['QUALIDADE']=='SEGUNDA' and r['GRP_DEF']=='FIACAO' and day(r['DAT_PROD']).startswith('2026-11')]
days={r['day']:r for r in fifo['base']['daily']}
attrib={}; examples={}
for r in bad:
    start,end=day(r['DT INI TEC']),day(r['DT FIM TEC'])
    covered=[d for k,d in days.items() if start<=k<=end and d['demand']>0] if start and end and start<=end else []
    keys=set(k for dd in covered for k in dd['parts'])
    if not covered or start<'2026-10-01' or end>'2026-11-20': label='Sin intervalo completo'
    elif len(keys)==1: label=next(iter(keys))
    else: label='Intervalo con transicion'
    attrib[label]=attrib.get(label,0)+num(r['METRAGEM'])
    examples.setdefault(label,[]).append(r['PARTIDA'])
cohorts=[]
for key in chart['labels']:
    dates={r['day'] for r in fifo['base']['daily'] if r['pure'] and r['key']==key}
    rr=[r for r in chart['rows'] if r['d'] in dates]
    rot=[r for r in rr if r['p']>0 and r['s'] is not None]
    ef=[r for r in rr if r['p'] is not None and r['p']>=0 and r['t']>0]
    sp=sum(r['p'] for r in rot); st=sum(r['s'] for r in rot); ep=sum(r['p'] for r in ef); et=sum(r['t'] for r in ef)
    cohorts.append(dict(key=key,desde=min(dates) if dates else None,hasta=max(dates) if dates else None,rate=100*st/sp if sp else None,eff=100*ep/et if et else None,picks=sp))
mix=[]
for lot in ['135','140','141','142','143']:
    rr=[r for r in h if str(int(r['LOTE_FIAC']))==lot and r['UM']=='KG' and num(r['PESO']) and num(r['PESO'])>0]
    for m in sorted(set(r['MISTURA'] for r in rr)):
        rows=[r for r in rr if r['MISTURA']==m]; w=sum(num(r['PESO']) for r in rows)
        mix.append(dict(lot=lot,mix=str(int(m)),kg=w,SF=sum(num(r['SF'])*num(r['PESO']) for r in rows)/w,UI=sum(num(r['UI'])*num(r['PESO']) for r in rows)/w))
def compare_lots():
    daily_lot={r['day']: next(iter(set(k.split('|')[0] for k in r['parts']))) for r in fifo['base']['daily'] if len(set(k.split('|')[0] for k in r['parts']))==1}
    rr=[r for r in chart['rows'] if r['p']>0 and r['s'] is not None]
    aa=[r for r in rr if daily_lot.get(r['d'])=='141']; bb=[r for r in rr if daily_lot.get(r['d'])=='142']
    pairs=[]
    for key in set((r['a'],r['m']) for r in aa):
        a=[r for r in aa if (r['a'],r['m'])==key]; b=[r for r in bb if (r['a'],r['m'])==key]
        ap=sum(r['p'] for r in a);bp=sum(r['p'] for r in b)
        if ap>=1000 and bp>=1000: pairs.append((min(ap,bp),100*sum(r['s'] for r in a)/ap,100*sum(r['s'] for r in b)/bp))
    w=sum(r[0] for r in pairs); a=sum(r[0]*r[1] for r in pairs)/w;b=sum(r[0]*r[2] for r in pairs)/w
    return dict(pairs=len(pairs),before=a,after=b,change_pct=100*(b/a-1))
out=dict(comparison=compare_lots(),title_iqr=dict(n=len(title),q1=q1,q3=q3,upper=q3+1.5*(q3-q1),anomalies=[dict(testnr=r['testnr'],date=r['time_stamp'],lot=r['lote'],machine=r['maschnr'],titulo=float(r['titulo'])) for r in ua if float(r['titulo'])>q3+1.5*(q3-q1)]),attribution_interval_m=attrib,cohorts=cohorts,mix=mix)
(R/'docx_evidencia.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(out,ensure_ascii=False,indent=2))
