"""Replay real review mark geometry. Keys stay private until after staging.
The saved publications and their rendered text must never be redistributed.
"""
from gold import *
from run import save,available
from pybuild import witness
from discussion import paths
import random,gc
TYPES={'Highlight','Underline','StrikeOut','Squiggly'}
def read_marks(doc,book):
    items=[];skipped=Counter();natives=Counter()
    for p in doc:
        for mark in p.annots():
            if mark.irt_xref:continue
            t=mark.type[1]
            if t not in TYPES:continue
            natives[t]+=1
            try:
                v=mark.vertices
                if not v or len(v)%4:skipped['no_quads']+=1;continue
                quads=[fitz.Quad(v[j:j+4])for j in range(0,len(v),4)]
                if any(q.is_empty or not q.is_convex for q in quads):
                    skipped['quad_shape']+=1;continue
                pts=points_in(book.text[p.number],[q.rect for q in quads])
            except Exception:skipped['unreadable']+=1;continue
            if not pts:skipped['no_printed_text']+=1;continue
            if not compact(at(book.text[p.number],pts)):skipped['empty_text']+=1;continue
            items.append((dict(source=p.number,before=pts,stratum=t),quads))
    assert sum(natives.values())==len(items)+sum(skipped.values())
    return items,dict(skipped),dict(natives)
def unchanged(A,B,item):
    p=item['source']
    q=compact(at(A.text[p],item['before']))
    primary=witness(A,B,item)
    if len(q)<48 or primary in ('conflict','target_cluster'):return primary
    old=A.anchor(q);new=B.anchor(q)
    if isinstance(old,str)or isinstance(new,str):return primary
    if old['page']!=p or old['pts']!=item['before']:return primary
    if not B.check(new):return primary
    if isinstance(primary,dict):
        if primary['page']!=new['page']or primary['after']!=new['pts']:return 'conflict'
        primary['witness'].append('long')
        return primary
    return dict(**item,page=new['page'],after=new['pts'],literal=True,lines=[1,1],witness=['long'])
def old_copy(raw,items):
    old=fitz.open()
    old.insert_pdf(raw,annots=False,widgets=False,links=False)
    for i,(t,quads)in enumerate(items):
        p=old[t['source']]
        key='case-%04d'%(i+1)
        a=p.add_highlight_annot(quads)
        a.set_info(title='Reader',content=key)
        old.xref_set_key(a.xref,'NM',fitz.get_pdf_str('paper-'+key))
        a.update()
    old.set_metadata({})
    b=old.tobytes(deflate=True,garbage=3,no_new_id=True)
    old.close()
    with fitz.open(stream=b,filetype='pdf')as check:
        count=0
        for p in check:
            marks=list(p.annots())
            if not marks:continue
            plain=lines(p)
            for a in marks:
                t,qs=items[count];count+=1
                assert a.type[1]=='Highlight'and a.info['content']=='case-%04d'%count
                assert a.info['title']=='Reader'
                assert t['source']==p.number and t['before']==points_in(plain,rects(a))
                assert len(a.vertices)==len(qs)*4
                values=[v for q in qs for pt in q for v in pt]
                actual=[v for pt in a.vertices for v in pt]
                assert max(abs(u-v)for u,v in zip(values,actual))<=0.005
        assert count==len(items)
    return b
def write_pair(name,base,split,old,new,values,flow):
    d=pairs/name;d.mkdir(exist_ok=True)
    refs={'case-%04d'%(i+1):item for i,item in enumerate(values)}
    assert len(refs)==len(values)
    summary=dict(**base,split=split,n=len(refs),strata=dict(Counter(t['kind']for t in values)),flow=dict(flow))
    if (d/'lock.json').exists():
        lock=read(d/'lock.json')
        assert read(d/'truth.json')==refs
        assert [sha(d/f)for f in ('old.pdf','new.pdf')]==lock['input_sha256']
        assert lock['gold']==sha(d/'truth.json')
        return sha(d/'lock.json')
    dump(d/'truth.json',refs)
    for tag,raw in [('old',old),('new',new)]:(d/(tag+'.pdf')).write_bytes(raw)
    assert [sha(d/f)for f in ('old.pdf','new.pdf')]==[digest(old),digest(new)]
    summary.update(input_sha256=[digest(old),digest(new)],gold=sha(d/'truth.json'))
    dump(d/'lock.json',summary)
    return sha(d/'lock.json')
