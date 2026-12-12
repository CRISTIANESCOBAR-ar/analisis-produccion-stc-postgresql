import json, collections, datetime
from pathlib import Path
root=Path(__file__).parent
stock=json.loads((root/'spot-check-stock-rows.json').read_text(encoding='utf-8'))
quality=json.loads((root/'spot-check-quality.json').read_text(encoding='utf-8'))
def text(v): return str(v or '').strip()
def num(v):
    if v is None or text(v)=='': return None
    s=text(v)
    return float(s.replace('.','').replace(',','.')) if ',' in s else float(s)
def date(v):
    s=text(v)
    if not s:return ''
    return datetime.datetime.strptime(s[:10],'%d/%m/%Y').date().isoformat() if '/' in s else s[:10]
def qkey(r):return (text(r['EMP']),text(r['PARTIDA']),text(r['ARTIGO']),text(r['PEÇA']))
qmap=collections.defaultdict(list)
parts=collections.defaultdict(list)
for r in quality:
    qmap[qkey(r)].append(r)
    parts[(text(r['EMP']),text(r['PARTIDA']))].append(r)
groups=collections.defaultdict(list)
matched=0
for s in stock:
    p=text(s['PARTIDA']); seq=text(s['SEQ']).zfill(3)
    ss={**s,'partQuality':p[-7:],'pieceQuality':p[-7:]+seq}
    ss['matches']=qmap[(text(s['EMP']),p[-7:],text(s['ARTIGO']),p[-7:]+seq)]
    matched+=bool(ss['matches'])
    groups[(text(s['EMP']),p)].append(ss)
results=[]
for (emp,part),ss in groups.items():
    qq=parts[(emp,part[-7:])]
    expected={qkey(r) for r in qq}
    actual={(emp,part[-7:],text(s['ARTIGO']),s['pieceQuality']) for s in ss}
    latest={}
    for r in qq:
        k=qkey(r)
        if k not in latest or (date(r['DATA_REVISAO']),date(r['DAT_PROD']))>(date(latest[k]['DATA_REVISAO']),date(latest[k]['DAT_PROD'])):latest[k]=r
    revmet=collections.Counter()
    unmatched=[]; ambiguous=[]; differences=[]
    for s in ss:
        mm=s['matches']
        if not mm:unmatched.append(s['SEQ']);continue
        mm=sorted(mm,key=lambda r:(date(r['DATA_REVISAO']),date(r['DAT_PROD'])),reverse=True)
        top=mm[0]
        revmet[text(top['REVISOR FINAL'])]+=num(s['METROS']) or 0
        if len({text(r['REVISOR FINAL']) for r in mm})>1:ambiguous.append(s['SEQ'])
        if abs((num(s['METROS']) or 0)-(num(top['METRAGEM']) or 0))>.01:differences.append(s['SEQ'])
    total=sum(num(s['METROS']) or 0 for s in ss)
    row=dict(emp=emp,part=part,n=len(ss),meters=total,articles=list({text(s['ARTIGO']) for s in ss}),names=list({text(s['NOME_MERCADO']) for s in ss}),stockDateMin=min(date(list(s.values())[8]) for s in ss),stockDateMax=max(date(list(s.values())[8]) for s in ss),reviewers=dict(revmet),missing=len(expected-actual),unmatched=unmatched,ambiguous=ambiguous,differences=differences,expectedN=len(expected),qualityMeters=sum(num(r['METRAGEM']) or 0 for r in latest.values()),qualities=dict(collections.Counter(text(s['QLD']) for s in ss)),blocked=[s['SEQ'] for s in ss if text(s['BLOQ'])=='S'],reprocess=[s['SEQ'] for s in ss if text(s['REPROCESSO'])],locations=list({text(s['LOCAL']) for s in ss}),sequences=[text(s['SEQ']) for s in ss])
    row['complete']=bool(expected) and not row['missing'] and not unmatched and not differences and not ambiguous
    results.append(row)
(root/'spot-check-parts.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
recent=[r for r in results if r['stockDateMax']>='2026-10-01' and 1700<=r['meters']<=2600]
print('STOCK',len(stock),'matched',matched,'parts',len(results),'complete',sum(r['complete'] for r in results))
for r in sorted(recent,key=lambda r:(not r['complete'],-datetime.date.fromisoformat(r['stockDateMax']).toordinal(),abs(r['meters']-2000)))[:35]:print(json.dumps(r,ensure_ascii=False))
for fname in ['spot-check-ranking-2026-10-31.json','spot-check-ranking-2026-11-03.json']:
    rr=json.loads((root/fname).read_text()); rr=[r for r in rr if int(r['piezas_primera'])>0]
    print(fname,'areaWeighted',sum(float(r['total_puntos']) for r in rr)/sum(float(r['total_area']) for r in rr)*100,'arithmetic',sum(float(r['total_puntos'])/float(r['total_area'])*100 for r in rr)/len(rr),'meterWeighted',sum(float(r['total_puntos'])/float(r['total_area'])*float(r['total_metros']) for r in rr)/sum(float(r['total_metros']) for r in rr)*100)
    print([(r['revisor'],round(float(r['total_puntos'])/float(r['total_area'])*100,2),float(r['total_metros'])) for r in sorted(rr,key=lambda r:float(r['total_puntos'])/float(r['total_area']))])
