"""Unmodified reader copies. Only the newly authored targets are transformed."""
from reading_copies import *
from native_pairs import scan,base_text,verify_source
from native_score import pixels
from authentic import match,role
from collections import Counter,defaultdict
import fitz,gc
raw=base/'raw'
controls=['stationary','cover','reverse','mixed']
tools=['pf088','pf083','pf058','gamma','cloner','align','exactmap','fixed','maforn']
extra=['ranges','lift']
def signature(p):return sha(p.read_bytes())
def inspection(k):return int(k[-2:])<3
def lock():
    assert signature(base/'selection.json')=='f7d879171c9b487d172d372e9cc7f3b53adc5e1394cb047a19fcbf1ced77148c'
    assert signature(here/'collection_plan.md')=='b88515d2c47d1d05b8aaf4082d082f893b5bf48fbf39fe3f53ce17a62a7e0883'
    docs=read(base/'read-all.json')
    assert len(docs)==50 and sum(s['n']for s in docs.values())==667
    assert set(read(base/'selection.json')['files'])==set(docs)
    assert sum(sum(s['marks'].values())for s in docs.values())==622
    return docs
def group(v):return dict(Counter(role(a)for a in v))
def stripped(doc):
    # Remove annotation dictionaries and re-open. With translucent
    # highlights, a hidden annotation can still change blend rounding.
    with fitz.open(stream=doc.tobytes(no_new_id=True),filetype='pdf')as x:
        for p in x:x.xref_set_key(p.xref,"Annots","null")
        return fitz.open(stream=x.tobytes(no_new_id=True),filetype='pdf')
def generate(k,m):
    path=raw/k/'read.pdf'
    assert signature(path)==m['sha256']
    setups={}
    with fitz.open(path)as old:
        a=scan(old)
        assert len(a)==sum(m['marks'].values())==len(match(a,a,'strict',0))
        marked=sorted(set(x['page']for x in a));orders={p:i%3 for i,p in enumerate(marked)}
        with stripped(old)as plain:stamps=[pixels(p)for p in plain]
        for name in controls:
            output=base/'controls'/k/(name+'.pdf')
            seq=[]
            for p in range(len(old)):
                c=orders.get(p,0)if name=='mixed'else 0
                seq.extend([p]*[1,0,2][c])
            if name in ('reverse','mixed'):seq.reverse()
            if name!='stationary':seq.insert(0,None)
            with fitz.open()as target:
                for p in seq:
                    if p==None:target.new_page(width=620,height=811)
                    else:target.insert_pdf(old,from_page=p,to_page=p,links=False,annots=False,widgets=False,final=1)
                save(output,target.tobytes(garbage=2,deflate=True,no_new_id=True))
            with fitz.open(output)as d:
                assert len(d)==len(seq)==len({q.xref for q in d})and not scan(d)
                for j,p in enumerate(seq):
                    if p!=None:
                        verify_source(old[p],d[j])
                        assert pixels(d[j])==stamps[p]
            n=Counter(seq)
            setups[name]=dict(seq=seq,sha256=signature(output),n=len(seq),
                    keep=group(x for x in a if n[x['page']]==1),drop=group(x for x in a if not n[x['page']]),
                    double=group(x for x in a if n[x['page']]==2))
    report=dict(key=k,inspection=inspection(k),first=m['sha256'],marks=group(a),n=len(a),controls=setups)
    save(base/'controls'/k/'ready.json',report)
    return report
def histories(docs):
    index=read(here/'posted-list.json')
    before={p['arxiv'].split('v')[0]for p in index}
    seen=set()
    for sample in ['test','dev']:
        data=read(here/'arXivEdits/data/sentence_alignment'/(sample+'.json'))
        for d in data.values()if isinstance(data,dict)else data:
            seen.add(d['arxiv_link'].split('/abs/')[-1].split('v')[0])
    earlier={read(f).get('sha256')for f in (here/'posted/sources').glob('*/*.json')}
    hits=defaultdict(list);blobs=defaultdict(list)
    for k,s in docs.items():
        blobs[s['sha256']].append(k)
        if len(s['citation'])==1:hits[s['citation'][0].split('v')[0]].append(k)
    return dict(repeatID=[v for v in hits.values()if len(v)>1],repeatFile=[v for v in blobs.values()if len(v)>1],
            hitPosted=[x for i,v in hits.items()if i in before for x in v],
            hitEditions=[x for i,v in hits.items()if i in seen for x in v],
            hashPosted=[x for i,v in blobs.items()if i in earlier for x in v])
def stage():
    docs=lock()
    shifts=histories(docs)
    print('overlap',shifts,flush=True)
    record={}
    for k,m in sorted(docs.items()):
        if not m['marks']:continue
        data=generate(k,m)
        record[k]=signature(base/'controls'/k/'ready.json')
        print(k,data['marks'],[sum(data['controls']['mixed'][v].values())for v in ['keep','drop','double']],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    assert list(record)==['rc010','rc207','rc400','rc403']
    save(base/'before.json',dict(groups=record,plan=signature(here/'collection_plan.md'),selection=signature(base/'selection.json'),
            read=signature(base/'read-all.json'),overlap=shifts,stage=signature(Path(__file__))))
    print('stage',signature(base/'before.json'),flush=True)
def relations(docs):
    entries={}
    for k,m in sorted(docs.items()):
        seen=set()
        for mode in ['paper','new']:
            ref=read(base/(mode+'-all.json'))[k]
            h=ref.get('sha256')
            why=ref.get('exclude')
            if h:
                assert signature(raw/k/(mode+'.pdf'))==h
                if h in seen:why='repeat'
                if ref.get('marks'):why='target_annotated'
                if h==m['sha256']:why='identical'
                if h not in seen:seen.add(h)
                if not why and len(ref.get('citation')or[])==1 and ref['citation'][0].split('v')[0]!=m['citation'][0].split('v')[0]:why='different_id'
            else:assert why
            entries[k+'-'+mode]=dict(id=k,mode=mode,inspection=inspection(k),native=bool(m['marks']),source=m['sha256'],
                target=h,exclude=why,n=ref.get('n'))
    for kind in [False,True]:
        for mode in ['paper','new']:
            print(kind,mode,dict(Counter(z['exclude']or'paired'for z in entries.values()if z['mode']==mode and z['native']==kind)),flush=True)
    return entries
def complete():
    docs=lock()
    b=read(base/'before.json')
    assert b['stage']==signature(Path(__file__))and b['read']==signature(base/'read-all.json')
    records=relations(docs)
    reg=dict(before=signature(base/'before.json'),paper=signature(base/'paper-all.json'),new=signature(base/'new-all.json'),editions=records)
    save(base/'full.json',reg)
    print('relations',signature(base/'full.json'),flush=True)
if __name__=='__main__':
    if sys.argv[1]=='init':stage()
    elif sys.argv[1]=='complete':complete()
    else:raise ValueError()
