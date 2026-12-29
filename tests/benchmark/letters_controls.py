"""Wholly synthetic typesetting controls. No reading of any user data.
Locations come from known strings, program order and an independent export
of the annotations. No finding produced by a matcher informs this step."""
import os,sys,io,json,re,math,hashlib
from pathlib import Path
import acl_fetch as r
base=r.base=r.here/'letters-controls'
base.mkdir(exist_ok=True)
from acl_fetch import pin,read,sha,here
assert base==Path(os.environ['PF_LAB']).resolve() and not base.is_symlink()
import acl_stage as st
from acl_stage import fitz,Index,compact,annotate,Counter,defaultdict
import reportlab
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
fontpath=Path(os.environ['PF_PRINT_FONT'])
chars=['ff','fi','fl','ffi','ffl']
words=['coffee','fibre','flow','office','waffle']
assert [compact(chr(0xfb00+i))for i in range(5)]==chars
modes=['literal','title','phrase','both','number','audience','second','unit','caps','negative','removed','twins']
tasks=['fitz_f','fitz_r','reportlab_f','reportlab_r']
split=dict(enumerate(modes))
def convert(s,index,need):
    plain=chars[index];form=chr(0xfb00+index)
    return s.replace(plain,form)if need else s
def sample(task,page,new):
    writer,orientation=task.split('_')
    i,mode=divmod(page,len(modes))
    case=modes[mode]
    k=words[i]
    heading=case in ['title','both','number','audience','second','unit','caps','negative','removed','twins']
    body=case in ['phrase','both','second','unit','caps','negative','removed','twins']
    pack=bool(new)==(orientation=='f')
    word=convert(k,i,heading and pack)
    use=convert(k,i,body and pack)
    who='Adults'if new and case=='audience'else'Children'
    cf='26'if new and case=='number'else'25'
    nxt='winter'if new and case=='second'else'spring'
    # These are fabricated archive labels, not operating or medical advice.
    stamp='Section %03d'% (page+1)
    cap='River'if new and case=='caps'else'river'
    sign='m2'if new and case=='unit'else'm\u00b2'
    no='not maintained'if new and case=='negative'else'maintained'
    selected=f'The {cap} station {no} the {use} display at {page+61} {sign}.'
    rows=[
      f'{stamp}    {who}    Study of the {word} installation, item {cf}',
      f'For distribution in {nxt} during the museum season',
      'Recorded by the conservation team at the municipal visitor centre',
      f'The glass shelving has a neutral grey surround, in room {page+600} by the east stairs.',
      f'Exhibit {page+700} records the following details on the third panel of its wooden frame.',
      selected,
      f'The light of lamp {page+811} falls across the label. An adjoining gallery opens after lunch.',
      'Refer to the photographic catalogue for additional records, supplies and copies.',
      'When the gallery is closed the monthly digest stays on the circulation desk.'
    ]
    return rows,selected
def produce(task,order,new):
    lib=task.split('_')[0]
    if lib=='fitz':
        doc=fitz.open()
    else:
        buf=io.BytesIO()
        ctx=canvas.Canvas(buf,pagesize=(640,770),pageCompression=1,invariant=1)
        ctx.setAuthor('Synthetic test');ctx.setTitle('Local fixture')
    slots=[]
    for idx in order:
        rows,phrase=sample(task,idx,new) if idx>=0 else (['Typesetting examination supplement','Illustrative data invented for a software check.'],None)
        slots.append(phrase)
        if lib=='fitz':
            page=doc.new_page(width=640,height=770)
            page.insert_font(fontname='Lab',fontfile=str(fontpath))
        for count,t in enumerate(rows):
            x=45+int(new)*12
            y=70+int(new)*36+count*31
            sz=13 if count==0 else 10.5
            assert pdfmetrics.stringWidth(t,'Lab',sz)<631-x
            if lib=='fitz':page.insert_text((x,y),t,fontname='Lab',fontsize=sz)
            else:
                ctx.setFont('Lab',sz)
                ctx.drawString(x,770-y,t)
        if lib!='fitz':ctx.showPage()
    if lib=='fitz':
        data=doc.tobytes(garbage=3,deflate=True,no_new_id=True)
        doc.close()
    else:
        ctx.save();data=buf.getvalue()
    return data,slots
