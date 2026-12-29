"""Two independent reading locations per TOC entry, on ten public releases.
No matching software sees outlines, title strings or references.
"""
from han_editions import ROOT,BASE,SIZE,inp,sign,save
from gold import DATA,Book,at,compact,points_in,boxes,read,sha
from reader_marks import old_copy,write_pair
from collections import Counter,defaultdict
import sys,fitz,re,gc
from pathlib import Path
assert DATA==ROOT
ED=list(SIZE)
PATHS=[(0,9),(1,2),(3,4),(5,6),(7,8)]
han=re.compile(r'[\u3400-\u9fff]')
def plain(raw):
    doc=fitz.open()
    doc.insert_pdf(raw,links=False,widgets=False,annots=False)
    doc.set_metadata({})
    return doc
def glyphs(B,p,s,t):
    (ink,loc),pts=B.sheets[p][0][0],B.sheets[p][1]
    if not 0<=s<t<=len(loc)or (s>0 and loc[s-1]==loc[s])or(t<len(loc)and loc[t-1]==loc[t]):return
    hit=dict(page=p,pts=[list(z)for z in pts[loc[s]:loc[t-1]+1]])
    if compact(at(B.text[p],hit['pts']))!=ink[s:t] or not B.check(hit):return
    return hit
def singles(s,word):
    n=0
    while True:
        k=s.find(word,n)
        if k<0:return
        yield k
        n=k+1
def locate(B,entry):
    level,title,page,pt=entry
    name=compact(title)
    p=page-1
    if not name or p<0 or p>=len(B.sheets)or pt.get('page',p)!=p:return
    body=B.sheets[p][0][0][0]
    hits=[]
    for i in singles(body,name):
        g=glyphs(B,p,i,i+len(name))
        if not g:continue
        box=boxes(B.text[p],g['pts'])[0]
        # Heading must be on the page identified by its real PDF bookmark.
        # Require a close printed line, allowing the baseline or top edge.
        xy=pt.get('to')
        if not xy:continue
        # Named Dests in these files are raw PDF points. The reference
        # glyphs are top-left oriented. Apply the official page transform.
        if pt.get('kind')!=fitz.LINK_NAMED:continue
        y=(fitz.Point(xy)*B.doc[p].transformation_matrix).y
        if not box.y0-24<=y<=box.y1+2:continue
        hits.append(i)
    if len(hits)==1:return p,hits[0],hits[0]+len(name)
