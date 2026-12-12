import collections, datetime, json, sys
from pathlib import Path
import openpyxl

ROOT = Path(__file__).parent / 'spot-check-seleccion-2026-11-04'
ROOT.mkdir(exist_ok=True)
def text(v): return str(v or '').strip()
def number(v):
    if v is None or text(v)=='': return None
    s=text(v)
    return float(s.replace('.','').replace(',','.')) if ',' in s else float(s)
def save(name,data): (ROOT/name).write_text(json.dumps(data,ensure_ascii=False,indent=2,default=str),encoding='utf-8')
def load(name): return json.loads((ROOT/name).read_text(encoding='utf-8-sig'))
def qseq(v): return text(v)[-3:].zfill(3)

if len(sys.argv)<2 or sys.argv[1]=='stock':
    wb=openpyxl.load_workbook(r'C:\STC\estoquePecas.xlsx',read_only=True,data_only=True)
    ws=wb.active; ws.reset_dimensions(); it=ws.iter_rows(values_only=True); headers=next(it)
    rows=[]
    for rowno,values in enumerate(it,2):
        if not values or not values[0]: continue
        r=dict(zip(headers,values)); r['_row']=rowno
        for k,v in r.items():
            if isinstance(v,(datetime.date,datetime.datetime)): r[k]=v.isoformat()[:10]
        rows.append(r)
    save('stock.json',rows)
    groups=collections.defaultdict(list)
    for r in rows: groups[(text(r['EMP']),text(r['PARTIDA']))].append(r)
    recent=[]
    for (emp,part),rs in groups.items():
        ds=[text(list(r.values())[8]) for r in rs]
        if max(ds)>='2026-10-25' and emp=='STC':
            recent.append({'emp':emp,'stock_part':part,'quality_part':part[-7:],'pieces':len(rs),'meters':sum(number(r['METROS']) or 0 for r in rs),'date_min':min(ds),'date_max':max(ds),'names':sorted({text(r['NOME_MERCADO']) for r in rs})})
    save('recent-stock-parts.json',recent)
    print(json.dumps({'stock_rows':len(rows),'parts':len(groups),'recent_parts':len(recent),'latest':max(text(list(r.values())[8]) for r in rows)},ensure_ascii=False))
    for r in sorted(recent,key=lambda r:(r['date_max'],-abs(r['meters']-2000)),reverse=True)[:35]: print(json.dumps(r,ensure_ascii=False))
else:
    stock=load('stock.json'); quality=load('quality.json')
    sg=collections.defaultdict(list); qg=collections.defaultdict(list)
    selected={p['stock_part'] for p in load('recent-stock-parts.json')}
    for r in stock:
        if text(r['PARTIDA']) in selected and text(r['EMP'])=='STC': sg[text(r['PARTIDA'])].append(r)
    for r in quality: qg[text(r['PARTIDA'])].append(r)
    results=[]
    for part,ss in sg.items():
        qq=qg[part[-7:]]; pieces=collections.defaultdict(list)
        for r in qq: pieces[(text(r['ARTIGO']),qseq(r['PIEZA']))].append(r)
        actual=collections.defaultdict(list)
        for r in ss: actual[(text(r['ARTIGO']),text(r['SEQ']).zfill(3))].append(r)
        rev=collections.Counter(); diffs=[]; ambiguous=[]; pdetails=[]
        for k,qs in pieces.items():
            metres=sum(number(r['METRAGEM']) or 0 for r in qs)
            ps=[number(r['PONTUACAO']) for r in qs if number(r['PONTUACAO']) is not None]
            pts=sum(ps)/len(ps) if ps else None
            reviewers=sorted({text(r['REVISOR']) for r in qs})
            if len(reviewers)==1: rev[reviewers[0]]+=metres
            else: ambiguous.append(k)
            sm=sum(number(r['METROS']) or 0 for r in actual.get(k,[]))
            if abs(sm-metres)>.01: diffs.append({'article':k[0],'seq':k[1],'stock':sm,'quality':metres})
            pdetails.append({'article':k[0],'seq':k[1],'meters':metres,'points':pts,'reviewers':reviewers,'widths':sorted({number(r['LARGURA']) for r in qs if number(r['LARGURA']) is not None}),'qualities':sorted({text(r['QUALIDADE']) for r in qs}),'source_rows':len(qs)})
        expected=set(pieces); found=set(actual)
        missing=sorted(expected-found); unmatched=sorted(found-expected)
        blocked=[text(r['SEQ']) for r in ss if text(r['BLOQ']) not in ('','N','0')]
        reproc=[text(r['SEQ']) for r in ss if text(r['REPROCESSO']) not in ('','N','0')]
        stockmeters=sum(number(r['METROS']) or 0 for r in ss)
        area=sum((number(r['METROS']) or 0)*(number(r['LARGURA']) or 0)/100 for r in ss)
        points=sum(r['points'] or 0 for r in pdetails)
        obj={'part':part[-7:],'stock_part':part,'names':sorted({text(r['NOME_MERCADO']) for r in ss}),'articles':sorted({text(r['ARTIGO']) for r in ss}),'stock_pieces':len(actual),'quality_pieces':len(pieces),'stock_rows':len(ss),'quality_rows':len(qq),'stock_meters':stockmeters,'quality_meters':sum(r['meters'] for r in pdetails),'reviewers_meters':dict(rev),'stock_date_min':min(text(list(r.values())[8]) for r in ss),'stock_date_max':max(text(list(r.values())[8]) for r in ss),'quality_dates':sorted({text(r['DAT_PROD']) for r in qq}),'points':points,'stock_area_m2':area,'pts100m2_stock_width':points/area*100 if area else None,'missing_stock':missing,'unmatched_stock':unmatched,'meter_differences':diffs,'ambiguous':ambiguous,'blocked':blocked,'reprocess':reproc,'qualities':dict(collections.Counter(text(r['QLD']) for r in ss)),'locations':dict(collections.Counter(text(r['LOCAL']) for r in ss)),'details':pdetails,'stock_row_numbers':[r['_row'] for r in ss]}
        obj['complete']=bool(qq) and not (missing or unmatched or diffs or ambiguous) and len(ss)==len(actual)
        results.append(obj)
    save('analysis.json',results)
    candidates=[r for r in results if r['complete'] and 1700<=r['stock_meters']<=2400 and not r['blocked'] and not r['reprocess'] and len(r['reviewers_meters'])==1]
    print('COMPLETE CANDIDATES',len(candidates))
    for r in sorted(candidates,key=lambda r:(r['stock_date_max'],-abs(r['stock_meters']-2000)),reverse=True): print(json.dumps({k:v for k,v in r.items() if k not in ('details','stock_row_numbers')},ensure_ascii=False))
    print('RECENT MAX ALL')
    for r in sorted(results,key=lambda r:r['stock_date_max'],reverse=True):
        if 'Maximiliano' in r['reviewers_meters']: print(json.dumps({k:v for k,v in r.items() if k not in ('details','stock_row_numbers')},ensure_ascii=False))
