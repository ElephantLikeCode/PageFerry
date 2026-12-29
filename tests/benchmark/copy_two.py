"""Secondary independent check. Two print extractors; no training or candidate tuning."""
from copy_lens import paths
from copy_count import *
from copy_grade import union_match
from gold import compact,lines
import pypdfium2 as pdfium
import numpy as np
from functools import lru_cache
from collections import Counter

def mupdf_text(book,i):
    for _,row in lines(book[i]):
        for letter,(l,t,r,b) in row:
            yield letter,(float(l)+r)*.5,(float(t)+b)*.5

def pdfium_text(doc,i):
    page=doc[i]
    field=page.get_textpage()
    try:
        w,h=page.get_size()
        assert page.get_rotation()==0
        n=field.count_chars()
        if not n:return
        chars=field.get_text_range(0,n)
        if len(chars)!=n:
            chars=[field.get_text_range(z,1)for z in range(n)]
        for k,c in enumerate(chars):
            if not compact(c):continue
            try:l,y,r,v=field.get_charbox(k,loose=True)
            except (ValueError,RuntimeError):l,y,r,v=field.get_charbox(k)
            yield c,(l+r)*.5,h-(y+v)*.5
    finally:
        field.close();page.close()

class Grid:
    def __init__(self,doc,extract):
        self.text=[];self.coord=[];self.series=[];self.positions=[]
        for i in range(len(doc)):
            vec=[];chars=[];loc=[]
            for glyph,x,y in extract(doc,i):
                c=compact(glyph)
                if not c:continue
                chars.append(c)
                loc.extend([len(vec)]*len(c));vec.append((x,y))
            self.text.append(chars);self.series.append("".join(chars));self.positions.append(loc)
            self.coord.append(np.array(vec,dtype=np.float64).reshape((-1,2)))
    def read(self,m):
        if m['kind']not in ('Highlight','Underline','StrikeOut','Squiggly'):return
        k=m['page']
        if not 0<=k<len(self.series):return
        pts=self.coord[k];x,y=pts.T
        mask=np.zeros(len(pts),bool)
        for line in m['pts']:
            assert len(line)%8==0
            for i in range(0,len(line),8):
                q=line[i:i+8]
                mask|=(min(q[0::2])<=x)&(x<max(q[0::2]))&(min(q[1::2])<=y)&(y<max(q[1::2]))
        b=np.nonzero(mask)[0]
        if not len(b)or b[-1]+1-b[0]!=len(b):return
        lo,hi=int(b[0]),int(b[-1]+1)
        seq=self.text[k]
        body="".join(seq[lo:hi])
        if not body:return
        return (lo,hi),body,len("".join(seq[:lo]))
    @lru_cache(maxsize=4096)
    def find(self,text,side):
        found=None
        for i,g in enumerate(self.series):
            loc=self.positions[i]
            j=g.find(text)
            if j<0:continue
            if found or g.find(text,j+1)>=0:return
            l=j+side;r=j+len(text)-side
            if l and loc[l]==loc[l-1]or r<len(loc)and loc[r-1]==loc[r]:return
            found=(i,(loc[l],loc[r-1]+1))
        return found
    def area(self,key):
        i,(l,r)=key
        a=self.coord[i][l:r];assert len(a)
        return np.array([a[:,0].min(),a[:,1].min(),a[:,0].max(),a[:,1].max()])

def grids(f):
    with fitz.open(f)as mu,pdfium.PdfDocument(f)as pdf:
        assert len(mu)==len(pdf)
        for ix,p in enumerate(mu):
            assert p.rotation==0 and p.cropbox==p.mediabox and p.mediabox.x0==p.mediabox.y0==0
            q=pdf[ix]
            assert max(abs(p.rect.width-q.get_size()[0]),abs(p.rect.height-q.get_size()[1]))<.02
            q.close()
        return Grid(mu,mupdf_text),Grid(pdf,pdfium_text)

def marks(g,m):
    z=[t.read(m)for t in g]
    if not all(z) or z[0][1]!=z[1][1]:return
    return z
