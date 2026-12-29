"""A local sample of anonymous public text selectors, never account data.
Only anonymized counts and public paper IDs may leave the lab directory."""
import json,urllib.request as net,urllib.parse as url,urllib.error as err,sys,re,hashlib,time,datetime
from collections import Counter
from pathlib import Path
root=Path(__file__).resolve().parent/'h-public'
uri='https://arxiv.org/pdf/*'
host='https://hypothes.is/api/search'
def collect(offset):
    params={'wildcard_uri':uri,'limit':200,'sort':'created','order':'asc','offset':offset,'group':'__world__'}
    req=net.Request(host+'?'+url.urlencode(params),headers={'Accept':'application/json','User-Agent':'PageFerry-Annotation-Research/0.9.9 (+public selector evaluation)'})
    try:
        with net.urlopen(req,timeout=40)as res:
            assert res.status==200 and res.url.startswith(host+'?')
            d=json.loads(res.read(6_000_000))
    except err.HTTPError as exc:
        print(exc.code,exc.headers.get('Retry-After',''),exc.headers.get('Content-Type',''));raise SystemExit(60)
    stats=Counter();types=Counter();entries=[];shape=Counter();rows=d['rows']
    for r in rows:
        if r.get('group')!='__world__'or 'group:__world__'not in r.get('permissions',{}).get('read',[]):
            stats['other']+=1;continue
        p=re.fullmatch(r'https?://arxiv.org/pdf/([0-9]{4}\.[0-9]{4,5})(?:v([1-9][0-9]?))?(?:\.pdf)?(?:[#?].{0,2048})?',r['uri'],re.I)
        if not p:stats['other_id']+=1;continue
        one=r.get('target',[])
        if len(one)!=1:stats['not_one']+=1;continue
        targets=one[0].get('selector',[])
        for t in targets:
            typ=t.get('type','')
            if typ in ['TextQuoteSelector','TextPositionSelector','PageSelector','RangeSelector','ShapeSelector']:
                types[typ]+=1
                if typ=='PageSelector':
                    shape[','.join(w for w in sorted(t)if re.fullmatch('[a-zA-Z]{1,14}',w)and w in ('index','page','label','type','ref','value','pageNumber','pageIndex','start','end','offset','number'))]+=1
        quotes=[t for t in targets if t.get('type')=='TextQuoteSelector']
        if len(quotes)!=1 or not quotes[0].get('exact'):stats['no_quote']+=1;continue
        quote=quotes[0]
        if len(quote['exact'])>4096:stats['oversize']+=1;continue
        idx=None
        for sel in targets:
            if sel.get('type')=='PageSelector' and isinstance(sel.get('index'),int):idx=sel['index']
        day=r['created'][:10]
        assert re.fullmatch(r'[12]\d\d\d-\d\d-\d\d',day)
        entries.append(dict(paper=p[1],v=int(p[2])if p[2]else 0,page=idx,date=day,
            exact=quote['exact'],pre=(quote.get('prefix')or'')[-32:],post=(quote.get('suffix')or'')[:32]))
        stats['explicit'if p[2]else'unspecified']+=1
    return dict(total=d['total'],offset=offset,count=len(rows),stats=dict(stats),types=dict(types),shapes=dict(shape),entries=entries)
def read(f):return json.loads(f.read_bytes())
def main():
    root.mkdir(exist_ok=True)
    offset=0
    end=200 if 'pilot'in sys.argv else 5600
    records=[]
    while offset<end:
        f=root/f'page-{offset:04d}.json'
        if f.exists():out=read(f)
        else:
            if offset:time.sleep(6.2)
            out=collect(offset)
            with f.open('x',encoding='ascii')as a:json.dump(out,a,ensure_ascii=True,sort_keys=True)
        print(offset,out['count'],out['total'],out['stats'],out['shapes'],flush=True)
        assert out['count']==sum(out['stats'].values())
        records+=out['entries']
        if out['count']==0 or offset+200>=out['total']:break
        offset+=200
    pairs=Counter((t['paper'],t['v'])for t in records if t['v'])
    docs=Counter(t['paper']for t in records)
    print('selectors, papers, explicit editions, with page',len(records),len(docs),len(pairs),sum(t['page']is not None for t in records))
    for n in [1,2,4,8,16,32]:
        print('at least',n,'all/explicit',sum(c>=n for c in docs.values()),sum(c>=n for c in pairs.values()))
if __name__=='__main__':main()
