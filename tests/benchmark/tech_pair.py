"""Independent public reproduction in PDFCraft issue 1599.
Only the two unmodified PDF payloads may enter the run. No serial tags
or artificial annotations are added. Reference page numbers come from
the author's edit description, not the contents of the highlight notes.
"""
from run import *
from gold import points_in,lines,at,rects
from pathlib import Path
import zipfile
assert DATA.name=='technical'
names=['Rev24-With-5-Highlights.pdf','Rev25-Clean-12pp.pdf']
inputs=['cd8f11cab3886755d2c71134b161b0a1a4fa7800ef20720dce3e68937ecd7651','2f151ec389c69e78c3c452947bb6649a0fb773407e33f6124a3e4fb84e52a7fe']
archive='3035be9370aaf6ea2d1599a0d5304162986deca0b5d5b3ac0a4cb5b3848f293a'
qa=dict(pf073=['test73.html','5c4c1a0b3305a9b0928bcc94344b20867f6f5370f1c2818184c8fe945c05e23c'],pf058=['release-test.html','54baa697eb66eaa38f55753e476dd8a9da1878c77888b65044b2a9dc4624a6e2'])
tools=list(qa)+['fixed','align','exactmap','cloner','maforn','zotero','margin11','margin','pdfanno','gamma']
name='publication'
folder=DATA/'pairs'/name
def put(path,obj):
    if path.exists():assert read(path)==obj
    else:save(path,obj)
def get_reference():
    records=[]
    for file,expected in zip(['old.pdf','new.pdf'],inputs):assert sha(folder/file)==expected
    with fitz.open(folder/'old.pdf')as a,fitz.open(folder/'new.pdf')as b:
        assert len(a)==10 and len(b)==12 and not any(list(p.annots())for p in b)
        pages=[lines(p)for p in b]
        for p in a:
            target=p.number+2*int(p.number>=2)
            assert p.rect==b[target].rect
            for j,x in enumerate(p.annots()):
                assert x.type[1]=='Highlight'and x.info['id']and x.info['content']
                src=lines(p);bounds=rects(x)
                old=points_in(src,bounds)
                dst=points_in(pages[target],bounds)
                assert len(old)>0 and old==dst and at(src,old)==at(pages[target],dst)
                total=sum(1 for z in pages if points_in(z,bounds)==dst and at(z,dst)==at(src,old))
                records.append(dict(source=p.number,page=target,after=old,vertices=x.vertices,body=x.info['content'],
                    tag=x.info['id'],type=x.type[1],matches=total,key='item-%03d-%03d'%(p.number,j)))
    assert len(records)==len(set(x['body']for x in records))==len(set(x['tag']for x in records))==5
    assert [x['page']+1 for x in records]==[1,5,7,9,11]
    return records
def stage():
    original=DATA/'test.zip'
    assert sha(original)==archive
    folder.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(original)as z:
        assert set(z.namelist())==set(names)
        for i,dest in enumerate(['old.pdf','new.pdf']):
            data=z.read(names[i]);assert digest(data)==inputs[i]
            p=folder/dest
            if not p.exists():p.write_bytes(data)
            assert sha(p)==inputs[i]and not p.is_symlink()
    ref=get_reference()
    marks=[dict(index=i+1,source=x['source']+1,page=x['page']+1,glyphs=len(x['after']),sameSpot=x['matches'])for i,x in enumerate(ref)]
    put(folder/'lock.json',dict(split='technical',input_sha256=inputs,n=5,personal=False,group='controls'))
    for test,h in qa.values():assert sha(DATA.parent/test)==h
    plan=dict(issue=1599,source=archive,inputs=inputs,rule='insert two pages after page 2',marks=marks,tools=tools,qa=qa,lock=sha(folder/'lock.json'),
        code={k:sha(HERE/k)for k in ['tech_pair.py','tech_input.py','run.py','grade.py','match.mjs','cloner_modes.py','zotero_engine.py','zotero_engine.mjs']})
    put(DATA/'before.json',plan)
    assert len(list(available('technical')))==1
    return plan
def compare(tag):
    if tag=='prepare':return
    if tag=='positions':
        import zotero_engine
        zotero_engine.run_group('technical');return
    if tag=='other':
        import cloner_modes
        cloner_modes.normalized('technical');return
    assert tag in tools and tag not in ['align','exactmap','zotero','margin11']
    if tag in qa:os.environ['PF_TEST']=str(DATA.parent/qa[tag][0])
    if tag=='gamma':
        import gamma_local
        assert gamma_local.SERVER=='http://127.0.0.1:19041'
    run([tag],'technical')
    rec=read(DATA/'outputs'/tag/name/'run.json')
    if rec.get('pause'):sys.exit(4)
if __name__=='__main__':
    print('sample',stage()['marks'],flush=True)
    for tag in sys.argv[1:]:
        if tag=='score':
            import tech_score
            tech_score.measure(False);continue
        if tag=='partial':
            import tech_score
            tech_score.measure(True);continue
        if tag in ('pf073','pf058','positions','pdfanno','other'):
            subprocess.run([sys.executable,HERE/'ramcheck.py','3550','8800'],check=True,stdout=subprocess.DEVNULL)
        compare(tag)