def locate(index,p,quote):
    text=index.pages[0][p]
    word=compact(quote)
    assert text.count(word)==1,(p,len(text),len(word))
    offset=text.index(word)
    item=index.point(p,offset,offset+len(word))
    assert item,(p,len(word))
    return item
def stage(key,task):
    oldorder=list(range(len(words)*len(modes)))
    changed=[k for k in oldorder if modes[k%12]!='removed']
    changed+=[k for k in oldorder if modes[k%12]=='twins']
    changed=[-1]+sorted(changed,key=lambda k:sha(('example-889:'+str(k)).encode()))
    # Space duplicate pages well apart.
    for k in set(changed):
        if changed.count(k)==2:
            first=changed.index(k)
            changed.insert(len(changed)if first<30 else 1,changed.pop(first+1))
    old,q=produce(task,oldorder,False)
    new,z=produce(task,changed,True)
    points=[]
    with fitz.open(stream=old,filetype='pdf')as a,fitz.open(stream=new,filetype='pdf')as b:
        A=Index(a);B=Index(b)
        assert len(a)==60 and len(b)==61
        # Require the actual intended Unicode, including ligatures, on both PDFs.
        for view,order,newer in [(A,oldorder,False),(B,changed,True)]:
            for j,p in enumerate(order):
                if p<0:continue
                want,_=sample(task,p,newer)
                content=''.join(c for _,r in view.text[j] for c,_ in r)
                assert ''.join(content.split())==''.join(''.join(want).split()),(key,p,newer)
        for j,name in enumerate(oldorder):
            pts,geom=locate(A,j,q[j])
            places=[u for u,x in enumerate(changed)if x==name]
            mode=name%len(modes)
            assert len(places)==(1 if mode<10 else 0 if mode==10 else 2)
            tag=modes[mode]
            target=places[0]if len(places)==1 else None
            ranges=[locate(B,d,z[d])[0]for d in places]
            if len(ranges)==2:assert ranges[0]==ranges[1]
            entry=dict(page=target,after=ranges[0]if target is not None else [],source=j,before=pts,
                        stratum=tag,kind='printed'if target is not None else 'unknown',literal=mode<4)
            points.append((entry,geom))
        marked=annotate(a,points)
    return freeze_case(key,task,marked,new,points)
def freeze_case(key,task,marked,new,points):
    names={'case-%04d'%i:v for i,(v,g)in enumerate(points,1)}
    root=base/'pairs'/key
    files=[pin(root/'old.pdf',marked),pin(root/'new.pdf',new)]
    kind=dict(Counter(a['kind']for a in names.values()))
    info=dict(n=len(points),input_sha256=files,gold=pin(root/'truth.json',names),personal=False,split='hold',group='check',kind=kind)
    return dict(n=len(points),input=files,truth=info['gold'],lock=pin(root/'lock.json',info),status='ok',kind=kind,task=task)

def prepare():
    assert not(base/'outputs').exists()
    assert len(tasks)==4
    pdfmetrics.registerFont(TTFont('Lab',str(fontpath)))
    z=dict(code=sha(Path(__file__)),spec=sha(here/'letters-controls.md'),font=sha(fontpath),writers=[fitz.VersionBind,reportlab.Version],
        modes=modes,targets=[20,20,20,20,20,20,20,20,20,20,20,20],
        apps={d+'/'+k:sha(Path(d)/('PageFerry-'+k+'.html'))for d in ['qa','dist']for k in ['Guard','Letters']})
    t=pin(base/'reference.json',z)
    cases={}
    for i,k in enumerate(tasks):
        label='tx%02d'%i
        q=cases[label]=stage(label,k)
        print(label,k,q['n'],q['kind'],flush=True)
    print('sealed',pin(base/'combined.json',dict(plan=t,books=cases)))
