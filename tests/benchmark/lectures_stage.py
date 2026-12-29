"""Real lecture revisions; simulated reading locations. Label without the applications."""
from gold import DATA,Book,at,compact,points_in,boxes,read,sha
from reader_marks import old_copy,write_pair
from uji_letters import base
from course_files import registration
from collections import Counter,defaultdict
from pathlib import Path
import fitz,sys,gc,subprocess,json,hashlib
D=Path(__file__).resolve().parent
assert DATA==D/'lectures'
def pin(p,v):
    data=v if isinstance(v,bytes)else(json.dumps(v,ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n').encode()
    assert p.resolve().is_relative_to(DATA.resolve())and not p.is_symlink()
    if not p.exists():
        p.parent.mkdir(parents=True,exist_ok=True)
        with p.open('xb')as h:h.write(data)
    assert sha(p)==hashlib.sha256(data).hexdigest()
def file(code):return base/'library'/(code+'.pdf')
def stripped(raw):
    doc=fitz.open()
    doc.insert_pdf(raw,links=False,widgets=False,annots=False)
    doc.set_metadata({})
    return doc
def line_map(row):
    s='';index=[]
    for j,(c,b)in enumerate(row[1]):
        token=compact(c)
        index.extend([j]*len(token))
        s+=token
    return s,index
class Slides:
    def __init__(self,src):
        b=self.book=Book(src)
        self.words=[[line_map(row)[0]for row in page]for page in b.text]
        self.refs=defaultdict(set)
        for p,lines in enumerate(self.words):
            for line in lines:self.refs[line].add(p)
    def span(self,p,k,u,v,whole=False):
        text,m=line_map(self.book.text[p][k])
        if whole:
            # Keep a complete ligature when the desired span starts or ends within one.
            while u>0 and m[u-1]==m[u]:u-=1
            while v<len(m)and m[v-1]==m[v]:v+=1
        if not 0<=u<v<=len(m):return
        pts=[[k,j]for j in range(m[u],m[v-1]+1)]
        hit=dict(page=p,pts=pts)
        if compact(at(self.book.text[p],pts))!=text[u:v]or not self.book.check(hit):return
        return hit,u,v
    def mark(self,p,lane):
        b=self.book
        w,h=b.doc[p].rect.width,b.doc[p].rect.height
        eligible=[]
        for k,(direction,letters)in enumerate(b.text[p]):
            name=self.words[p][k]
            if len(name)<8 or sum(c.isalpha()for c in name)<5:continue
            bb=boxes(b.text[p],[[k,j]for j in range(len(letters))])
            if not bb or bb[0].is_empty:continue
            x,y=(bb[0].x0+bb[0].x1)/(w*2),(bb[0].y0+bb[0].y1)/(h*2)
            if .1<y<.85:eligible.append(((x-.5)**2+(y-.5)**2,k))
        if not eligible:return 'line'
        _,k=min(eligible)
        body=self.words[p][k]
        n=min(len(body),[1,4,10,len(body)][lane])
        u=(len(body)-n)//2
        hit=self.span(p,k,u,u+n,True)
        if not hit:return 'geometry'
        s,u,v=hit
        return p,k,u,v,dict(source=p,before=s['pts'],stratum=['glyph','fragment','phrase','line'][lane])
def locate(mark,old,new):
    p,k,u,v,data=mark
    line=old.words[p][k]
    if old.words[p].count(line)!=1:return 'source_repeated'
    if line not in new.refs:return 'revised_or_missing'
    chosen=set()
    for helper in set(old.words[p]):
        if len(helper)<10 or helper==line or sum(x.isalpha()for x in helper)<5:continue
        if old.refs[helper]&old.refs[line]!={p}:continue
        target=new.refs[helper]&new.refs[line]
        if len(target)==1:
            page=next(iter(target))
            if new.words[page].count(line)!=1:return 'target_repeated'
            chosen.add((page,new.words[page].index(line)))
    if len(chosen)!=1:return 'no_unique_pair'
    q,j=chosen.pop()
    result=new.span(q,j,u,v)
    if not result:return 'destination_geometry'
    assert compact(at(old.book.text[p],data['before']))==compact(at(new.book.text[q],result[0]['pts']))
    return result[0]
def capture(label,one,two,spec):
    dst=DATA/'pairs'/label
    with fitz.open(file(one))as src,stripped(src)as clean:
        first=Slides(clean)
        picks=spec[one]['selected']
        assert picks==[(2*j+1)*len(src)//24 for j in range(12)]
        rejects=Counter();marks=[]
        for j,p in enumerate(picks):
            m=first.mark(p,j%4)
            if isinstance(m,str):rejects[m]+=1
            else:marks.append(m)
        items=[(m,[r.quad for r in boxes(first.book.text[p],m['before'])])for p,k,u,v,m in marks]
        prior=old_copy(src,items)
        with fitz.open(file(two))as next_,stripped(next_)as pub:
            final=pub.tobytes(deflate=True,garbage=3,no_new_id=True)
        with fitz.open(stream=final,filetype='pdf')as dest:
            revised=Slides(dest)
            answers=[];counts=Counter();lanes=Counter();verified=Counter();shift=0
            for mark in marks:
                item=mark[-1]
                ref=locate(mark,first,revised)
                lanes[item['stratum']]+=1
                if isinstance(ref,str):
                    counts[ref]+=1
                    answers.append(dict(**item,kind='unknown',page=None,after=[],literal=False))
                else:
                    counts['confirmed']+=1
                    shift+=int(mark[0]!=ref['page'])
                    verified[item['stratum']]+=1
                    answers.append(dict(**item,kind='retained',page=ref['page'],after=ref['pts'],literal=True,
                                        witness=['line','cooccurrence','glyphs']))
            result=dict(versions=[one,two],pages=[len(src),len(dest)],links=12,drawn=len(items),reject=dict(rejects),
                target=dict(counts),moved=shift,types=dict(lanes),verified=dict(verified))
            assert len(items)+sum(rejects.values())==12
            if marks:
                meta=dict(personal=False,group='edition',idx=label,reject=dict(rejects),origin=[sha(file(one)),sha(file(two))])
                result['lock']=write_pair(label,meta,'reviews',prior,final,answers,counts)
            return result
def main():
    entries=registration()
    assert sha(base/'editions.json')=='d9db759ef3ac9dc8937babf2f4537c4b9c730abe4d3c4cbfc485579f715de625'
    pin(DATA/'editions.json',(base/'editions.json').read_bytes())
    pin(DATA/'chosen.json',(base/'chosen.json').read_bytes())
    Z=read(DATA/'editions.json')
    assert Z['registered']==sha(DATA/'chosen.json')
    assert set(entries)==set(Z['files'])
    init=dict(original=sha(DATA/'chosen.json'),copies=sha(DATA/'editions.json'),method=sha(Path(__file__)),
        helpers={k:sha(D/k)for k in ['gold.py','reader_marks.py','lectures.md','lecture_sample.md','course_files.py','lecture_sources.py']})
    pin(DATA/'before.json',init)
    records={}
    for t in range(1,13):
        key='le%02d'%t;x='b%02d'%t;y='c%02d'%t
        assert all(sha(file(k))==Z['files'][k]['sha256']for k in [x,y])
        cache=DATA/'stages'/(key+'.json')
        if cache.exists():
            v=read(cache);assert not v.get('drawn')or v['lock']==sha(DATA/'pairs'/key/'lock.json')
        else:
            subprocess.run([sys.executable,D/'ramcheck.py','3850','24800'],check=True,stdout=subprocess.DEVNULL)
            v=capture(key,x,y,Z['files']);pin(cache,v)
        records[key]=v
        print(key,v['drawn'],v['target'],v['moved'],flush=True)
        fitz.TOOLS.store_shrink(94);gc.collect()
    pin(DATA/'inputs.json',dict(**init,files=records))
    print('complete',sha(DATA/'inputs.json'))
if __name__=='__main__':main()
