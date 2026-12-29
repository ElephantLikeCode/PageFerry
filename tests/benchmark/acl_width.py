"""Read-only sensitivity checks following inspectable, fixed registrations."""
from acl_measure import *
from acl_blind import assign, BoundaryIndex, fingerprint, boxes, draw
from gold import at,compact
import hashlib
home=base/'sensitivity'
auto=('pf099','pfwordB','gamma_plain')

def register():
    cfg=freeze()
    labels=base/'blind/decisions.json'
    assert sha(labels)=='c77b3fb58985ba0cade7c514375ceefd7b5db767f51194392d884085d35c720d'
    assert sha(base/'registration.json')=='5db011bb66168a09f40d044db712f77e90dc1e2770c4a2fbc125239bf6cd8c45'
    policy=dict(scripts={k:sha(here/k)for k in ('acl_width.py','acl_width.md','acl_measure.py','acl_blind.py','grade.py')},
        study=sha(base/'registration.json'),review=sha(labels),auto=auto,tools=cfg['methods']+['selector'])
    return pin(home/'criteria.json',policy),policy
def observe(d,files,x,t):
    key=d.name
    f=base/'measure'/t/(key+'.json')
    q=read(f)
    status=base/'selector'/(key+'.json')if t=='selector'else base/'outputs'/t/key/'run.json'
    assert sha(status)==q['source']
    truth=read(d/'truth.json')
    fn=grade.evaluate
    xy={}
    def witness(label,a,loc,*args,**kw):
        rec=fn(label,a,loc,*args,**kw)
        if loc and rec['pred'] and rec['pred']!='multiple':
            p=rec['pred']
            assert grade.fp(*loc)==p and xy.setdefault(p,loc)==loc
        return rec
    grade.evaluate=witness
    try:
        if t=='selector':rows=list(selector_rows(truth,d,files,x))
        else:
            with fitz.open(files[1])as doc:rows=grade.grade_one(d,t,doc,{})['rows']
    finally:grade.evaluate=fn
    data=[compact_row(z,truth[z['id'].split('/')[1]])for z in rows]
    assert data==q['data'],(t,key)
    return data,xy,sha(f)
def lengths(g,ref,got):
    want=set(map(tuple,ref));pred=set(map(tuple,got));delta=want^pred
    def status(el):
        i,j=el;c,(l,_,r,_)=g[i][1][j]
        return int(r!=l)+int(bool(c.strip())and r!=l)
    a=Counter(map(status,delta))
    shared=sum(status(x)==2 for x in want&pred)
    return [len(want),len(pred),len(want&pred),shared,a[0],a[1],a[2],int(compact(at(g,ref))==compact(at(g,got)))]
def attempt(cfg,d,files,x,tools):
    tag,cfg=cfg
    label=d.name;truth=read(d/'truth.json')
    decision=read(base/'blind/decisions.json')['classes']
    index=read(base/'blind/index.json')['records']
    task=home/'marks'/label
    actual=[m for m in tools if not(task/(m+'.json')).is_file()]
    if not actual:return
    budget(3350)
    with fitz.open(files[0])as old,fitz.open(files[1])as new:
        left=BoundaryIndex(old);right=BoundaryIndex(new)
        keys={}
        for k,v in truth.items():
            code=label+'/'+k
            if v['kind']!='unknown':keys[code]=v['page'],v['after'];continue
            if decision.get(code)!='same':continue
            evidence,result=assign(left,right,v)
            anchor=(evidence['page'],evidence['after'])
            assert result=='candidate'and fingerprint(*anchor)==index[code]['target']
            keys[code]=anchor
        for t in actual:
            f=base/'measure'/t/(label+'.json')
            if not f.exists():continue
            assert t in cfg['tools']
            data,loc,receipt=observe(d,files,x,t)
            scores=[];regions={}
            for row in data:
                k=row['id'];m=row['method'];p=row['prediction']
                if not p or p=='multiple':continue
                j,pts=loc[p]
                if k not in keys:
                    if m in auto:
                        name=k+'/'+p
                        assert regions.setdefault(name,(j,pts))==(j,pts)
                    continue
                ref,goal=keys[k]
                if j!=ref or p==grade.fp(ref,goal):continue
                scores.append([k,m,p,*lengths(right.text[j],goal,pts)])
            if regions:pin(home/'internal'/label/(t+'.json'),regions)
            pin(task/(t+'.json'),dict(plan=tag,proof=receipt,scores=scores,samples=sorted(regions)))
        del left,right
    gc.collect();fitz.TOOLS.store_shrink(91)
