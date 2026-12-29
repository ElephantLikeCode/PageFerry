"""Reference-only visual audit for the nonprimary proceedings subset.
This program reads only the existing input papers, truth and protocol.
No transfer code or outputs are read. Figures stay out of public data.
"""
import json,hashlib,sys,io,subprocess,gc,re
from pathlib import Path
from collections import Counter
from acl_boundary import BoundaryIndex
from acl_stage import base,here,read,sha,fitz,pin,compact,at,boxes,flat_at
root=base/'blind'
def fingerprint(page,points):
    return 'p'+str(page+1)+'-'+hashlib.sha256(json.dumps(points).encode()).hexdigest()[:16]
def assign(old,new,v):
    i=v['source']
    marks=v['before']
    text=flat_at(old.text[i],marks,0)
    start=old.first[i][0].get(tuple(marks[0]))
    if start is None or not text or '\0'in text or '\ufffd'in text:return None,'boundary'
    stop=start+len(text)
    if old.pages[0][i][start:stop]!=text:return None,'source'
    r=old.point(i,start,stop)
    if not r or r[0]!=marks:return None,'region'
    options=[]
    s=old.pages[0][i]
    for j,t in enumerate(new.pages[0]):
        index=t.find(text)
        while index!=-1:
            before=0
            while before<min(120,start,index)and t[index-before-1]==s[start-before-1]:before+=1
            end=index+len(text)
            after=0
            while after<min(120,len(t)-end,len(s)-stop)and t[end+after]==s[stop+after]:after+=1
            quote=t[index-before:end+after]
            if len(quote)>=22 and sum(c.isalnum()for c in quote)>=8:
                options.append((len(quote),j,index,end,before,after,quote))
            index=t.find(text,index+1)
    options.sort(reverse=True)
    if not options:return None,'insufficient'
    count,j,index,end,left,right,q=options[0]
    if len(options)>1 and count-options[1][0]<24:return None,'close'
    if '\0'in q or '\ufffd'in q or old.unique(q,0)!=(i,start-left)or new.unique(q,0)!=(j,index-left):return None,'shared'
    chosen=new.point(j,index,end)
    if not chosen or flat_at(new.text[j],chosen[0],0)!=text:return None,'region'
    return dict(page=j,after=chosen[0],length=count,focus=len(text),left=left,right=right,lead=count-options[1][0]if len(options)>1 else None),'candidate'
def draw(out,doc,idx,ranges,block):
    page=doc[idx]
    # Actual page renders, with no original annotations and no proposed
    # transfers. Green and amber are diagnostic boxes only.
    r=fitz.Rect(ranges[0])
    for t in ranges[1:]:r|=t
    expanded=fitz.Rect(r.x0-24,r.y0-17,r.x1+24,r.y1+17)
    w=min(page.rect.width,max(233,expanded.width,expanded.height*block.width/block.height))
    h=min(page.rect.height,max(61,expanded.height,w*block.height/block.width))
    x=min(max(0,(expanded.x0+expanded.x1-w)*.5),page.rect.width-w)
    y=min(max(0,(expanded.y0+expanded.y1-h)*.5),page.rect.height-h)
    area=fitz.Rect(x,y,x+w,y+h)
    inv=min(block.width/w,block.height/h)
    target=fitz.Rect(block.x0,block.y0,block.x0+w*inv,block.y0+h*inv)
    img=page.get_pixmap(clip=area,matrix=fitz.Matrix(2.35*inv,2.35*inv),annots=False)
    out.insert_image(target,stream=img.tobytes('png'),keep_proportion=False)
    for rect in ranges:
        out.draw_rect(rect*area.torect(target),color=None,fill=(1,.70,.04),fill_opacity=.34,overlay=True)
def stage():
    assert sha(base/'combined.json')=='1ed6cd3e2c163daefdbf15f232cf7ec642a30d85b5b87359238c613afdc80539'
    plan=pin(root/'protocol.json',dict(script=sha(Path(__file__)),policy=sha(here/'blind-proceedings.md'),reference=sha(base/'combined.json')))
    allrows={};table=read(base/'combined.json')['books'];marks=[]
    for key,book in table.items():
        proof=root/'internal'/(key+'.json')
        output=root/'parts'/(key+'.pdf')
        folder=base/'pairs'/key
        assert sha(folder/'truth.json')==book['truth']
        truth=read(folder/'truth.json')
        a=folder/'old.pdf';b=folder/'new.pdf';assert [sha(a),sha(b)]==book['input']
        if not proof.exists():
            subprocess.run([sys.executable,here/'ramcheck.py','3300','22750'],check=True,stdout=subprocess.DEVNULL)
            part={}
            with fitz.open()as booklet,fitz.open(a)as ed1,fitz.open(b)as ed2:
                old=BoundaryIndex(ed1);new=BoundaryIndex(ed2)
                for label,v in sorted(truth.items()):
                    if v['kind']=='printed':continue
                    record=key+'/'+label
                    if v['kind']=='unknown':hit,result=assign(old,new,v)
                    else:hit,result=dict(page=v['page'],after=v['after']),v['kind']
                    row=part[record]=dict(kind=v['kind'],arm=v['stratum'],result=result)
                    if not hit:continue
                    j=hit.pop('page');after=hit.pop('after')
                    i=v['source'];before=v['before']
                    row.update(target=fingerprint(j,after),changed=int(i!=j),**hit)
                    L=boxes(old.text[i],before);R=boxes(new.text[j],after)
                    if not L or not R:
                        row.update(unseen=True)
                        continue
                    out=booklet.new_page(width=690,height=86)
                    out.insert_text((4,18),key,fontsize=9)
                    out.insert_text((4,30),label[-4:],fontsize=10)
                    out.insert_text((4,44),'%d>%d'%(i+1,j+1),fontsize=8)
                    out.insert_text((4,57),result[:4],fontsize=8)
                    draw(out,ed1,i,L,fitz.Rect(40,3,358,83))
                    draw(out,ed2,j,R,fitz.Rect(368,3,686,83))
                    out.draw_line((0,85),(690,85),color=(.45,.55,.60),width=.45)
                    row.update(im=len(booklet)-1)
                if len(booklet):pin(output,booklet.tobytes(no_new_id=True,garbage=4,deflate=True))
            pin(proof,part)
            del old,new
        part=read(proof)
        allrows.update({k:{t:j for t,j in v.items()if t!='im'} for k,v in part.items()})
        for k,v in part.items():
            if 'im'in v:marks.append((output,v['im'],k))
        print(key,len(part),len(marks),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(87)
    assert len(allrows)==304
    pin(root/'index.json',dict(plan=plan,records=allrows))
    chunk=9
    for start in range(0,len(marks),chunk):
        chosen=marks[start:start+chunk]
        with fitz.open()as target:
            panel=target.new_page(width=690,height=86*len(chosen))
            for n,(path,j,_)in enumerate(chosen):
                with fitz.open(path)as src:panel.show_pdf_page(fitz.Rect(0,86*n,690,86*(n+1)),src,j)
            f=root/('compare-%02d.png'%(start//chunk))
            img=panel.get_pixmap(matrix=fitz.Matrix(1.82,1.82))
            # Reproducibility for source PNGs is not assumed across machines.
            if not f.exists():pin(f,img.tobytes('png'))
        fitz.TOOLS.store_shrink(75)
    pin(root/'order.json',[v for _,_,v in marks])
    print('done',Counter(y['result']for y in allrows.values()),len(marks))
if __name__=='__main__':stage()
