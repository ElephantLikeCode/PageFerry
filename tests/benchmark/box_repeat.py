"""Private data never enters these comparisons. Only generate new worksheets."""
from box_trial import *
from box_grade import evaluate
import box_trial as base
import run as core
from collections import defaultdict
from contextlib import contextmanager
ORIGIN=DATA
RECHECK=HERE/'recheck85'
TWINS=HERE/'type-twins'
FOREIGN=HERE/'type-study'
NEW='pf085'
MODELS=[NEW,'pf084','photocopy','gamma','cloner','fixed','align','exactmap','maforn','margin11','zotero']
def set_laboratory():
    assert core.DATA==ORIGIN and base.DATA==ORIGIN and ORIGIN==HERE/'stationery'
    core.DATA=base.DATA=FOREIGN
def words(script,s):
    samples={
       'zh':['重复采样','记录水温','有沉淀，换滤纸','补测一次','重新编号','河道未结冰'],
       'ja':['再測定する','水温に注意','ラベルを確認','朝の観測','記入もれ','今日は雨'],
       'ko':['다시 측정','수온 확인','기록 검토','오전 결과','일련 번호','산책로 옆'],
       'other':['Température à vérifier','القياس الثاني','मत बदलें','ผลการทดลอง','Μέτρηση','Повторить замер'],
    }
    return samples[script][s%6]
def drawbook(code,replaced):
    with fitz.open()as d:
        for i in range(8):
            p=d.new_page(width=516,height=708)
            p.insert_text((27,39),'HILL COUNTRY  /  BIOLOGY FIELD RECORD',fontname='cour',fontsize=11)
            p.insert_text((27,82),'Crate %02d  /  %s'%(i+1,['Willows','Shale','Reed bed','Salt Marsh'][i%4]),fontname='tiro',fontsize=20)
            p.insert_text((27,110),'Specimen        Date        Height           Note',fontname='cour',fontsize=11)
            p.draw_line((27,121),(489,121),color=(.11,.28,.18))
            for j in range(12):
                y=123+j*43
                v=i*12+j+1
                p.insert_text((28,y+21),('%03d-%03d   07/%02d      %02d mm'%(720 if replaced else 460,v,1+v%26,11+v%44)),fontsize=11,fontname='cour')
                p.draw_line((27,y+42),(489,y+42),color=(.65,.76,.68),width=.5)
                if not replaced:
                    # Repeat half of the note bodies on purpose.
                    content=words(code,j+i)+('  /  ID %02d'%v if j%2 else '')
                    if j in (4,9):content+='\nCheck tomorrow.'
                    a=p.add_freetext_annot((219,y+2,489,y+40),content,fontsize=10+j%3,fontname=['helv','cour','tiro'][i%3],
                       text_color=[(.2,.40,.70),(.5,.27,.2),(.18,.26,.15)][j%3],align=(i+j)%3)
                    a.set_info(title=['M. Cho','Lin','A. Lee'][j%3],subject='Observation',content=content)
                    a.update()
            p.insert_text((27,686),'Field report %s   |   Batch 12   |   %s'%(code.upper(),i+1),fontsize=10)
        return serialize(d)
def prep():
    assert FOREIGN.is_relative_to(HERE)and not FOREIGN.is_symlink()
    assert not (FOREIGN/'outputs').exists()
    entries={}
    for script in ['zh','ja','ko','other']:
        old=drawbook(script,False)
        with fitz.open(stream=old,filetype='pdf')as u:
            assert sum(len(list(p.annots()))for p in u)==96
            ims=[image(p)for p in u]
            assert len(set(ims))==len(u)==8
            for mode,order in [
                ('still',list(range(8))),('move',[None,3,1,5,6,0,7,4,2]),
                ('twice',[q for q in range(8)for j in range(2)]),
                ('gone',[None]*8)]:
                folder=FOREIGN/'pairs'/(script+'-'+mode)
                source=folder/'old.pdf';dest=folder/'new.pdf'
                write(source,old)
                if mode=='gone':target=drawbook(script,True)
                else:
                    with fitz.open()as dst:
                        for i in order:
                            if i==None:cover(dst,script)
                            else:dst.insert_pdf(u,from_page=i,to_page=i,annots=False,links=False,widgets=False)
                        target=serialize(dst)
                write(dest,target)
                with fitz.open(dest)as v:
                    assert len(v)==len(order)
                    assert not any(list(p.annots())for p in v)
                    for i,j in enumerate(order):
                        if j==None:assert image(v[i])not in ims
                        else:assert image(v[i])==ims[j]
                spec=dict(group='controls',personal=False,split='boxes',n=96,pages=8,
                    input_sha256=[sha(source),sha(dest)],name=script,panel=script,mode=mode,layout=order,changed_background=0)
                record(folder/'lock.json',spec)
                entries[folder.name]=spec
    assert len(entries)==16
    record(FOREIGN/'inputs.json',entries)
    print('generated',len(entries),sha(FOREIGN/'inputs.json'))