def target(a,b,m):
    z=marks(a,m)
    if not z:return
    ids=[x[0]for x in z]
    body=z[0][1];n=len(body)
    p=m['page']
    for level,side in [('window',32),('window',24),('window',16),('window',8),('quote',0)]:
        if side and (n+2*side<64 or n<32 and side!=32) or (not side and n<32):continue
        ref=[]
        for g,h,k,(_,_,j)in zip(a,b,ids,z):
            s=g.series[p]
            if j<side or j+n+side>len(s):break
            segment=s[j-side:j+n+side]
            if g.find(segment,side)!=(p,k):break
            loc=h.find(segment,side)
            if not loc:break
            ref.append(loc)
        if len(ref)!=2:continue
        if ref[0][0]!=ref[1][0]or np.max(abs(b[0].area(ref[0])-b[1].area(ref[1])))>3:continue
        return level,(ref[0][0],(ref[0][1],ref[1][1]))
def reference(j):
    src,dst=pair(j)
    a,b=grids(src),grids(dst)
    with fitz.open(src)as s,fitz.open(dst)as t:
        truth=identity(j,s,t)
        old=scan(s)
        first=set(truth.letters)
        expected={}
        for m in old:
            hit=target(a,b,m)
            if hit:expected[m['xref']]=hit
        # Agreed supplemental pages must agree with primary pages as well.
        assert all(truth.letters[i][0]==expected[i][1][0]for i in expected.keys()&first)
        assert len(first)==67 and len(old)==207
    return b,old,first,expected
def compare(b,old,first,reference,raw):
    post=[]
    if raw.is_file():
        with fitz.open(raw)as f:post=scan(f)
    pts={}
    for m in post:
        hit=marks(b,m)
        if hit:pts[m['xref']]=tuple(z[0]for z in hit)
    def drop(rows):
        return [{**m,'msg':'','author':''}for m in rows]
    out=dict(provided=len(post),raw=signature(raw)if raw.is_file()else None)
    for name,subset in categories(first,reference).items():
        quotes={i:reference[i][1]for i in subset}
        allowed=[m for m in old if m['xref']in quotes]
        exact=union_match(allowed,post,{},quotes,pts)
        position=union_match(drop(allowed),drop(post),{},quotes,pts)
        assert len(exact)<=len(position)<=min(len(post),len(allowed))
        out[name]=[len(exact),len(position)]
    return out
def categories(first,reference):
    out={}
    for q in ['window','quote']:
        keys={i for i,(kind,_)in reference.items()if q==kind}
        out[q+'Old']=keys&first
        out[q+'New']=keys-first
    out['total']=set(reference)
    return out

def main():
    name='edition'
    cases=read(base/name/'registered.json')['cases']
    output=base/'two-text';output.mkdir(exist_ok=True)
    chosen={k:j for k,j in cases.items()if j['mode']=='new'}
    assert len(chosen)==1
    for key,j in chosen.items():
        b,old,first,answers=reference(j)
        more=['pf089','pf091','pf093']
        protocol=dict(docs=signature(base/name/'registered.json'),input=j['inputs'],
            script=signature(Path(__file__)),plan=signature(here/'copy_two.md'),methods=j['tools']+more,
            n=len(old),known=len(first),rechecked={q:len(ids)for q,ids in categories(first,answers).items()})
        save(output/'protocol.json',protocol)
        print('reference',protocol['rechecked'],flush=True)
        results={}
        for tag in protocol['methods']:
            folder=paths(name,key,tag)
            f=folder/'run.json'
            assert f.is_file(),tag
            results[tag]={**compare(b,old,first,answers,folder/'raw.pdf'),"run":signature(f)}
            z=results[tag]
            print(tag,z['provided'],z['total'],z['windowOld'],z['windowNew'],z['quoteNew'],flush=True)
        save(output/'scores.json',dict(lock=signature(output/'protocol.json'),results=results))
if __name__=='__main__':main()
