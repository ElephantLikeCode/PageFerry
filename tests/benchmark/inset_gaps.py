"""Diagnose every loose end in the reported automatic inset cohort.
No change to any reference. Only counts in the machine-readable output.
"""
import sys,json,gc,os
from pathlib import Path
from collections import Counter
import second_stage,second_runner,second_grade as g
from second_grade import fitz,here,scan,vis,role,same,union_match,read,signature
from gold import at,compact,lines
from direct_original import points_in
import acl_fetch
acl_fetch.base=here
from acl_blind import draw
if os.name=='nt':
    import ctypes
    d=ctypes.windll.kernel32
    d.SetErrorMode(d.GetErrorMode()|2)
def ranges(arr):
    return [fitz.Quad([tuple(z[i:i+2]) for i in range(k,k+8,2)]).rect for z in arr for k in range(0,len(z),8)]
def compare(ax,by):
    a,b=ranges(ax),ranges(by)
    X=fitz.Rect(a[0]);Y=fitz.Rect(b[0])
    for v in a:X.include_rect(v)
    for v in b:Y.include_rect(v)
    return sum(abs(k-z)for k,z in zip(X,Y))
def probe(tag,key,a,b,out,check,book,folder):
    t=g.prepare(a,b,book,'inset')
    items=scan(out);obs=vis(b,items)
    edges={}
    for j,y in enumerate(items):
        partners=[]
        for i,x in enumerate(t.before):
            if (x['kind'],x['page'],role(x),x['msg'],x['author'])!=(y['kind'],y['page'],role(y),y['msg'],y['author']):continue
            code=x['xref']
            if (code in t.body and (role(x)=='Reply'or same(x['pts'],y['pts'])))or (code in t.letters and t.letters[code]==(y['page'],obs.get(y['xref']))):
                partners.append(i)
        edges[j]=partners
    loose=[j for j,x in edges.items() if not x]
    assert len(items)-len(loose)==sum(check['place'].values())
    assert all(items[j]['kind']=='Highlight'for j in loose)
    assert len({i for l in edges.values()for i in l})==len(items)-len(loose)
    occupied={i for l in edges.values()for i in l}
    info=[]
    for j in loose:
        y=items[j];p=y['page'];after=obs.get(y['xref'],())
        ln=lines(b[p]);got=set(after)
        options=[]
        for i,x in enumerate(t.before):
            if i in occupied or(x['kind'],x['page'],role(x),x['msg'],x['author'])!=(y['kind'],p,role(y),y['msg'],y['author']):continue
            want=set(points_in_as_tuples(ln,ranges(x['pts'])))
            score=2*len(got&want)/max(1,len(got)+len(want))
            options.append((-score,compare(x['pts'],y['pts']),i,want))
        hit=dict(slot=j+1,options=len(options),wrote=len(after),reordered=p in book['orderChanged'])
        info.append(hit)
        if not options:continue
        options.sort();ff,dis,i,wanted=options[0];x=t.before[i]
        prior=t.letters.get(x['xref'],(p,()))[1]
        hit.update(nearest=i+1,known=len(prior),expected=len(wanted),missing=len(wanted-got),extra=len(got-wanted),
            f1=round(-ff,6),d=round(dis,4),next=round(options[1][1],4)if len(options)>1 else None,
            secondF1=round(-options[1][0],6)if len(options)>1 else None)
        def visible(c):
            text,(l,_,r,_)=ln[c[0]][1][c[1]]
            return bool(text.strip()and r!=l)
        hit.update(visibleMissing=sum(map(visible,wanted-got)),visibleExtra=sum(map(visible,got-wanted)),
            priorSame=bool(prior)and set(prior)==wanted,
            literallySame=compact(at(ln,sorted(wanted)))==compact(at(ln,sorted(got))))
        with fitz.open()as viewer:
            frame=viewer.new_page(width=682,height=112)
            draw(frame,b,p,ranges(x['pts']),fitz.Rect(0,2,340,110))
            draw(frame,b,p,ranges(y['pts']),fitz.Rect(342,2,682,110))
            frame.get_pixmap(matrix=fitz.Matrix(1.7,1.7)).save(folder/(tag+'-'+key+'-'+str(j+1)+'.png'))
    return info
def points_in_as_tuples(ln,rs):return map(tuple,points_in(ln,rs))
def run(tag,tool):
    root=g.lib=second_stage.lib=second_runner.lib=here/tag
    cases=g.targets()
    source=root/'public.json'
    initial=read(source)
    if tool=='pf0form':
        source=root/'mount-follow/comparison.json'
        recordings=read(source)
        folder=root/'mount-follow'
    else:recordings=initial;folder=root
    dest=here/'inset-issues'/(tag+'-'+tool)
    dest.mkdir(parents=True,exist_ok=True)
    ledger={}
    for k,z in sorted(recordings['rows'].items()):
        code,kind=k.split('-')
        if kind!='inset':continue
        r=z['results'][tool]
        if r.get('read',{})==r.get('place',{}):continue
        inputs=second_runner.path(code,kind)
        assert [signature(p)for p in inputs]==z['inputs']
        pdf=folder/'out'/tool/k/'raw.pdf'
        assert signature(pdf)==r['pdf']
        with fitz.open(inputs[0])as a,fitz.open(inputs[1])as b,fitz.open(pdf)as out:
            ledger[k]=probe(tag,k,a,b,out,r,cases[code][kind],dest)
            print(tag,k,len(ledger[k]),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    data=dict(input=signature(source),tool=tool,script=signature(Path(__file__)),positions=ledger)
    raw=(json.dumps(data,ensure_ascii=True,separators=(',',':'),sort_keys=True)+'\n').encode()
    f=dest/'observed.json'
    if not f.exists():
        with f.open('xb')as out:out.write(raw)
    assert f.read_bytes()==raw
    print(signature(f))
if __name__=='__main__':run(*sys.argv[1:])
