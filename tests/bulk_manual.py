"""Optional, independent holdout for the bulk-transfer feature.

Use the first six complete chapters, four disjoint later chapters, or the chapters in between,
from two Python library references.
Neither document, the location key, nor third party PDFs ship with the app.
Mark selection uses PyMuPDF, never a PageFerry search result. A short or
repeated quote is identified using an exact 24-character flank on each side.
A long selection needs no common flank. Actual revisions have two distinct
anchors bracketing an edit and never count as an automatic transfer.
"""
from collections import defaultdict,Counter
from pathlib import Path
from zipfile import ZipFile
from functools import lru_cache
import random,sys,re,fitz
from prose import stream,draw_boxes
from shuffle import lines,under
from carry import finish,digest,root,write

def chapters(zips,version,final,middle=False):
    archive=zips/("py"+version+".zip")
    with ZipFile(archive) as z:
        name,=[n for n in z.namelist() if Path(n).name=="library.pdf"]
        with fitz.open(stream=z.read(name),filetype="pdf") as book:
            starts={s:p-1 for level,s,p in book.get_toc() if level==1}
            if middle:
                first,last=starts["Binary Data Services"],starts["Numeric and Mathematical Modules"]
            elif final:
                first,last=starts["Numeric and Mathematical Modules"],starts["Data Compression and Archiving"]
            else:
                first,last=starts["Introduction"],starts["Binary Data Services"]
            assert 120<last-first<250
            d=fitz.open()
            d.insert_pdf(book,from_page=first,to_page=last-1,annots=False,links=False,widgets=False)
            return d,{"archive":digest(archive),"first":first+1,"last":last}

def prepare(folder,final=False,middle=False):
    assert not (final and middle)
    name="middle" if middle else "fresh" if final else "library"
    a,m=chapters(folder,"12",final,middle)
    b,n=chapters(folder,"13",final,middle)
    A,old,orig=stream(a)
    B,new,dest=stream(b)
    rng=random.Random(78400192 if middle else 19203782 if final else 26274039)
    ids=defaultdict(set)
    answers={}
    @lru_cache(maxsize=50)
    def source_lines(i):return lines(a[i])
    @lru_cache(maxsize=50)
    def target_lines(i):return lines(b[i])
    def add(i,l,r,j,u,v,kind):
        if any(x in ids[i] for x in range(l,r)):return False
        x=A[i][0][l:r]
        y=B[j][0][u:v]
        if not x or not y or x[0][2].y0<76 or x[-1][2].y1>a[i].rect.height-74:return False
        if y[0][2].y0<76 or y[-1][2].y1>b[j].rect.height-74:return False
        for seq in [x,y]:
            wrap=seq[-1][1][0]-seq[0][1][0]
            if wrap>1 or (wrap and not 6<=seq[-1][2].y0-seq[0][2].y0<=20):return False
        src=[t[1] for t in x];trg=[t[1] for t in y]
        rects=draw_boxes(x)
        if under(source_lines(i),rects)!=src or under(target_lines(j),draw_boxes(y))!=trg:return False
        k=f"case-{len(answers)+1:04d}"
        sheet=a[i];marker=sheet.add_highlight_annot([r.quad for r in rects])
        marker.set_info(content=k,title="Reader")
        marker.update()
        ids[i].update(range(l,r))
        answers[k]={"class":kind,"policy":"review" if kind=="revision" else "location",
          "before":src,"source":i,"page":j,"after":trg}
        return True
    # Extract real wording changes between two exact flanks. Require that
    # both flanks are unique in both documents, on one target page.
    def unique(text,s):
        p=text.find(s)
        return p>=0 and text.find(s,p+1)<0
    def idx(text):
        lut={}
        for i,line in enumerate(text):
            for j in range(len(line)-23):
                key=line[j:j+24]
                lut[key]=None if key in lut else (i,j)
        return lut
    targets=idx(new)
    def changed():
        edits=[]
        for i,(_,tokens) in enumerate(A):
            p=old[i]
            for h,(l,_) in enumerate(tokens):
                if l<24:continue
                left=p[l-24:l]
                start=targets.get(left)
                if not start:continue
                j,at=start;u=at+24
                if p[l:l+5]==new[j][u:u+5]:continue
                for _,r in tokens[h:h+4]:
                    right=p[r:r+24]
                    stop=targets.get(right)
                    if not stop or stop[0]!=j:continue
                    v=stop[1]
                    src=p[l:r];dst=new[j][u:v]
                    if not (3<=len(src)<=48 and 3<=v-u<=54):continue
                    if src.lower()==dst.lower() or src in dst or dst in src:continue
                    if not re.search("[A-Za-z]",src) or not re.search("[A-Za-z]",dst):continue
                    if unique(orig,left) and unique(orig,right):
                        edits.append((i,l,r,j,u,v));break
        rng.shuffle(edits)
        count=0
        for it in edits:
            if add(*it,"revision"):count+=1
            if count==32:break
        return count
    print('Real edits',changed(),flush=True)
    del targets
    pool=[(i,h) for i,(_,tokens) in enumerate(A) for h in range(len(tokens))]
    for kind,limit in [("term",96),("repeated",96),("phrase",192)]:
        rng.shuffle(pool)
        count=0
        for i,h in pool:
            entries=A[i][1]
            width=1 if kind=="term" else 2 if kind=="repeated" else rng.choice([4,6,8,10])
            if h+width>len(entries):continue
            l,r=entries[h][0],entries[h+width-1][1]
            q=old[i][l:r]
            if not re.search("[A-Za-z]",q):continue
            if kind=="term" and not 2<=len(q)<=9:continue
            if kind=="repeated" and not 4<=len(q)<=26:continue
            if kind=="phrase" and not 16<=len(q)<=122:continue
            margin=0 if kind=="phrase" else 24
            if l<margin or r+margin>len(old[i]):continue
            if margin and unique(orig,q):continue
            key=old[i][l-margin:r+margin]
            if not unique(orig,key) or not unique(dest,key):continue
            j=next(j for j,z in enumerate(new) if key in z)
            u=new[j].index(key)+margin
            if add(i,l,r,j,u,u+len(q),kind):
                count+=1
                if count>=limit:break
        assert count==limit,(kind,count)
    finish(name,a,b,answers)
    write(root/name/"sources.json",[m,n])
if __name__=="__main__":
    prepare(Path(sys.argv[1]),"--final" in sys.argv[2:],"--middle" in sys.argv[2:])
