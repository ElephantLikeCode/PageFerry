from pathlib import Path
import json,re
from collections import Counter,defaultdict
here=Path(__file__).resolve().parent
def read(f):return json.loads(f.read_bytes())
def rows(name,tag):
    d=here/name
    for f in sorted((d/'scores').glob('*-'+tag+'.json')):
        book=read(f);k=book['pair']
        src=d/'outputs'/tag/k/'positions.json'
        if not src.exists():continue
        key=lambda x:x['id'].split('/')[-1]
        data={key(x):x for x in book['rows']if x['method']==tag}
        alt={key(x):x for x in book['rows']if x['method']==tag+'_all'}
        for item in read(src):
            uid=re.search('case-[0-9]{4}',item.get('note')or'')
            if not uid or uid[0]not in data or uid[0]not in alt:continue
            a,b=data[uid[0]],alt[uid[0]]
            yield a,b,item
def study(setname,tag):
    out=Counter();types=defaultdict(Counter);geometry=defaultdict(Counter)
    for a,b,i in rows(setname,tag):
        out[a['result']]+=1
        if a['result']not in ('defer','no_geometry'):continue
        target=(i.get('opts')or[{}])[0]
        c=i.get('reason','')or'+'.join(i.get('risks',[]))
        t=(str(c),bool(target.get('exact')))
        types[t][b['result']]+=1
        x=a['length']
        geometry[(bool(target.get('exact')),len(i.get('opts',[]))==1,x>=10)][b['result']]+=1
    print(setname,tag,dict(out))
    if setname=='horizon' or setname=='field48':
        for t,c in sorted(types.items(),key=lambda m:-sum(m[1].values()))[:12]:print(t,dict(c))
        print('top',[(str(t).replace('False','0').replace('True','1'),q['exact'],sum(q.values())-q['exact'])for t,q in geometry.items()])
if __name__=='__main__':
    for n,t in [('horizon','pf098'),('field48','pf094'),('extension','pf083'),('shelf','pf083'),('hanbook','pf078'),('references','pf078'),('omission','pf083')]:study(n,t)
