"""Independent paper gold. No PageFerry, Gamma or other matcher involved.
Select by arXivEdits sentence ids plus retrievable ranges in two real PDFs.
Never publishes content. Public papers may have individual reuse conditions.
"""
import fitz,unicodedata,re,json,sys,math
from pathlib import Path
from collections import Counter,defaultdict
from fetch import DATA,order,table,pdfpath,digest,source
from shuffle import lines,under
from functools import lru_cache
fitz.TOOLS.mupdf_display_errors(False)
fitz.TOOLS.mupdf_display_warnings(False)
pairs=DATA/'pairs'
def dump(f,obj):f.write_text(json.dumps(obj,ensure_ascii=True,sort_keys=True,separators=(',',':')),encoding="utf8")
def read(f):return json.loads(f.read_text("utf8"))
def sha(f):return digest(f.read_bytes())
def compact(t):
    a=unicodedata.normalize('NFKC',t).translate(str.maketrans({'’':"'",'‘':"'",'−':'-','“':'"','”':'"','‐':'-','‑':'-','\u00ad':'','\u200b':''}))
    return ''.join(a.split())
def join(text):
    literal=[];unwrapped=[];chars=[];flat=[];stripped=[]
    for l,(_,line) in enumerate(text):
        for j,(c,box)in enumerate(line):
            v=compact(c)
            pt=(l,j)
            x=len(chars)
            chars.append(pt)
            literal.append(v)
            flat.extend([x]*len(v))
            if j==len(line)-1 and v=='-':continue
            unwrapped.append(v)
            stripped.extend([x]*len(v))
    return ((''.join(literal),flat),(''.join(unwrapped),stripped)),chars
def boxes(text,pts):
    groups=defaultdict(list)
    for i,j in pts:
        if abs(text[i][0][0]-1)>0.001 or abs(text[i][0][1])>.001:return []
        groups[i].append(text[i][1][j][1])
    out=[]
    for seq in groups.values():
        b=fitz.Rect()
        for z in seq:b|=fitz.Rect(z)
        if b.is_empty or b.width<.3 or b.height<.3:return []
        out.append(b)
    return out
def at(text,pts):
    return ''.join(text[i][1][j][0] for i,j in pts)
def points_in(text,rects):
    # As in tests/shuffle.py, half-open PDF rectangles tested on glyph centers.
    pts=[]
    if not rects:return pts
    bs=[tuple(r)for r in rects]
    for i,(_,glyphs)in enumerate(text):
        for j,(_,(l,t,r,b))in enumerate(glyphs):
            x=(l+r)*.5;y=(t+b)*.5
            if any(x>=x0 and x<x1 and y>=y0 and y<y1 for x0,y0,x1,y1 in bs):pts.append([i,j])
    return pts
def rects(a):
    v=a.vertices
    return [fitz.Quad(v[i:i+4]).rect for i in range(0,len(v),4)]
class Book:
    def __init__(self,doc):
        self.doc=doc
        self.text=[lines(p) for p in doc]
        self.sheets=[join(t)for t in self.text]
    def anchor(self,s):
        found={}
        target=compact(s)
        for page,(indexes,glyphs)in enumerate(self.sheets):
            for raw,loc in indexes:
                idx=raw.find(target)
                while idx!=-1:
                    stop=idx+len(target)
                    if not(idx and loc[idx-1]==loc[idx] or stop<len(loc)and loc[stop-1]==loc[stop]):
                        begin=loc[idx];end=loc[stop-1]+1
                        found[(page,begin,end)]=([list(pt)for pt in glyphs[begin:end]],raw,loc,idx)
                        if len(found)>1:return 'multiple'
                    idx=raw.find(target,idx+1)
        if not found:return 'unmapped'
        ((page,begin,end),(pts,raw,loc,idx)),=found.items()
        return dict(page=page,pts=pts,begin=begin,idx=idx,loc=loc)
    def crop(self,picking,from_,to_):
        m=picking['loc'];s=picking['idx']+from_;e=picking['idx']+to_
        if s>0 and m[s-1]==m[s] or e<len(m) and m[e-1]==m[e]:return None
        st=m[s]-picking['begin'];end=m[e-1]+1-picking['begin']
        return dict(page=picking['page'],pts=picking['pts'][st:end])
    def check(self,t):
        l=self.text[t['page']]
        b=boxes(l,t['pts'])
        return bool(b)and points_in(l,b)==t['pts']