def panels():
    tag,policy=register()
    regions={}
    for d,_,_ in available('hold'):
        for t in ('pf099','pfwordB','gamma'):
            mark=read(home/'marks'/d.name/(t+'.json'))
            assert mark['plan']==tag
            if not mark['samples']:continue
            loc=read(home/'internal'/d.name/(t+'.json'))
            assert mark['samples']==sorted(loc)
            for key,where in loc.items():
                assert key.endswith('/'+grade.fp(*where))
                assert regions.setdefault(key,where)==where
    key=lambda name:hashlib.sha256(('extra positions 32903 / '+name).encode()).hexdigest()
    order=sorted(regions,key=key)
    # Images are rendered from the paper, with the candidate's physical
    # glyphs tinted. A blank range remains unverified.
    vals={}
    for d,files,x in available('hold'):
        ids=[k for k in order if k.split('/')[0]==d.name]
        if not ids:continue
        source=read(d/'truth.json')
        with fitz.open(files[0])as old,fitz.open(files[1])as new:
            g=BoundaryIndex(old);j=BoundaryIndex(new)
            for k in ids:
                pos=order.index(k)+1;ref=source[k.split('/')[1]]
                i=ref['source'];a=ref['before'];l,b=regions[k]
                x=boxes(g.text[i],a);y=boxes(j.text[l],b)if b and 0<=l<len(new)else []
                link=home/'internal'/('%03d.pdf'%pos)
                vals[k]=dict(number=pos,image=bool(x and y),literal=bool(x and y)and compact(at(g.text[i],a))==compact(at(j.text[l],b)))
                if not x or not y or link.exists():continue
                with fitz.open()as v:
                    m=v.new_page(width=668,height=92)
                    m.insert_text((4,14),str(pos),fontsize=10)
                    draw(m,old,i,x,fitz.Rect(26,1,343,90))
                    draw(m,new,l,y,fitz.Rect(350,1,667,90))
                    pin(link,v.tobytes(garbage=4,no_new_id=True,deflate=True))
            del g,j
        fitz.TOOLS.store_shrink(95)
    for i in range(0,len(order),7):
        chunk=order[i:i+7]
        with fitz.open()as doc:
            page=doc.new_page(width=668,height=92*len(chunk))
            for j,k in enumerate(chunk):
                n=vals[k]['number']
                dst=fitz.Rect(0,92*j,668,92*j+92)
                if not vals[k]['image']:
                    page.insert_text((4,92*j+20),str(n)+' no glyphs')
                    continue
                with fitz.open(home/'internal'/('%03d.pdf'%n))as s:page.show_pdf_page(dst,s,0)
                page.draw_line((0,92*j+91),(668,92*j+91),color=(.65,.65,.65))
            path=home/('inspect-%02d.png'%(i//7))
            if not path.exists():pin(path,page.get_pixmap(matrix=fitz.Matrix(1.75,1.75)).tobytes('png'))
        fitz.TOOLS.store_shrink(85)
    print('panels',len(order),pin(home/'review.json',dict(plan=tag,cases=vals)))
def confirm(labels):
    tag,policy=register();index=read(home/'review.json')
    assert tag==index['plan']
    items=index['cases']
    classes={'s':'same','g':'range','e':'edited','d':'different','?':'unclear'}
    assert len(labels)==len(items)
    verdicts={}
    for k,z in items.items():
        v=classes[labels[z['number']-1]]
        assert v!='same'or z['literal']
        assert z['image']or v=='unclear'
        verdicts[k]=v
    rec=dict(plan=tag,review=sha(home/'review.json'),verdicts=verdicts)
    print(Counter(verdicts.values()),pin(home/'judgment.json',rec))
def finish():
    tag,policy=register()
    records={};rows=[];samples=set()
    for d,files,x in available('hold'):
        for m in policy['tools']:
            path=home/'marks'/d.name/(m+'.json')
            entry=read(path)
            assert entry['plan']==tag and entry['proof']==sha(base/'measure'/m/(d.name+'.json'))
            records[d.name+'/'+m]=entry['proof']
            samples.update(entry['samples'])
            rows.extend(entry['scores'])
    assert samples==set(read(home/'review.json')['cases'])
    f=io.StringIO()
    w=csv.writer(f,lineterminator='\n')
    w.writerow('id method prediction expected observed common shared_letters zero blank visible same_text'.split())
    w.writerows(rows)
    proof=dict(plan=tag,data=pin(home/'ranges.csv',f.getvalue().encode()),observations=len(rows),sessions=records)
    print('inspection',len(rows),pin(home/'receipt.json',proof))
if __name__=='__main__':
    cfg=register()
    what=sys.argv[1]
    if what=='panels':panels()
    elif what=='confirm':confirm(''.join(sys.argv[2:]))
    elif what=='finish':finish()
    elif what=='register':print(cfg[0])
    else:
        tools=cfg[1]['tools']if what=='all'else what.split(',')
        for d,files,x in available('hold'):
            attempt(cfg,d,files,x,tools)
            print(d.name,'ok',flush=True)
