"""Fresh two-column controls for a running title about a later section.
Only the clearly continued section (pass) should recover. Review of every
other group is conservative, even if the glyphs are on the right page.
Never distribute private examples or adapt the registered controls.
"""
from pathlib import Path
import fitz,sys,os,json,random,hashlib,subprocess,collections,csv,io
import acl_fetch
from acl_fetch import here,pin,sha,read
base=acl_fetch.base=Path(os.environ['PF_LAB']).resolve()
dev=base.name.startswith('span-dev')
assert base.parent==here and (dev or base.name=='span-controls')
import run,grade
from gold import lines,boxes,at,rects,points_in
assert base==run.DATA==grade.DATA
groups={
 'ct0':['pass','number','body','premise','moved','mark'],
 'ct1':['mismatch','notitle','indirect','previous','literal','extra'],
 'ct2':['tail','late','ambiguous','wrong','nearby','ink']}
policy={k:'pass'if k=='pass'else'review'for v in groups.values()for k in v}
classes={'pass':['pass'],'review':[k for k in policy if k!='pass']}
seed=32808 if dev else 879213
def data(tag,page):
    code=int(sha(f'{seed}.{tag}.{page}'.encode())[:12],16)
    g=random.Random(code)
    return [''.join(g.choices('ABCDEFGHKLMNPQRSTUVWXZ',k=5))for _ in range(32)]
def draw(doc,tag,page,arm,new):
    code=data(tag,page)
    n=1+page//2
    def make(s,p):
        obj=doc.new_page(width=612,height=792)
        obj.insert_text((298,723),str(p),fontsize=10)
        return obj
    def line(p,x,y,s,bold=False,color=(0,0,0)):
        font='tibo' if bold else 'tiro'
        assert fitz.get_text_length(s,fontname=font,fontsize=8)<173,(s,fitz.get_text_length(s,fontname=font,fontsize=8))
        p.insert_text((x,y),s,fontname=font,fontsize=8,color=color)
    first=(page%2==0)
    index=f'§ {301+n}.120'
    before=f'§ {301+n}.121'if new and arm=='number' else index
    nextID=f'§ {301+n}.150'if new else f'§ {301+n}.170'
    following=f'§ {301+n}.155'if new and arm=='mismatch'else nextID
    manual=f'Municipal Depot Manual (1-1-{25 if new else 24} Edition)'
    leaf=make(arm,524+page)
    kind=arm if new else'base'
    if first:
        line(leaf,111,137,'City Dispatch Authority',True)
        line(leaf,431,137,before,True)
    else:
        line(leaf,358,137,manual,True)
        line(leaf,111,137,nextID,True)
    vs=[]
    for k in range(64):
        x=111 if k<32 else 302
        y=163+k%32*15
        t=f'Entry {k}, permit {code[k%24]}, zone {code[(k+2)%24]}.'
        bold=False
        color=(0,0,0)
        if first:
            if k==51:
                if arm=='notitle':t='Permit records for the current station.'
                elif arm=='indirect':t=f'{before} of the latest checklist.'
                else:t=f'{before} '+('Shelter districts.'if kind=='previous'else'Shipping districts.')
                bold=True
            if k==53:t='Keep to the limits printed below.'
            if k==54:t=f'This applies only to '+('adults'if kind=='premise'else'guests')+f' at {code[7]}.'
            if k==55:t='Use the original receipt with its number.'
            if k==57 and kind=='literal':t=f'Entry {k},permit {code[k%24]}, zone {code[(k+2)%24]}.'
            if k==60 and kind=='ink':color=(1,1,1)
            if k==61 and kind=='extra':t=f'§ {300+n}.10 Service desk.'
        else:
            if k==0:t=f'Carry one card to station {code[10]} each time'
            if k==1:t='a replacement copy of the pass is requested.'
            if k==4 and kind=='body':t='Only a resident of the main campus may apply.'
            if k in [15,25]:
                term=f'job {code[k-1]} signed by {code[k]}'
                t=f'Retain {term} today.'
                vs.append(term)
            if k==10 and kind=='nearby':t=f'§ {310+n}.82 Special cases.'
            if k==19 and kind=='moved':x+=6
            if k==38 and kind=='late':t='Do not accept any original without a stamp.'
            if k==40 and arm=='ambiguous':t=f'§ {400+n}.80 More requirements.'
            if k==44:
                t=following+' Circulation policy.'
                if arm=='wrong':t=following+' of an earlier report.'
                bold=True
            if k==59 and kind=='tail':x=111
        line(leaf,x,y,t,bold,color)
    if not first and kind=='mark':
        leaf.draw_rect(fitz.Rect(120,183,153,201),fill=(.7,.2,.3))
    return vs