def build(uid,source,release,name):
    blob=paths(uid+'.pdf').read_bytes(); assert digest(blob)==source['sha']
    page=source['sources'][0]
    track={}
    with fitz.open(stream=blob,filetype='pdf')as raw:
        A=Book(raw)
        items,skipped,counts=read_marks(raw,A)
        report=dict(edition=uid,publication=page,eligible=len(items),reject=skipped,native=counts,records=track)
        if not items:return report
        b=old_copy(raw,items)
        params=dict(group='edition',personal=False,idx=name,sampled=counts,reject=skipped,origin=source['sha'])
        if release and release.get('sha'):
            out=paths(page+'-published.pdf').read_bytes()
            assert digest(out)==release['sha']
            with fitz.open(stream=out,filetype='pdf')as newer:
                assert not any(list(p.annots())for p in newer)
                B=Book(newer)
                values=[];flow=Counter()
                for it,_ in items:
                    z=unchanged(A,B,it)
                    if isinstance(z,str):
                        flow[z]+=1
                        values.append(dict(**it,kind='unknown',page=None,after=[],literal=False))
                    else:
                        flow['confirmed']+=1
                        values.append(dict(**z,kind='retained'))
                track['rv'+name]=write_pair('rv'+name,params,'reviews',b,out,values,flow)
                del B
            report.update(flow=dict(flow),target=release['sha'])
            del out
        rng=random.Random(int(order('open-review-20261227/'+uid),16))
        seq=[p for p in range(len(raw))for _ in range(rng.randrange(3))]
        rng.shuffle(seq);values=[];flow=Counter()
        with fitz.open()as shuffled:
            shuffled.new_page(width=520,height=715).insert_text((32,55),'Page correspondence control')
            for j,p in enumerate(seq):
                shuffled.insert_pdf(raw,from_page=p,to_page=p,annots=False,widgets=False,links=False,final=j==len(seq)-1)
            for it,qs in items:
                hits=[j+1 for j,p in enumerate(seq)if p==it['source']]
                kind=('drop','keep','double')[len(hits)]
                flow[kind]+=1
                values.append(dict(**it,kind=kind,page=hits[0]if len(hits)==1 else None,targets=hits,literal=True,after=it['before']))
            block=shuffled.tobytes(garbage=3,deflate=True,no_new_id=True)
        with fitz.open(stream=block,filetype='pdf')as check:
            cache={}
            for (it,qs),ref in zip(items,values):
                for p in ref['targets']:
                    if p not in cache:cache[p]=lines(check[p])
                    assert points_in(cache[p],[q.rect for q in qs])==it['before']
        track['rn'+name]=write_pair('rn'+name,params,'reviewneg',b,block,values,flow)
        report['control']=dict(flow)
    return report
def main():
    links=read(paths("index.json"));src=read(paths("attachments.json"));dst=read(paths("finals.json"))
    assert len(links)==22
    assert {p for v in links.values()for p in v.get('referees',[])}=={t['url']for t in src.values()}
    eligible=sorted(k for k,r in src.items()if r.get('marks')and not r.get('duplicate'))
    assert {src[k]['sources'][0]for k in eligible}<=dst.keys()
    result={}
    for i,uid in enumerate(eligible):
        row=src[uid]
        res=build(uid,row,dst.get(row['sources'][0]),'%02d'%i)
        result[uid]=res
        print(uid,res['eligible'],res['reject'],res.get('flow',{}),res.get('control',{}),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    x=paths('measures.json')
    if x.exists():assert read(x)==result
    else:dump(x,result)
    print(len(result),'locked',sha(x),flush=True)
if __name__=='__main__':main()
