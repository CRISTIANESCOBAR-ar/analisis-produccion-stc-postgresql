import json, re, math, statistics as st, collections as C
from datetime import datetime,date,timedelta
from pathlib import Path
P=Path(__file__).parent
raw=json.loads((P/'datos.json').read_text(encoding='utf8'))
NUM=['metragem','larg_al','gramat','poten','%_ENC_URD','%_ENC_TRAMA','%_SK1','%_SK2','%_SK3','%_SK4','%_SKE','%_STT','%_SKM']
def num(v):
 if v is None or not str(v).strip():return None
 s=str(v).strip()
 if not re.fullmatch(r'[+-]?\d+(?:[.,]\d+)*',s):return None
 if ',' in s:s=s.replace('.','').replace(',','.')
 try:
  n=float(s);return n if math.isfinite(n) else None
 except:return None
def dt(v):
 try:return datetime.strptime(v,'%d/%m/%Y').date().isoformat()
 except:return None
seen=set();rows=[]
for i,a in enumerate(raw['testes']):
 key=json.dumps(a,sort_keys=True)
 if key in seen:continue
 seen.add(key)
 r={**a,'sourceRow':i+1,'date':dt(a['dt_prod'])}
 for k in NUM:r[k]=num(a[k])
 rows.append(r)
fichas={f['ARTIGO CODIGO']:f for f in raw['fichas']}
cut=max(r['date'] for r in rows if r['date'] and r['date']<='2026-11-21')
end=date.fromisoformat(cut);start=(end-timedelta(days=29)).isoformat();prev=(end-timedelta(days=59)).isoformat()
base=[r for r in rows if r['date'] and r['date']<=cut and r['artigo'] and r['aprov']=='A' and not r['reprocesso'] and str(r['SEQ TESTE']).strip()=='01']
latest=[r for r in base if r['date']>=start];previous=[r for r in base if prev<=r['date']<start]
def avg(v):return st.mean(v) if v else None
def metrics(rs,k='%_ENC_URD'):
 vals=[r[k] for r in rs if r[k] is not None]
 w=[r for r in rs if r[k] is not None and r['metragem'] is not None and r['metragem']>0]
 meters=sum(r['metragem'] for r in w)
 out={'n':len(rs),'valid':len(vals),'mean':avg(vals),'median':st.median(vals) if vals else None,'sd':st.stdev(vals) if len(vals)>1 else None,'min':min(vals) if vals else None,'max':max(vals) if vals else None,'weighted':sum(r[k]*r['metragem'] for r in w)/meters if meters else None,'meters':meters,'n_weighted':len(w)}
 if k=='%_ENC_URD':
  for label,pred in [('near_zero',lambda v:v>-1),('in_range',lambda v:-1.5<=v<=-1),('below_range',lambda v:v<-1.5)]:
   sel=[v for v in vals if pred(v)];out[label]=len(sel);out[label+'_pct']=100*len(sel)/len(vals) if vals else None
   out[label+'_meters']=sum(r['metragem'] for r in w if pred(r[k]))
  out['gap_pp']=avg([max(0,v+1.5) for v in vals])
 return out
def groups(rs,k):
 d=C.defaultdict(list)
 for r in rs:d[r[k]].append(r)
 return d
def bounds(article,k):
 f=fichas.get(article)
 if not f:return None
 if k=='larg_al':
  lo,mid,hi=[num(f.get(x)) for x in ['LARGURA MIN','LARGURA','LARGURA MAX']]
  if None in [lo,mid,hi] or not (50<mid<250 and 50<lo<=mid<=hi<250):return None
  return lo,hi,'Ficha cm absolutos'
 if k=='gramat':
  mid=num(f.get('Peso/m2'));return (mid*.95,mid*1.05,'Banda exploratoria ±5% del nominal, no tolerancia validada') if mid and mid>0 else None
 keys={'%_ENC_URD':('URD.MIN','URD.MAX'),'%_ENC_TRAMA':('TRAMA MIN','TRAMA MAX'),'%_SKE':('SKEW MIN','SKEW MAX'),'%_STT':('VAR STR.MIN TRAMA','VAR STR.MAX TRAMA')}
 if k not in keys:return None
 lo,hi=[num(f.get(x)) for x in keys[k]]
 if lo is None or hi is None or lo>hi or (lo==hi==0):return None
 return lo,hi,'Ficha vigente en la extracción, sin historia de vigencia'
def deviations(rs):
 out={}
 for k in ['larg_al','gramat','%_ENC_URD','%_ENC_TRAMA','%_SKE','%_STT']:
  pairs=[(r[k],bounds(r['artigo'],k)) for r in rs if r[k] is not None and bounds(r['artigo'],k)]
  out[k]={'assessed':len(pairs),'outside':sum(not b[0]<=v<=b[1] for v,b in pairs),'missing_reference_or_value':len(rs)-len(pairs)}
  out[k]['pct']=100*out[k]['outside']/len(pairs) if pairs else None
 return out
articles=[]
for a,rs in groups(latest,'artigo').items():
 ps=[r for r in previous if r['artigo']==a];m=metrics(rs);pm=metrics(ps)
 f=fichas.get(a,{})
 articles.append({'article':a,'name':rs[0]['nm_merc'] or f.get('NOME DE MERCADO'),'current':m,'previous':pm,'delta_pp':m['weighted']-pm['weighted'] if m['weighted'] is not None and pm['weighted'] is not None else None,'deviations':deviations(rs),'values':{k:metrics(rs,k) for k in NUM if k!='metragem'},'previous_values':{k:metrics(ps,k) for k in NUM if k!='metragem'},'bounds':{k:bounds(a,k) for k in NUM}})
