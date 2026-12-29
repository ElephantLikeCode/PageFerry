"""Second reader for the GPO study, after the initial registration.
Use 'ref' after annual_decode.py. Compare the registered results with
'recheck' after annual_trial.py finish. No edits of primary data. PDFium
ids below exclude whitespace, not duplicate characters in other locations.
Do not publish cache files with the page geometry."""
import bisect,collections,csv,gc,io,json,math,os,re,struct,sys
from pathlib import Path
import fitz,pypdf,pypdfium2 as alt
import acl_fetch
from acl_fetch import sha,read,pin,here
base=acl_fetch.base=here/'annual'
from gold import at,boxes,compact,lines
assert base==Path(os.environ['PF_LAB']).resolve()
study=sha(base/'registration.json')
assert study=='22173bd2fa2ce03f62292774f08361883989d0ede148356953c4d85192c3e814'
cfg=read(base/'registration.json')
folder=base/'second'
grid=struct.Struct('<IIdddd')
pick=lambda k:re.findall(r'case-\d{4}',str(k))
def key(c):
    keys=set(pick(c))
    assert len(keys)==1
    return next(iter(keys))
def out(name):
    return folder/(name+'.bin')
def index(data):
    # List per page, sorted by upper-origin y. Coordinates are PDF points.
    x=[[[]for p in range(48)] for k in range(2)]
    for p,i,a,b,c,d in grid.iter_unpack(data):
        x[0][p].append((b,a,i));x[1][p].append((d,c,i))
    for pages in x:
        for page in pages:page.sort()
    return x
def select(g,p,b):
    hit=set();z=g[p]
    for x,y,X,Y in b:
        for _,u,i in z[bisect.bisect_left(z,(y,)):bisect.bisect_left(z,(Y,))]:
            if x<=u<X:hit.add(i)
    return sorted(hit)
def quad(q,h=None):
    assert q and len(q)%8==0
    out=[]
    for i in range(0,len(q),8):
        x=list(map(float,q[i:i+8:2]));y=list(map(float,q[i+1:i+8:2]))
        if h!=None:y=[h-t for t in y]
        out.append((min(x),min(y),max(x),max(y)))
    return out
def annotations(file,sizes):
    rec=collections.defaultdict(list);extra=collections.Counter()
    with pypdf.PdfReader(file)as pdf:
        assert len(pdf.pages)==48
        for p,pg in enumerate(pdf.pages):
            assert pg.rotation==0
            w,h=sizes[p]
            for box in [pg.mediabox,pg.cropbox]:
                assert max(abs(float(u)-v)for u,v in zip(box,[0,0,w,h]))<.06
            for ref in pg.get('/Annots',pypdf.generic.ArrayObject()).get_object():
                t=ref.get_object();value=str(t.get('/Contents','')).strip()
                if not pick(value):extra[str(t.get('/Subtype'))]+=1;continue
                label=key(value)
                assert t['/Subtype']=='/Highlight'
                rec[label].append((p,quad(t['/QuadPoints'],h),value))
    return rec,dict(extra)
def bind():
    raw=base/'decoder/all.json'
    key=pin(folder/'plan.json',dict(study=study,decoder=sha(raw),program=sha(Path(__file__)),pypdf=pypdf.__version__,
        pdfium=str(alt.PDFIUM_INFO),wrapper=str(alt.PYPDFIUM_INFO),mupdf=fitz.VersionBind))
    return key,read(raw)['rows']
def check(name):
    d=base/'pairs'/name
    assert sha(d/'lock.json')==cfg['books'][name]
    locks=read(d/'lock.json')
    assert locks['gold']==sha(d/'truth.json')
    assert locks['input_sha256']==[sha(d/w)for w in ('old.pdf','new.pdf')]
    return read(d/'truth.json')
def reference(name,truth,d,phase,orig):
    f=d/(phase+'.pdf');pack=bytearray();chars=collections.defaultdict(dict);sizes=[]
    pdf=alt.PdfDocument(f)
    assert len(pdf)==48
    hist=collections.Counter()
    for p in range(48):
        view=pdf[p];h=view.get_height();sizes.append([view.get_width(),h])
        page=view.get_textpage()
        for i in range(page.count_chars()):
            c=alt.raw.FPDFText_GetUnicode(page.raw,i)
            if not c or c>0x10ffff or not compact(chr(c)):continue
            norm=chr(c)
            # Only handle the break marker positively identified by PDFium.
            if c==2:
                is_break=alt.raw.FPDFText_IsHyphen(page.raw,i)
                hist['break'if is_break==1 else'other']+=1
                if is_break==1:norm='-'
            chars[p][i]=(chr(c),norm)
            l,b,r,t=page.get_charbox(i)
            a,e,j,k=page.get_charbox(i,loose=True)
            center=((l+r)/2,h-(b+t)/2,(a+j)/2,h-(e+k)/2)
            assert all(math.isfinite(q)for q in center)
            pack.extend(grid.pack(p,i,*center))
        page.close();view.close()
    pdf.close()
    g=index(pack);before=phase=='old'
    if not before:hist.update(rows=len(pack)//grid.size)
    if before:
        notes,issues=annotations(f,sizes)
        assert set(notes)==set(truth)and not issues
    refs={};cache={}
    with fitz.open(f)as reader:
        for id,z in truth.items():
            p=z['source']if before else z['page']
            if p is None:continue
            if p not in cache:cache[p]=lines(reader[p])
            pts=z['before']if before else z['after']
            if before:
                (source,b,word),=notes[id];assert source==p and word==id
            else:b=[tuple(t)for t in boxes(cache[p],pts)]
            want=compact(at(cache[p],pts));assert want
            raw=[]
            for j,kind in enumerate(['ink','advance']):
                ids=select(g[j],p,b)
                literal,norm=[compact(''.join(chars[p][i][s]for i in ids))for s in (0,1)]
                if j==0:
                    assert (literal==want)==orig[id]['match'] and len(literal)-len(want)==orig[id]['delta']
                raw.append(dict(literal=literal==want,hyphen=norm==want,n=len(ids),k=sum(chars[p][i][0]!=chars[p][i][1]for i in ids)))
                hist[kind+'Raw']+=int(literal==want);hist[kind+'Fixed']+=int(norm==want)
            hist['n']+=1
            refs[id]=raw
    return dict(records=refs,hist=dict(hist),sizes=sizes,cache=None if before else pin(out(name),bytes(pack)))
def refs():
    plan,src=bind()
    total=collections.defaultdict(collections.Counter);jobs={}
    for name in cfg['books']:
        meta=folder/(name+'.json');d=base/'pairs'/name
        q=check(name)
        if not meta.exists():
            v={s:reference(name,q,d,s,src[name][s])for s in ('old','new')}
            pin(meta,dict(plan=plan,**v))
        result=read(meta);assert result['plan']==plan and result['new']['cache']==sha(out(name))
        for s in ('old','new'):total[s].update(result[s]['hist'])
        jobs[name]=result
        print(name,[result[s]['hist']['inkFixed']for s in ('old','new')],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(92)
    print('second',pin(folder/'index.json',dict(plan=plan,total=total,books=jobs)),dict(total))
if __name__=='__main__'and sys.argv[1]=='ref':refs()
