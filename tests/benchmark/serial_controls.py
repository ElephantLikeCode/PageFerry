"""Synthetic running-title controls. These are adversarial checks, not
population estimates. Report exact geometry and review expectations
separately. Use PF_LAB ending in serial-dev for development, then
serial-controls for the untouched seed. No downloads."""
from pathlib import Path
import fitz,sys,os,json,random,hashlib,subprocess,collections,csv,io
import acl_fetch
from acl_fetch import here,pin,sha,read
base=acl_fetch.base=Path(os.environ['PF_LAB']).resolve()
dev=base.name.startswith('serial-dev')
assert base.parent==here and (dev or base.name=='serial-controls')
import run,grade
from gold import lines,boxes,at,rects,points_in
assert base==run.DATA==grade.DATA
classes={
    'pass':['edition','iso','untouched'],
    'ask':['instant','misdate','day','folio','isolated','foreign','fee','distant','attached','white','shape','caption','baseline'],
    'scope':['switch','tag','premise','hidden','reassigned','redraft'],
    'void':['deleted','twins']}
groups={f'bt{i}':v for i,v in enumerate([
    ['edition','iso','untouched','instant','misdate','day'],
    ['folio','isolated','foreign','fee','distant','attached'],
    ['white','shape','caption','baseline','switch','tag'],
    ['premise','hidden','reassigned','redraft','deleted','twins']])}
policy={t:g for g,v in classes.items()for t in v}
assert len(policy)==24 and sorted(policy)==sorted(k for v in groups.values()for k in v)
seed=54011 if dev else 193513
def data(name,p):
    h=int(sha(f'{seed}.{name}.{p}'.encode())[:14],16)
    rng=random.Random(h)
    return [''.join(rng.choices('ABCDEFGHJKMNPQRSTUVWXY',k=6))for _ in range(15)]
def words(name,p,kind,second):
    # A binder contains distinct work orders with some reused phrases.
    codes=data(name,p);owner=codes[0]
    local=kind if second else 'base'
    use='seniors'if local=='premise'else'drivers'
    cost='82'if local=='fee'else'48'
    zone='West'if local=='reassigned'else'East'
    mode='extra'if local=='redraft'else'first'
    if local=='deleted':return ['This entry was withdrawn.'],[]
    return [
       f'Only {use} at the designated installation may rely on the following checklist.',
       f'Depot {owner} logs the order and records the work date for the service crew.',
       f'Enter the dispatch identifier {codes[1]} on the log before moving the container.',
       f'Compare the reference sheet with the original card for the {zone} terminal.',
       f'The storage charge is {cost} credits per delivery at station {codes[2]}.',
       f'For job {owner} a signed release is required before the vehicle leaves.',
       f'Keep a separate copy of receipt {codes[3]} in this folder for the next audit.',
       f'Consult the delivery calendar at booth {codes[4]} when a seal is missing.',
       f'Check the number {codes[5]} against the marked line on the printed docket.',
       f'The {mode} report must include the serial of the retained plug and the badge.',
       f'Ask the reviewer to sign the release for control record {codes[6]}.',
       f'Hold the van until both inspection labels for batch {codes[7]} are available.',
       f'Override key {codes[8]} needs a second signature and a printed tracking ticket.',
       f"Return the {'red' if local=='distant' else 'tan'} register to the operator at {codes[9]} next morning."],[
       f'job {owner} a signed release','the serial of the retained plug']
def draw(doc,k,p,tag,new):
    pg=doc.new_page(width=612,height=792)
    local=tag if new else 'base'
    n=110+p+(50 if local=='folio'else 0)
    section=200+p+(88 if local=='tag'else 0)
    year=2024 if not new or tag=='untouched'else 2025
    if local=='instant':year+=1
    if local=='isolated':year=2025+p%8
    day=3 if local=='day'else 31 if local=='misdate'else 1
    month=2 if tag=='misdate'else 7
    title='Terminal'if local=='switch'else'District'
    start='Eastern'if local=='foreign'else'Western'
    mast=f'{start} {title} {p//8+1} ({month}-{day}-{year%100} Edition)'
    if tag=='iso':mast=f'Warehouse Dispatch {p//8+1} (Edition {year}-07-01)'
    if local!='folio'or p%2==1:pg.insert_text((298,725),str(n),fontsize=10)
    pg.insert_text((308,122),mast,fontsize=9)
    pg.insert_text((96,122),f'§ {section}.42',fontsize=9)
    body,phrase=words(k,p,tag,new)
    for i,line in enumerate(body):
        x=96+(5 if local=='baseline'and i==11 else 0)
        color=(1,1,1)if local=='white'and i==3 else(0,0,0)
        pg.insert_text((x,170+37*i),line,fontsize=10,color=color)
    if local=='shape':pg.draw_rect(fitz.Rect(88,247,113,258),fill=(.1,.2,.4))
    if local=='hidden':
        # An overpaint is not a redaction and never used for private data.
        pg.draw_rect(fitz.Rect(92,337,511,360),fill=(0,0,0))
    if local=='attached':pg.insert_text((128,756),'Extension suspended for the whole quarter.',fontsize=8)
    if local=='caption':pg.insert_text((110,690),'VerDate 12 August: order superseded.',fontsize=8)
    return phrase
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
    assert len(items)==96
    gold=pin(root/'truth.json',items)
    return pin(root/'lock.json',dict(input_sha256=inputs,personal=False,split='hold',n=96,gold=gold,group='controls'))
def study():
    images={'pfproof':Path('qa/PageFerry-Proof.html'),'pfseries':(here/'Series-qa.html'if dev else Path('qa/PageFerry-Series.html'))}
    methods=['pfproof','pfseries']+([]if dev else['gamma'])
    labs={n:generate(n,items)for n,items in groups.items()}
    return images,pin(base/'before.json',dict(versions={k:sha(f)for k,f in images.items()},methods=methods,cases=groups,types=classes,
                   seed=seed,locks=labs,code={k:sha(here/k)for k in ('serial_controls.py','grade.py','run.py','match.mjs')}))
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