articles.sort(key=lambda x:x['current']['near_zero_meters'],reverse=True)
monthly=[{'month':month,**metrics(rs)} for month,rs in sorted(groups([{**r,'month':r['date'][:7]} for r in base],'month').items())]
daily=[{'date':d,**metrics(rs)} for d,rs in sorted(groups(latest,'date').items())]
by_shift=[{'shift':s,**metrics(rs)} for s,rs in sorted(groups(latest,'turno').items())]
correlations=[]
for a,rs in groups(latest,'artigo').items():
 if len(rs)<20:continue
 for k in NUM[1:]:
  if k=='%_ENC_URD':continue
  pair=[(r['%_ENC_URD'],r[k]) for r in rs if r['%_ENC_URD'] is not None and r[k] is not None]
  if len(pair)>=20 and len(set(x for x,y in pair))>1 and len(set(y for x,y in pair))>1:
   correlations.append({'article':a,'variable':k,'n':len(pair),'r':st.correlation([x for x,y in pair],[y for x,y in pair])})
correlations.sort(key=lambda x:abs(x['r']),reverse=True)
mix=[a for a in articles if a['current']['n']>=10 and a['previous']['n']>=10 and a['delta_pp'] is not None]
den=sum(a['current']['meters'] for a in mix)
mixdelta=sum(a['delta_pp']*a['current']['meters'] for a in mix)/den if den else None
repeat=C.Counter((r['maquina'],r['artigo'],r['partida']) for r in latest)
other=[r for r in rows if r['date'] and r['date']>=start and r['date']<=cut]
audit={'raw':len(raw['testes']),'unique':len(rows),'exact_duplicates':len(raw['testes'])-len(rows),'invalid_dates':sum(not r['date'] for r in rows),'missing_article':sum(not r['artigo'] for r in rows),'future':sum(bool(r['date'] and r['date']>'2026-11-21') for r in rows),'base':len(base),'start':min(r['date'] for r in base),'cut':cut,'latest_start':start,'previous_start':prev,'latest_all':len(other),'approval_latest':dict(C.Counter(r['aprov'] for r in other)),'reprocess_latest':sum(bool(r['reprocesso']) for r in other),'retest_latest':sum(r['SEQ TESTE']!='01' for r in other),'repeated_partidas_latest':sum(v>1 for v in repeat.values()),'max_partida_repetition':max(repeat.values()),'missing_ficha_latest':sum(r['artigo'] not in fichas for r in latest),'numeric_missing_latest':{k:sum(r[k] is None for r in latest) for k in NUM},'machine_all':dict(C.Counter(r['maquina'] for r in rows))}
history_articles=[]
for a,rs in sorted(groups(base,'artigo').items()):
 history_articles.append({'article':a,'name':rs[0]['nm_merc'],'first':min(r['date'] for r in rs),'last':max(r['date'] for r in rs),'metrics':metrics(rs),'deviations':deviations(rs)})
issues=[]
for r in other:
 flags=[]
 for k in ['larg_al','%_ENC_URD','%_ENC_TRAMA','%_SKE','%_STT','gramat']:
  b=bounds(r['artigo'],k)
  if b and r[k] is not None and not b[0]<=r[k]<=b[1]:flags.append(f'{k}={r[k]} [{b[0]}, {b[1]}]')
 if flags or r['aprov']!='A' or (r['%_ENC_URD'] is not None and r['%_ENC_URD']>-1):
  issues.append({'article':r['artigo'],'partida':r['partida'],'date':r['date'],'hour':r['hora_prod'],'shift':r['turno'],'approval':r['aprov'],'reprocess':r['reprocesso'],'sequence':r['SEQ TESTE'],'enc':r['%_ENC_URD'],'meters':r['metragem'],'flags':flags,'obs':r['obs']})
result={'audit':audit,'current':metrics(latest),'previous':metrics(previous),'all':metrics(base),'deviations':deviations(latest),'all_latest_deviations':deviations(other),'articles':articles,'history_articles':history_articles,'issues':issues,'monthly':monthly,'daily':daily,'shifts':by_shift,'correlations':correlations,'mix_adjusted_delta_pp':mixdelta,'mix_articles':len(mix),'mix_meters_coverage':den/metrics(latest)['meters'] if metrics(latest)['meters'] else None,'all_latest':metrics(other),'by_approval':[{'approval':a,**metrics(rs)} for a,rs in groups(other,'aprov').items()]}
(P/'analisis.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({k:result[k] for k in ['audit','current','previous','deviations','mix_adjusted_delta_pp','mix_articles','shifts']},ensure_ascii=False,indent=2))
print('TOP',json.dumps([{'art':a['article'],'name':a['name'],'n':a['current']['n'],'enc':a['current']['weighted'],'near0':a['current']['near_zero_pct'],'meters_near0':a['current']['near_zero_meters'],'delta':a['delta_pp'],'prev_n':a['previous']['n'],'dev':a['deviations']} for a in articles[:10]],ensure_ascii=False))
print('MONTHS',json.dumps(monthly[-6:]));print('CORR',json.dumps(correlations[:8]))
