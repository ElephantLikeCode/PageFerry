"""Exploratory read-only assist for visually checking publisher pages."""
from guide_cn_fetch import *
from acl_blind import assign,fingerprint,draw,boxes,fitz,BoundaryIndex
from collections import defaultdict,Counter
from acl_stage import key,flat_at,visible
import gc
root=base/'comparison'
def lock():
    cfg={'scripts':{k:sha(here/k)for k in ('guide_cn_audit.py','guide_cn_audit.md','guide_cn_fetch.py','acl_stage.py','acl_blind.py','acl_boundary.py')},
        'inputs':sha(base/'combined.json'),'roster':sha(base/'registration.json')}
    assert cfg['inputs']=='dec377c77902d6bf58fa98e00b468f58f12bdd7c1cddec12d5d6d54120c269d0'
    assert cfg['roster']=='e6d509dbabffdeeb3bf8ff87b87dcf63897fc3b77e905167b463e7478d27ab35'
    return pin(root/'design.json',cfg)
def pageLinks(a,b):
    def sets(q):return [{s[j:j+6]for j in range(len(s)-5)}for s in q.pages[0]]
    x,y=sets(a),sets(b)
    def assoc(a,b):
        res={}
        for i,u in enumerate(a):
            z=sorted(((len(u&v)/max(len(u|v),1),j)for j,v in enumerate(b)),reverse=True)
            if z and z[0][0]>=.45 and (len(z)<2 or z[0][0]-z[1][0]>=.15):
                res[i]=(z[0][1],round(z[0][0],8))
        return res
    left=assoc(x,y);right=assoc(y,x)
    return {i:z for i,z in left.items()if right.get(z[0],(-1,))[0]==i}
def nearest(a,i,pts,b,j):
    codes={y for y,x in pts}
    if len(codes)!=1:return
    l=pts[0][0];line=a.text[i][l][1]
    def exact(line):return ''.join(c for c,_ in line)
    def middle(data):
        L=min(p[0]for _,p in data);R=max(p[2]for _,p in data)
        T=min(p[1]for _,p in data);B=max(p[3]for _,p in data)
        return ((L+R)/2,(T+B)/2)
    s=exact(line)
    if not s.strip()or '\0'in s or '\ufffd'in s or not any(c.isalnum()for c in s):return
    lhs=tuple(v/n for v,n in zip(middle(line),a.size[i]))
    ans=[]
    for m,(_,r)in enumerate(b.text[j]):
        if exact(r)!=s or len(r)!=len(line):continue
        rhs=tuple(v/n for v,n in zip(middle(r),b.size[j]))
        v=max(abs(u-w)for u,w in zip(lhs,rhs))
        if v>.025:continue
        dst=[[m,n]for _,n in pts]
        if visible(b.text[j],dst)and flat_at(a.text[i],pts,0)==flat_at(b.text[j],dst,0):ans.append((dst,v))
    if len(ans)==1:return ans[0]
def inspect():
    reg=lock()
    assert not (base/'outputs').exists()and not list((base/'selector').glob('zh*.json'))
    test={};images={}
    for tag,entry in read(base/'combined.json')['books'].items():
        if entry['status']!='ok':continue
        folder=base/'pairs'/tag
        assert entry['truth']==sha(folder/'truth.json')
        assert entry['input']==[sha(folder/f)for f in ('old.pdf','new.pdf')]
        marks=read(folder/'truth.json')
        subset=set()
        for name in ('printed','shorter','editorial'):
            ctrl=[k for k,z in marks.items()if z['kind']==name]
            subset.update(sorted(ctrl,key=lambda k:key(tag,k,'quality'))[:2])
        with fitz.open(folder/'old.pdf')as old,fitz.open(folder/'new.pdf')as new:
            a=BoundaryIndex(old);b=BoundaryIndex(new)
            a.size=[(p.rect.width,p.rect.height)for p in old]
            b.size=[(p.rect.width,p.rect.height)for p in new]
            links=pageLinks(a,b)
            tally=Counter()
            for name,v in sorted(marks.items(),key=lambda kv:key(tag,kv[0],'supplement')):
                idx=tag+'/'+name
                i=v['source'];pts=v['before']
                kind=v['kind']
                if kind!='unknown'and name not in subset:continue
                check=dict(arm=v['stratum'],first=kind,basis=kind)
                test[idx]=check
                if kind=='unknown':
                    info,code=assign(a,b,v)
                    check['result']=code
                    if info:
                        j=info['page'];dst=info['after']
                        check.update(basis='context',length=info['length'],lead=info['lead'])
                    elif i in links:
                        j,sim=links[i]
                        z=nearest(a,i,pts,b,j)
                        if not z:continue
                        dst,gap=z
                        back=nearest(b,j,dst,a,i)
                        if not back or back[0]!=pts:continue
                        check.update(basis='layout',similarity=sim,gap=round(gap,8))
                    else:continue
                else:j=v['page'];dst=v['after']
                assert dst
                check.update(target=fingerprint(j,dst),moved=i!=j)
                val=check['basis']
                tally[val]+=1
                if tally[val]>(4 if val=='context'else 2):continue
                with fitz.open()as viewer:
                    frame=viewer.new_page(width=660,height=87)
                    for q,doc,jj,fields,x in [(a,old,i,pts,1),(b,new,j,dst,333)]:
                        rects=boxes(q.text[jj],fields)
                        draw(frame,doc,jj,rects,fitz.Rect(x,1,x+326,86))
                    images[idx]=viewer.tobytes(garbage=3,deflate=True,no_new_id=True)
        gc.collect();fitz.TOOLS.store_shrink(92)
        print(tag,len(test),len(images),flush=True)
    ids=sorted(images,key=lambda t:key('study-zh-5',t))
    for k in range(0,len(ids),7):
        with fitz.open()as view:
            p=view.new_page(width=692,height=min(7,len(ids)-k)*89)
            for j,code in enumerate(ids[k:k+7]):
                p.insert_text((2,89*j+15),str(k+j+1),fontsize=10)
                with fitz.open(stream=images[code],filetype='pdf')as block:
                    p.show_pdf_page(fitz.Rect(28,j*89,688,j*89+87),block,0)
                p.draw_line((1,j*89+88),(691,j*89+88),color=(.74,.74,.74))
            pin(root/('frames/view-%02d.png'%(k//7)),p.get_pixmap(matrix=fitz.Matrix(1.65,1.65)).tobytes('png'))
    print('panels',len(ids),Counter(r['basis'] for r in test.values()),pin(root/'screen.json',dict(rules=reg,order=ids,labels=test)))
def close(flags):
    assert not (base/'outputs').exists()and not list((base/'selector').glob('zh*.json'))
    rec=read(root/'screen.json')
    assert rec['rules']==lock()and len(rec['order'])==len(flags)
    scores=dict(zip(rec['order'],[{'s':'same','c':'changed','d':'different','?':'unclear'}[v]for v in flags]))
    print(Counter(scores.values()),pin(root/'checked.json',dict(inputs=sha(root/'screen.json'),judgments=scores)))
if __name__=='__main__':
    if sys.argv[1]=='show':inspect()
    elif sys.argv[1]=='seal':close(''.join(sys.argv[2:]))