def extras():
    assert core.DATA==TWINS and not (TWINS/'outputs').exists()
    entries={}
    subjects=read(ORIGIN/'inputs.json')
    for name,spec in sorted(subjects.items()):
        if spec['mode']!='twice'or spec['panel']!='public':continue
        case=ORIGIN/'pairs'/name
        assert spec==read(case/'lock.json')
        assert [sha(case/f)for f in ['old.pdf','new.pdf']]==spec['input_sha256']
        folder=TWINS/'pairs'/name
        source=folder/'old.pdf';dest=folder/'new.pdf'
        write(source,(case/'old.pdf').read_bytes())
        with fitz.open(case/'new.pdf')as d:
            assert len(d)==3 and d[1].xref==d[2].xref
            views=[image(p)for p in d]
            assert views[1]==views[2]
            d.select([0,1])
            d.fullcopy_page(1)
            write(dest,d.tobytes(deflate=True,garbage=1,no_new_id=True))
        with fitz.open(dest)as v:
            assert len(v)==3 and len({p.xref for p in v})==3 and not any(list(p.annots())for p in v)
            assert views==[image(p)for p in v]
        copy=dict(spec,input_sha256=[sha(source),sha(dest)],parent=sha(case/'lock.json'))
        record(folder/'lock.json',copy)
        entries[name]=copy
    assert len(entries)==5 and sum(i['n']for i in entries.values())==11
    record(TWINS/'inputs.json',entries)
    print('separate page objects',len(entries),sha(TWINS/'inputs.json'))
def verify_inputs():
    original=read(ORIGIN/'prior.json')
    assert sha(ORIGIN/'prior.json')=='3db589b9fc55c945ba9032292996604239aa5ccc349896de7ab1096da78e2ab0'
    assert sha(ORIGIN/'inputs.json')==original['inputs']
    for s,v in original['sources'].items():
        p=HERE/s
        if s in ['gamma_local.py','gamma_review.py']:p=Path(importlib.util.find_spec(s[:-3]).origin)
        assert sha(p)==v,s
    inputs=read(core.DATA/'inputs.json')
    assert len(inputs)==(28 if core.DATA==ORIGIN else (5 if core.DATA==TWINS else 16))
    if core.DATA==FOREIGN:assert sha(FOREIGN/'inputs.json')=='00970faf0a58450c90015944e500c36244d059fc43526d4152008969c664f88f'
    files={d.name:read(d/'lock.json')for d,_,_ in core.available('boxes')}
    assert files==inputs
    for k in ['pf084',NEW]:
        app=HERE/('test'+k[-2:]+'.html')
        base.apps[k]=app
        assert sha(app)==read(HERE/('build'+k[-2:]+'.json'))['test']
    if NEW not in base.tools:base.tools.append(NEW)
    stage=RECHECK if core.DATA==ORIGIN else core.DATA
    keys=[NEW]if core.DATA==ORIGIN else (MODELS+['pf083']if core.DATA==TWINS else MODELS)
    lock=stage/'seal.json'
    if not lock.is_file():assert not any((core.DATA/'outputs'/k).exists()for k in keys)
    record(lock,dict(prior=sha(ORIGIN/'prior.json'),study=sha(core.DATA/'inputs.json'),
        tags=keys,app=sha(base.apps[NEW]),code=sha(Path(__file__)),plan=sha(HERE/'type-study.md'),mu=fitz.VersionBind))
    return stage,keys
def finish(stage,keys):
    rows={};tally=defaultdict(lambda:defaultdict(Counter));missing=[]
    for d,f,sigs in core.available('boxes'):
        meta=read(d/'lock.json');rows[d.name]={}
        for k in keys:
            out=core.DATA/'outputs'/k/d.name
            if not(out/'run.json').is_file():missing.append((k,d.name));continue
            status=read(out/'run.json')
            assert status['input_sha256']==sigs
            assert all(sha(out/w)==v for w,v in status['out'].items())
            variants=['recommend','first']if k in ('margin11','zotero')else(['raw','suggested']if k in [NEW,'pf084','gamma']else ['raw'])
            for variant in variants:
                label=k+('_top'if variant=='first'else'_all'if variant=='suggested'else'')
                score=evaluate(k,d,out,status,variant)
                if k==NEW and variant=='raw'and status['ok']:
                    for r in read(out/'positions.json'):score['st_'+r['reason']]+=r['n']
                rows[d.name][label]=dict(score)
                tally[meta['panel']+'-'+meta['mode']][label].update(score)
            gc.collect();fitz.TOOLS.store_shrink(98)
    print('missing',len(missing),flush=True)
    info=dict(seal=sha(stage/'seal.json'),rows=rows,tally=tally,missing=missing)
    if missing:save(stage/'partial.json',info)
    else:record(stage/'scores.json',info)
    for g,t in sorted(tally.items()):
        print(g,' '.join(k+':'+','.join(str(v[y])for y in ['position','exact','image','writes','failed'])for k,v in t.items()))
if __name__=='__main__':
    assert sys.argv[1]in ('again','next','twins')
    if sys.argv[1]=='next':set_laboratory()
    if sys.argv[1]=='twins':core.DATA=base.DATA=TWINS
    if sys.argv[2]=='twins':
        extras()
    elif sys.argv[2]=='init':
        assert core.DATA==FOREIGN
        prep()
    else:
        stage,keys=verify_inputs()
        for tag in sys.argv[2:]:
            if tag=='lock':print(sha(stage/'seal.json'))
            elif tag=='finish':finish(stage,keys)
            else:
                assert tag in keys
                base.run_trial(tag)