import acl_trial,acl_measure
from acl_trial import run,hypo_score,regular,grade
import importlib.util
assert base==run.DATA and base==acl_trial.base==acl_measure.base
def available(group,limit=''):
    assert group=='hold'
    info=read(base/'combined.json')
    assert info['plan']==sha(base/'reference.json')
    for label,v in sorted(info['books'].items()):
        if v['status']!='ok'or (limit and not re.fullmatch(limit,label)):continue
        d=base/'pairs'/label
        assert re.fullmatch('tx0[0-3]',label) and d.resolve()==d
        assert v['lock']==sha(d/'lock.json')
        q=read(d/'lock.json')
        assert q['n']==v['n'] and q['n'] and q['kind']==v['kind']
        assert q['split']=='hold'and q['group']=='check'and q['personal']is False
        files=[d/'old.pdf',d/'new.pdf']
        assert all(p.resolve()==p for p in files)
        assert [sha(t)for t in files]==q['input_sha256']==v['input']
        yield d,files,v['input']


def freeze():
    catalog=read(base/'reference.json')
    assert catalog['code']==sha(Path(__file__))and catalog['spec']==sha(here/'letters-controls.md')
    assert all(sha(Path(d)/('PageFerry-'+k+'.html'))==h for name,h in catalog['apps'].items()for d,k in [name.split('/')])
    homes={'pf058':'release-test.html','pf099':'test99.html','pfletters':'letters-controls/letters.html','pfguard':'letters-controls/guard.html'}
    pin(base/'letters.html',Path('qa/PageFerry-Letters.html').read_bytes())
    pin(base/'guard.html',Path('qa/PageFerry-Guard.html').read_bytes())
    methods=regular.copy()+['pfletters','pfguard']
    apps={k:sha(here/f)for k,f in homes.items()}
    assert apps['pfguard']=='5b618b7a44c789b1d8271acffc0abe9d2c8402f24ad797395299c2c92aab7915'
    assert apps['pfletters']=='50b720eb6c3f7aef528d48f7ce8f2168147e91ca7bfc86ff024c9f31b8bf1e5e'
    assert apps['pf099']=='2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc'
    pin(base/'release-test.html',(here/homes['pf058']).read_bytes())
    records={d.name:sha(d/'lock.json')for d,files,inputs in available('hold')}
    assert records
    hypo_score.seal()
    code='letters_controls.py letters-controls.md acl_trial.py acl_measure.py shuffle.py acl_stage.py acl_boundary.py grade.py run.py match.mjs second_runner.py copy_runner.py copy_grade.py gamma_local.py gamma_review.py margin_source.py proposals.mjs zotero_engine.py zotero_engine.mjs hypo_score.py hypo_adapter.js hypo_source.py hypo_trial.mjs ledger_full.py'.split()
    manifest={k:sha(here/k if k not in ('gamma_review.py','gamma_local.py','margin_source.py','shuffle.py')else Path(importlib.util.find_spec(k[:-3]).origin))for k in code}
    record=dict(books=records,scripts=manifest,apps=apps,paths=homes,methods=methods,selectors=['hypothesis','quote'],
        prep=sha(base/'combined.json'),registration=sha(base/'reference.json'),selectorsLock=sha(base/'selector/before.json'),
        cloner='1.26.7',series=4)
    reg=base/'registration.json'
    if not reg.exists():assert not list(base.glob('outputs/*/*/run.json'))
    print('roster',len(records),pin(reg,record),flush=True)
    return record

# Only change the data roster. All methods, timeouts, readback code and
# the two base geometry images are identical to those in the ACL study.
for component in [run,grade,hypo_score,acl_trial,acl_measure]:
    component.available=available
acl_trial.freeze=acl_measure.freeze=freeze
if __name__=='__main__':
    k=sys.argv[1]
    if k=='prepare':prepare()
    elif k=='finish':acl_measure.full()
    elif k.startswith('score-'):acl_measure.assess(k[6:])
    else:acl_trial.trial(k)