def locate(pg,term):
    ls=lines(pg)
    pos=[]
    for i,(_,g)in enumerate(ls):
        text=''.join(c for c,_ in g)
        hit=''.join(term.split());j=text.find(hit)
        if j<0:continue
        assert text.count(hit)==1
        pos=[[i,u]for u in range(j,j+len(hit))]
        break
    assert pos and at(ls,pos)==hit
    b=boxes(ls,pos)
    assert points_in(ls,b)==pos
    return pos,b
def generate(name,modes):
    root=base/'pairs'/name
    old=fitz.open();new=fitz.open();phrases={}
    for j,mode in enumerate(modes):
        for i in range(8):
            p=j*8+i
            phrases[p]=draw(old,name,p,mode,False)
            draw(new,name,p,mode,True)
    if 'twins'in modes:
        for i in range(8):draw(new,name,modes.index('twins')*8+i,'twins',True)
    items={}
    for p,slots in phrases.items():
        m=modes[p//8]
        for term in slots:
            id='case-%04d'%(len(items)+1)
            ref,b=locate(old[p],term)
            dest=None if m=='deleted'else p
            want=locate(new[p],term)[0]if dest is not None else[]
            page=old[p];a=page.add_highlight_annot(b)
            a.set_info(title='Office',content=id)
            old.xref_set_key(a.xref,'NM',fitz.get_pdf_str('test-'+id))
            a.update()
            items[id]=dict(kind=m,policy=policy[m],source=p,before=ref,page=dest,after=want,literal=dest is not None)
    inputs=[]
    for tag,z in [('old',old),('new',new)]:
        raw=z.tobytes(deflate=True,garbage=3,no_new_id=True)
        inputs.append(pin(root/(tag+'.pdf'),raw));z.close()
        if tag=='old':
            with fitz.open(stream=raw,filetype='pdf')as doc:
                seen=set()
                for pg in doc:
                    chars=lines(pg)
                    for a in pg.annots():
                        i=a.info['content'];seen.add(i)
                        assert points_in(chars,rects(a))==items[i]['before']
                assert seen==set(items)
    assert len(items)==48
    gold=pin(root/'truth.json',items)
    return pin(root/'lock.json',dict(input_sha256=inputs,personal=False,split='hold',n=48,gold=gold,group='controls'))
def study():
    images={'pfproof':Path('qa/PageFerry-Proof.html'),'pfseries':Path('qa/PageFerry-Series.html'),
       'pfpages':(here/'Pages-qa.html' if dev else Path('qa/PageFerry-Pages.html'))}
    methods=['pfpages'] if dev else ['pfproof','pfseries','pfpages','gamma']
    labs={n:generate(n,items)for n,items in groups.items()}
    return images,pin(base/'before.json',dict(versions={k:sha(f)for k,f in images.items()},methods=methods,cases=groups,types=classes,
                   seed=seed,locks=labs,code={k:sha(here/k)for k in ('span_controls.py','grade.py','run.py','match.mjs')}))
def main(method):
    images,key=study()
    if method=='prepare':
        print(key,flush=True);return
    v=read(base/'before.json')
    if method in images:os.environ['PF_TEST']=str(images[method].resolve())
    assert method in v['methods']
    data={};scores=collections.defaultdict(collections.Counter)
    for d,files,inputs in run.available('hold'):
        name=d.name;dest=base/'outputs'/method/name/'run.json'
        if not dest.exists():
            subprocess.run([sys.executable,here/'ramcheck.py','4070','4800'],check=True,stdout=subprocess.DEVNULL)
            run.run([method],'hold',name)
        state=read(dest)
        if method in images and state['ok']:assert state['qa']==sha(images[method])
        with fitz.open(files[1])as doc:res=grade.grade_one(d,method,doc,{})
        rows=[]
        for z in res['rows']:
            k=z['id'].split('/')[1];m=z['method']
            item=[k,z['kind'],m,z['truth'],z['pred'],z['result'],int(z['near'])]
            rows.append(item)
            if m==method and z['pred']:scores[z['kind']][z['result']]+=1
        data[name]=dict(rows=rows,state=res['state'],issues=res['issues'],source=sha(dest))
        print(name,method,res['state'],sum(1 for z in rows if z[2]==method and z[4]),flush=True)
    print('controls',pin(base/(method+'.json'),dict(study=key,method=method,groups=data)),dict(scores))
if __name__=='__main__':main(sys.argv[1])
