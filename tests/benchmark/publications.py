"""Acquire only the unambiguous final article associated with a discussion."""
from attachments import *
def official(k,rec):
    links=set(rec['finals'])
    roots={p if p.endswith('/')else up.urljoin(p,'.')for p in links}
    if len(roots)!=1:return 'no_unique_paper'
    baseurl=next(iter(roots))
    if '/articles/'in rec['at']and not rec['at'].startswith(baseurl):return 'conflict'
    offered=[p for p in links if p.endswith('.pdf')]
    if not offered:
        page,u=get(baseurl,paths(k+'-publication.html'),5_000_000)
        if u!=baseurl:return 'moved'
        offered=[p for p in extract(page,u)if p.startswith(baseurl)and re.fullmatch(r'[a-z0-9-]+-[0-9]+-[0-9]+-[0-9]{4}\.pdf',p[len(baseurl):])]
    if len(offered)!=1:return 'no_unique_pdf'
    url=offered[0]
    owner=up.urlsplit(url).netloc.split('.')[0]
    segment=baseurl.split('/articles/')[1].strip('/').replace('/','-')
    if url!=baseurl+owner+'-'+segment+'.pdf':return 'unexpected_id'
    return url
def main():
    entries=read(paths("index.json"));src=read(paths("attachments.json"))
    dest=paths("finals.json");revs=read(dest)if dest.exists()else{}
    expected={p for v in entries.values()for p in v.get('referees',[])}
    assert expected and expected=={r['url']for r in src.values()}
    active={k for d in src.values()if d.get('marks',0)>0 and not d.get('duplicate') for k in d['sources']}
    print('eligible',len(active),flush=True)
    for k,a in sorted(entries.items()):
        if k not in active:continue
        file=paths(k+'-published.pdf')
        if k in revs:
            if 'sha'in revs[k]:
                assert sha(file.read_bytes())==revs[k]['sha'];continue
            if '--retry'not in sys.argv:continue
        t={}
        try:
            u=official(k,a)
            if not allowed(u):
                t=dict(error=u)
            else:
                t={'url':u}
                b,at=get(u,file,62_000_000)
                obj=inspect(b)
                t.update(sha=sha(b),bytes=len(b),at=at,**obj)
                del b
        except Exception as e:
            t.update(error=getattr(e,'code',type(e).__name__))
            if t['error']in(403,429):
                revs[k]=t;save(dest,revs);print('paused',t['error']);return
        print(k,t.get('pages',0),t.get('error','ok'),t.get('objects',{}),flush=True)
        revs[k]=t;save(dest,revs)
    print('ready',sum(bool(a.get('sha'))for a in revs.values()),flush=True)
if __name__=='__main__':main()
