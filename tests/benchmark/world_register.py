"""Prepare a dated, open set of public selections. No account access.
Run with --fetch expressly to contact the registered publisher.
Do not publish the capture, selector fields or PDF articles.
"""
import sys,os,json,hashlib,re,collections,datetime,email.utils,html,time
from pathlib import Path
import urllib.request as http,urllib.error as error
import acl_fetch as shared
from acl_fetch import here,sha,dump,read,pin
base=shared.base=here/'world-reprints'
capture=here/'h-public'
def unique(cells):
    d=collections.defaultdict(list)
    for r in cells:d[(r['paper'],r['v'])].append(r)
    return d
def counts(items):return len({r['exact'].strip()for r in items if r['exact'].strip()})
def catalogue():
    pages=sorted(capture.glob('page-*.json'));stat=collections.Counter();rows=[]
    for i,p in enumerate(pages):
        z=read(p)
        assert z['offset']==200*i and z['count']==sum(z['stats'].values())
        stat.update(z['stats']);rows+=z['entries']
    assert z['offset']+200>=z['total']or z['count']==0
    assert stat['explicit']+stat['unspecified']==len(rows)
    keys=unique(rows)
    previous=set()
    for k in ['train','dev','test']:
        x=read(here/f'arXivEdits/data/sentence_alignment/{k}.json')
        previous.update(t['arxiv_link'].split('/abs/')[-1]for t in x.values())
    used=set(previous);selected={}
    priority=lambda k:(-counts(keys[k]),sha(('public-anchor-812/'+k[0]+'/'+str(k[1])).encode()))
    for explicit in [True,False]:
        j=0
        for item in sorted(keys,key=priority):
            paper,v=item
            if paper in used or bool(v)!=explicit or counts(keys[item])<2:continue
            used.add(paper);j+=1
            label=('he'if explicit else'hi')+f'{j:02d}'
            selected[label]=dict(paper=paper,v=v,n=len(keys[item]),distinct=counts(keys[item]))
            if j==24:break
    spec=dict(prompt=sha(here/'world-plan.md'),fetch=sha(Path(__file__)),
        source=sha(here/'world_pages.py'),parts=[sha(p)for p in pages],total=read(pages[0])['total'],
        accessed=sum(stat.values()),groups=dict(stat),papers=len({k[0]for k in keys}),editions=sum(k[1]>0 for k in keys),
        exclusion=len(previous),jobs=selected)
    fp=pin(base/'selection.json',spec)
    return fp,keys,selected
class ExactHost(http.HTTPRedirectHandler):
    def redirect_request(self,*a,**kw):return None
def acquire(key):
    assert re.fullmatch(r'abs/[0-9]{4}\.[0-9]{4,5}|pdf/[0-9]{4}\.[0-9]{4,5}v[1-9][0-9]?',key),key
    pdf=key.startswith('pdf/')
    stem=base/'source'/key.replace('/','-')
    data=stem.with_name(stem.name+('.pdf'if pdf else'.html'))
    receipt=stem.with_name(stem.name+'.json')
    if receipt.exists():
        tag=read(receipt)
        if tag['status']=='ok':assert sha(data)==tag['hash']
        return data,tag
    assert '--fetch'in sys.argv
    stamp=base/'clock'
    if (base/'paused').exists():raise SystemExit('paused by server')
    stamp.parent.mkdir(parents=True,exist_ok=True)
    if stamp.exists():time.sleep(max(0,16.25-time.time()+float(stamp.read_text())))
    stamp.write_text(str(time.time()))
    target='https://arxiv.org/'+key
    request=http.Request(target,headers={'User-Agent':'PageFerry-Reading/0.9.9 (limited academic PDF comparison)'},
                         method='GET')
    cap=24*1024*1024 if pdf else 850000
    try:
        with http.build_opener(ExactHost()).open(request,timeout=83)as res:
            if res.status!=200 or res.url!=target:raise ValueError('unexpected')
            payload=res.read(cap+1)
        if len(payload)>cap:tag=dict(status='size')
        elif pdf and not payload.startswith(b'%PDF-'):tag=dict(status='notPdf')
        elif not pdf and b'submission-history'not in payload:tag=dict(status='noAbstract')
        else:tag=dict(status='ok',hash=pin(data,payload),bytes=len(payload))
    except error.HTTPError as e:
        if e.code in (403,429):
            (base/'paused').write_text(str(e.code)+' '+str(e.headers.get('Retry-After','')))
            raise SystemExit('access paused '+str(e.code))
        tag=dict(status='http'+str(e.code))
    except (error.URLError,ValueError,TimeoutError)as e:tag=dict(status=type(e).__name__)
    pin(receipt,tag)
    return data,tag
def when(s):return datetime.date.fromisoformat(s)
def versions(file):
    text=file.read_text(encoding='utf-8')
    hist=text.split('submission-history',1)[1].split('</div>',1)[0]
    flat=' '.join(html.unescape(re.sub('<[^>]+>',' ',hist)).split())
    versions=re.findall(r'\[v(\d+)\]\s*([A-Za-z]{3},\s+\d{1,2}\s+[A-Za-z]{3}\s+\d{4}\s+\d\d:\d\d:\d\d\s+(?:UTC|GMT|[+-]\d{4}))',flat)
    days=[email.utils.parsedate_to_datetime(day).date().isoformat()for v,day in versions]
    if not days or [int(v)for v,d in versions]!=list(range(1,1+len(days)))or sorted(days)!=days:return []
    return days
def history():
    h,data,jobs=catalogue()
    print('world',len(jobs),h,flush=True)
    histories={}
    for label,record in jobs.items():
        p,v=record['paper'],record['v'];items=data[p,v]
        info,t=acquire('abs/'+p)
        days=versions(info)if t['status']=='ok'else[]
        choice=histories[label]=dict(abstract=t,history=days,status='noList')
        if not days:pass
        elif v and v>=len(days):choice['status']='current'if v==len(days)else'notListed'
        else:
            if not v:
                groups=collections.defaultdict(list)
                for j in range(len(days)-1):
                    for row in items:
                        if (when(row['date'])-when(days[j])).days>=5 and row['date']<days[j+1]:groups[j+1].append(row)
                if groups:
                    v=min(groups,key=lambda w:(-counts(groups[w]),w))
                    items=groups[v]
            if v and len(days)<=99:
                choice.update(status='eligible',start=v,final=len(days),n=len(items),distinct=counts(items))
                pin(base/'selectors'/(label+'.json'),items)
            else:choice['status']='noInterval'
        print(label,t['status'],len(days),choice['status'],choice.get('n',''),flush=True)
    review=dict(cohort=h,items=histories)
    print('lists',pin(base/'versions.json',review),flush=True)
    return review,jobs
def stage_docs():
    meta,jobs=history()
    answers={}
    for k,rec in meta['items'].items():
        if rec['status']!='eligible':continue
        p=jobs[k]['paper']
        docs=answers[k]=[]
        for v in (rec['start'],rec['final']):
            path,t=acquire(f'pdf/{p}v{v}')
            docs.append(t)
            print('pdf',k,v,t['status'],flush=True)
            if t['status']!='ok':break
    reg=dict(cohort=meta['cohort'],versions=sha(base/'versions.json'),entries=answers)
    print('registered papers',len(answers),pin(base/'received.json',reg),flush=True)
if __name__=='__main__':
    if 'articles'in sys.argv:stage_docs()
    elif 'history'in sys.argv:history()
    else:
        fp,_,records=catalogue()
        print('selection',fp,len(records))
