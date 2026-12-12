from pathlib import Path
from decimal import Decimal
from collections import defaultdict, Counter
from datetime import datetime
import json,re

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'outputs/cierre-calidad-nov26'
d=json.loads((OUT/'datos-cierre.json').read_text(encoding='utf8'))
D=Decimal
def number(s):
    s=str(s or '').strip()
    if re.fullmatch(r'-?\d{1,3}(\.\d{3})+(,\d+)?',s):s=s.replace('.','').replace(',','.')
    elif re.fullmatch(r'-?\d+([.,]\d+)?',s):s=s.replace(',','.')
    else:raise ValueError('Número no válido: '+repr(s))
    return D(s)
def date(s):
    return datetime.strptime(s[:10],'%Y-%m-%d' if s[4]=='-' else '%d/%m/%Y')
metas={'FIACAO':D('.15'),'INDIGO':D('1.4'),'TECELAGEM':D('2.5'),'ACABMTO':D('.3'),'GERAL':D('.15')}
labels={'FIACAO':'Hilandería','INDIGO':'Índigo','TECELAGEM':'Tejeduría','ACABMTO':'Acabamiento','GERAL':'General'}
result={'extraccion':d['extraido'],'fuente':d['fuente'],'meses':{}}
for mes in (10,11):
    rows=[r for r in d['rows'] if date(r['fecha']).month==mes]
    defs=[r for r in d['defectos'] if date(r['DATA_PROD']).month==mes]
    for r in rows:r['m']=number(r['metros'])
    total=sum((r['m'] for r in rows),D(0));cl=defaultdict(Decimal);sect=defaultdict(Decimal)
    for r in rows:cl[r['calidad']]+=r['m'];sect[r['sector']]+=r['m']
    top=defaultdict(Decimal);partidas=defaultdict(Decimal)
    for r in rows:
        if r['calidad']!='PRIMEIRA':
            top[(r['sector'],r['codigo'],r['defecto'])]+=r['m']
            partidas[(r['sector'],r['partida'],r['articulo'],r['codigo'],r['defecto'])]+=r['m']
    sectors=[]
    for key,meta in metas.items():
        meters=sect[key];rate=meters/total*100;excess=max(D(0),meters-total*meta/100)
        byquality={q:sum((r['m'] for r in rows if r['sector']==key and r['calidad']==q),D(0)) for q in cl}
        sectors.append({'key':key,'nombre':labels[key],'meta':meta,'metros':meters,'real':rate,'desvio_pp':rate-meta,'exceso_m':excess,'exceso_rel':max(D(0),(rate/meta-1)*100),'calidades':byquality,'top_defectos':[{'codigo':c,'defecto':name,'metros':m} for (s,c,name),m in sorted(top.items(),key=lambda x:x[1],reverse=True) if s==key][:3]})
    f=defaultdict(set)
    for r in d['fichas']:
        if r['ancho'] and str(r['ancho']).strip():f[r['articulo'].strip()].add(number(r['ancho']))
    area=D(0);missing=D(0);ambiguous=[];fallback=D(0);badwidth=[]
    for r in rows:
        if r['calidad']!='PRIMEIRA':continue
        widths=f.get(r['articulo'].strip(),set())
        if len(widths)>1:ambiguous.append(r['articulo']);missing+=r['m'];continue
        w=next(iter(widths)) if widths else None
        if w is None:
            fallback+=r['m'];w=number(r['ancho']) if r['ancho'] and str(r['ancho']).strip() else None
        if w is None or not 50<=w<=250:
            badwidth.append((r['articulo'],str(w)));missing+=r['m'];continue
        area+=r['m']*w/100
    pts=defaultdict(Decimal);pointssector=defaultdict(Decimal)
    mapping={'HILANDERIA':'FIACAO','TEJEDURIA':'TECELAGEM','ACABAMENTO':'ACABMTO','GENERAL':'GERAL','INDIGO':'INDIGO'}
    for r in defs:
        if r['QUALIDADE'].strip()!='1':continue
        value=number(r['PONTOS']);pts[(r['COD_DEF'],r['DESC_DEFEITO'])]+=value
        code=str(int(r['COD_DEF'].strip()))
        sector=mapping.get(d['mapa'].get(code),'SIN ASIGNAR');pointssector[sector]+=value
    ptstotal=sum(pts.values(),D(0))
    # Una fila de tb_defectos no tiene identificador de evento; no se deduplica por coincidencia.
    duplicate_labels=Counter(r['etiqueta'] for r in rows if r['etiqueta'] and r['etiqueta'].strip() not in ('','--'))
    result['meses'][str(mes)]={'registros_calidad':len(rows),'registros_defectos':len(defs),'desde':min(date(r['fecha']) for r in rows).isoformat()[:10],'hasta':max(date(r['fecha']) for r in rows).isoformat()[:10],'total':total,'calidades':dict(cl),'primera_pct':cl['PRIMEIRA']/total*100,'sectores':sectors,'top_degradacion':[{'sector':s,'codigo':c,'defecto':name,'metros':m} for (s,c,name),m in sorted(top.items(),key=lambda x:x[1],reverse=True)],'partidas':[{'sector':s,'partida':part,'articulo':art,'codigo':code,'defecto':name,'metros':m} for (s,part,art,code,name),m in sorted(partidas.items(),key=lambda x:x[1],reverse=True)],'puntos_primera':ptstotal,'puntos_sectores':dict(pointssector),'top_puntos':[{'codigo':c,'defecto':name,'puntos':value,'participacion':value/ptstotal*100} for (c,name),value in sorted(pts.items(),key=lambda x:x[1],reverse=True)],'area_primera_m2':area,'metros_sin_ancho_valido':missing,'metros_fallback_ancho':fallback,'articulos_ancho_ambiguo':sorted(set(ambiguous)),'anchos_invalidos':sorted(set(badwidth)),'etiquetas_repetidas':sum(1 for v in duplicate_labels.values() if v>1),'sectores_desconocidos':{s:v for s,v in sect.items() if s not in metas and s!='S/ Def.'},'inconsistencias_clasificacion':sum(1 for r in rows if (r['sector']=='S/ Def.')!=(r['calidad']=='PRIMEIRA'))}
    assert sum(cl.values())==total
    assert sum(sect.values())==total
    assert sum(s['metros'] for s in sectors)+sect['S/ Def.']==total
    assert all(r['m']>=0 for r in rows)
def encode(obj):
    if isinstance(obj,D):return float(obj)
    raise TypeError(type(obj).__name__)
(OUT/'analisis-cierre.json').write_text(json.dumps(result,ensure_ascii=False,indent=2,default=encode),encoding='utf8')
for key,a in result['meses'].items():
    print('MES',key,'total',a['total'],'calidades',a['calidades'],'primera%',a['primera_pct'])
    print('SECTORES',json.dumps(a['sectores'],ensure_ascii=False,default=encode))
    print('PUNTOS',a['puntos_primera'],'AREA',a['area_primera_m2'],'faltante',a['metros_sin_ancho_valido'],'fallback',a['metros_fallback_ancho'],'ambiguos',len(a['articulos_ancho_ambiguo']),'invalidos',a['anchos_invalidos'][:8])
    print('AUDIT',a['etiquetas_repetidas'],a['sectores_desconocidos'],a['inconsistencias_clasificacion'])
    print('TOP PUNTOS',json.dumps(a['top_puntos'][:5],ensure_ascii=False,default=encode))
