import json,collections,re
from pathlib import Path
j=json.loads(Path(__file__).with_name('inspeccion.json').read_text(encoding='utf-8-sig'))
for s in j['sheets']:
    fs=[c for c in s['cells'] if isinstance(c['formula'],str) and c['formula'].startswith('=')]
    print(s['name'],'formulas',len(fs),'cells',len(s['cells']))
    if s['name']=='Geral':
        print('FORMULAS GERAL',[(c['cell'],c['formula'],c['value']) for c in fs])
        g={c['cell']:c['value'] for c in s['cells']}
        months=collections.defaultdict(list)
        for r in range(4,171):
            if isinstance(g.get(f'P{r}'),(int,float)) and isinstance(g.get(f'J{r}'),str):months[g[f'J{r}']].append(r)
        for mon,rs in months.items():
            p=[g[f'P{r}'] for r in rs]; q=[g[f'Q{r}'] for r in rs if isinstance(g.get(f'Q{r}'),(int,float))]
            print('MONTH',mon,'N',len(rs),'avgP',round(sum(p)/len(p),6),'avgQ',round(sum(q)/len(q),6) if q else None,'range',rs[0],rs[-1])
        print('NOVIEMBRE', [{f'{c}{r}':g.get(f'{c}{r}') for c in 'JKLMNOPQ'} for r in range(4,171) if g.get(f'J{r}')=='NOVIEMBRE'])
        print('TOPLEFT', [{f'{c}{r}':g.get(f'{c}{r}') for c in 'CDEFGH'} for r in range(4,21)])
        print('year labels',[(c['cell'],c['value']) for c in s['cells'] if isinstance(c['value'],str) and re.search('202[0-9]|201[0-9]',c['value'])][:35])
    print('cross sheet formula refs',[(c['cell'],c['formula']) for c in fs if '!' in c['formula']])