class Outlines:
    def __init__(self,B,toc):
        self.B=B
        self.toc=toc
        self.names=defaultdict(list)
        self.refs=[locate(B,t)for t in toc]
        edges=defaultdict(set)
        for i,ref in enumerate(self.refs):
            self.names[self.key(i)].append(i)
            if ref:edges[ref[0]].add(ref[1])
        self.ends={i:min([s for s in edges[p]if s>=t]+[len(B.sheets[p][0][0][0])])
            for i,v in enumerate(self.refs)if v for p,s,t in [v]}
    def key(self,i):
        level,title=self.toc[i][:2]
        return level,compact(title)
    def picks(self,i):
        if not self.refs[i]:return
        p,s,t=self.refs[i]
        body=self.B.sheets[p][0][0][0]
        name=body[s:t];word=re.search(r'[\u3400-\u9fff]+',name)
        if word:
            start=s+word.start()
            n=[2,4,1,0][i%4]
            if n:yield 'term',start,min(start+n,s+word.end())
            else:yield 'title',s,t
        # First complete Chinese clause or sentence below the heading.
        prose=body[t:self.ends[i]]
        for m in re.finditer(r'[^。！？；]{12,95}[。！？；]',prose):
            u=m.group()
            if len(han.findall(u))<max(9,len(u)//3)or '\ufffd'in u:continue
            v=han.search(u)
            a=t+m.start()+v.start()
            e=t+m.end()
            if e-a>=14 and glyphs(self.B,p,a,e):
                yield 'passage',a,e
                break
    def select(self):
        used=defaultdict(set)
        skipped=Counter()
        marks=[]
        for i,ref in enumerate(self.refs):
            if not ref:skipped['missing_heading']+=2;continue
            raw=list(self.picks(i))
            skipped['no_candidate']+=2-len(raw)
            p,s,t=ref
            for label,a,e in raw:
                hit=glyphs(self.B,p,a,e)
                if not hit:skipped['geometry']+=1;continue
                block={tuple(v)for v in hit['pts']}
                if used[p]&block:skipped['overlap']+=1;continue
                used[p].update(block)
                marks.append((p,a,e,i,dict(source=p,before=hit['pts'],stratum=label)))
        assert len(marks)+sum(skipped.values())==len(self.refs)*2
        return sorted(marks),dict(skipped)
def target(old,new,m):
    p,a,e,i,item=m
    key=old.key(i)
    if len(old.names[key])!=1 or len(new.names[key])!=1:return 'outline'
    j=new.names[key][0]
    if not new.refs[j]:return 'heading'
    q,u,v=new.refs[j]
    body=new.B.sheets[q][0][0][0];source=old.B.sheets[p][0][0][0]
    text=source[a:e]
    if item['stratum']=='passage':
        # Require printed prose unique in both complete PDFs as well as in-section.
        left=old.B.anchor(text);right=new.B.anchor(text)
        if isinstance(left,str)or left['page']!=p or left['pts']!=item['before']:return 'source_repeated'
        if isinstance(right,str):return 'revised_or_repeated'
        indices=list(singles(body[v:new.ends[j]],text))
        if len(indices)!=1:return 'outside'
        start=v+indices[0]
    else:start=u+a-old.refs[i][1]
    end=start+e-a
    hit=glyphs(new.B,q,start,end)
    if not hit or body[start:end]!=text or (item['stratum']=='passage'and (hit['pts']!=right['pts']or q!=right['page'])):return 'geometry'
    return hit
def stage(k,one,two,write):
    d=DATA/'pairs'/k
    if write and (d/'lock.json').is_file()and (ROOT/'stages'/(k+'.json')).is_file():
        prior=read(ROOT/'stages'/(k+'.json'))
        assert prior['lock']==sha(d/'lock.json')
        return prior
    with fitz.open(inp(one))as src,plain(src)as A:
        orig=Outlines(Book(A),src.get_toc(False))
        picks,skip=orig.select()
        items=[(m,[r.quad for r in boxes(orig.B.text[p],m['before'])]) for p,a,e,i,m in picks]
        assert picks
        orig_bytes=old_copy(src,items)
        with fitz.open(inp(two))as other,plain(other)as C:
            final_bytes=C.tobytes(garbage=3,deflate=True,no_new_id=True)
            with fitz.open(stream=final_bytes,filetype='pdf')as B:
                new=Outlines(Book(B),other.get_toc(False))
                value=[];flow=Counter();status=Counter();types=Counter()
                for mark in picks:
                    item=mark[-1]
                    result=target(orig,new,mark)
                    key=item['stratum'];types[key]+=1
                    if isinstance(result,str):
                        flow[result]+=1
                        value.append(dict(**item,kind='unknown',page=None,after=[],literal=False))
                    else:
                        flow['confirmed']+=1;status[key]+=1
                        value.append(dict(**item,page=result['page'],after=result['pts'],kind='retained',literal=True,witness=['outline','glyphs']))
                count=dict(versions=[one,two],pages=[len(A),len(B)],outline=len(orig.refs),links=len(orig.refs)*2,drawn=len(picks),reject=skip,target=dict(flow),
                       types=dict(types),verified=dict(status))
                if write:
                    meta=dict(personal=False,group='bilingual',idx=k,reject=skip,origin=[sha(inp(one)),sha(inp(two))])
                    count['lock']=write_pair(k,meta,'reviews',orig_bytes,final_bytes,value,flow)
                    save(ROOT/'stages'/(k+'.json'),count)
                return count
def main(check):
    (ROOT/'stages').mkdir(exist_ok=True)
    (DATA/'pairs').mkdir(exist_ok=True)
    copies=read(ROOT/'editions.json')
    assert set(copies)==set(SIZE)
    for k in SIZE:
        assert copies[k]['sha256']==sha(inp(k))
    archive=ROOT/'order.json'
    data=dict(plan=sha(BASE/'hanbook-plan.md'),order=PATHS,sources=list(SIZE),source=sha(BASE/'han_editions.py'))
    if not check:save(archive,data)
    catalog={}
    for n,(i,j)in enumerate(PATHS):
        key='hb%02d'%n
        rec=stage(key,ED[i],ED[j],not check)
        print(key,rec['pages'],rec['links'],rec['drawn'],rec['reject'],rec['types'],rec['target'],rec['verified'],flush=True)
        catalog[key]=rec
        gc.collect();fitz.TOOLS.store_shrink(94)
    if not check:
        save(ROOT/'inputs.json',dict(original=sha(archive),copies=sha(ROOT/'editions.json'),method=sha(Path(__file__)),
           helpers={k:sha(BASE/k)for k in ['gold.py','reader_marks.py','han_editions.py','hanbook-plan.md']},files=catalog))
if __name__=='__main__':main('--check'in sys.argv)