def stage(k,i,a):
    dest=pairs/('ar%02d'%i)
    dest.mkdir(parents=True,exist_ok=True)
    versions=[pdfpath(k,str(v)) for v in [1,2]]
    if not all(f.is_file()for f in versions):return 'waiting'
    if (dest/'lock.json').is_file():return 'cached'
    meta=dict(edition=k,personal=False,group='paper',idx=i,split='dev' if i<24 else 'hold',original=[sha(p) for p in versions])
    d=[fitz.open(f) for f in versions]
    try:
        if any(not len(x)or x.needs_pass for x in d):raise ValueError('PDF unavailable')
        meta['pages']=[len(t)for t in d]
        # Preserve original layout. Remove pre-existing interactive objects for a clean measurement.
        def clean(doc):
            clone=fitz.open()
            clone.insert_pdf(doc,links=False,annots=False,widgets=False)
            return clone
        old,new=map(clean,d)
        A=Book(old);B=Book(new)
        src=set(a['1']);dst=set(a['2'])
        xy=[(x,y) for x,y in a['alignment'] if x in src and y in dst]
        xcount=Counter(x for x,y in xy);ycount=Counter(y for x,y in xy)
        omit=set(a['skipped_alignment_indices'])
        manual={tuple(z)for p in ('manual_alignment_paragraph_alignment','manual_alignment_top_k')for z in a[p]}
        reject=Counter()
        options=defaultdict(list)
        meta['links']=len(xy)
        for x,y in sorted(xy,key=lambda z:order(z[0])):
            oldt,newt=a['1'][x],a['2'][y]
            if xcount[x]!=1 or ycount[y]!=1:reject['one_many']+=1;continue
            if x in omit or y in omit:reject['skipped']+=1;continue
            if re.search(r'\[(?:MATH|CITATION|REF|EQUATION)\]',oldt+newt):reject['placeholder']+=1;continue
            if min(sum(c.isalnum()for c in s)for s in [oldt,newt])<24:reject['short']+=1;continue
            s=A.anchor(oldt);t=B.anchor(newt)
            if isinstance(s,str):reject['source_'+s]+=1;continue
            if isinstance(t,str):reject['target_'+t]+=1;continue
            if not A.check(s):reject['source_geometry']+=1;continue
            if not B.check(t):reject['target_geometry']+=1;continue
            tag='same' if compact(oldt)==compact(newt)else 'revised'
            if tag=='same' and len(options[tag])>=12:
                # Deterministic 1–3 consecutive words on another unchanged sentence.
                z=sorted((j for j,l in enumerate(oldt.split())if any(c.isalpha()for c in l)),key=lambda j:order(x+'#'+str(j)))
                for j in z:
                    words=oldt.split()
                    start=sum(len(compact(l)) for l in words[:j]);end=start+sum(len(compact(l))for l in words[j:j+1+int(order(x)[0],16)%3])
                    if not 2<=end-start<=25:continue
                    s0,t0=A.crop(s,start,end),B.crop(t,start,end)
                    if not s0 or not t0 or not A.check(s0)or not B.check(t0):continue
                    tag='fragment';s,t=s0,t0;break
                if tag!='fragment':reject['no_fragment']+=1;continue
            if len(options[tag])>=(8 if tag=='fragment' else 12):reject['quota']+=1;continue
            coords=boxes(A.text[s["page"]],s['pts'])
            goals=boxes(B.text[t["page"]],t['pts'])
            options[tag].append(dict(x=x,y=y,source=s['page'],page=t['page'],before=s['pts'],after=t['pts'],kind=tag,
                manual=(x,y)in manual,lines=[len(coords),len(goals)],literal=compact(at(A.text[s['page']],s['pts']))==compact(at(B.text[t['page']],t['pts']))))
        truth={}
        for ix,r in enumerate(sorted([z for group in options.values()for z in group],key=lambda b:order("serial/"+b['x']))):
            key='case-%04d'%(ix+1)
            b=boxes(A.text[r['source']],r['before'])
            page=old[r['source']]
            annot=page.add_highlight_annot([z.quad for z in b])
            annot.set_info(title="Reader",content=key)
            old.xref_set_key(annot.xref,"NM",fitz.get_pdf_str("pf-"+key))
            annot.update()
            truth[key]=r
        assert len(truth)+sum(reject.values())==len(xy)
        meta.update(n=len(truth),reject=dict(reject),strata={g:len(v)for g,v in options.items()})
        dump(dest/'truth.json',truth)
        if truth:
            for book,f in [(old,'old.pdf'),(new,'new.pdf')]:
                (dest/f).write_bytes(book.tobytes(garbage=3,deflate=True,no_new_id=True))
            with fitz.open(dest/'old.pdf')as u,fitz.open(dest/'new.pdf')as v:
                loaded={}
                for p in u:
                    marks=list(p.annots())
                    if not marks:continue
                    z=lines(p)
                    for ann in marks:
                        key=ann.info['content']
                        assert key not in loaded and ann.type[1]=='Highlight'
                        got=points_in(z,rects(ann))
                        assert got==truth[key]['before'] and got==under(z,rects(ann))
                        loaded[key]=got
                assert set(truth)==set(loaded)
                assert not any(list(p.annots())for p in v)
                assert [lines(p)for p in v]==B.text
            meta['input_sha256']=[sha(dest/f)for f in ('old.pdf','new.pdf')]
        meta['gold']=sha(dest/'truth.json')
        dump(dest/'lock.json',meta)
        return str(meta['strata'])+' / '+str(meta['links'])
    finally:
        for doc in d:doc.close()
if __name__=='__main__':
    data=table()
    for i,k in enumerate(sorted(data,key=order)[:36]):
        if i>=24 and '--hold'not in sys.argv:continue
        if i<24 and '--only-hold'in sys.argv:continue
        v=stage(k,i,data[k])
        if v not in ('cached','waiting'):print(i,k,v,flush=True)
