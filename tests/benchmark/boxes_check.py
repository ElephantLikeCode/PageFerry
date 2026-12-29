"""Zotero engine position audits. Use only hash-locked public test files.
Import highlights into Zotero-style positions in memory, since both plugins
normally skip annotations embedded directly inside a PDF.
"""
from run import *
from margin_source import transform,parse_old,stream
from collections import defaultdict
import grade as audit
from ledger_full import metric,dump_details
from pathlib import Path
base=DATA/'boxes'
assert DATA.name=='hanbook'and DATA.parent==Path(os.environ['PF_FIRST']).resolve()
assert audit.DATA==DATA
def plan():
    base.mkdir(exist_ok=True)
    spec=read(DATA/'registration.json')
    assert spec['registered']==sha(DATA/'inputs.json')
    for code in ['zotero_engine.mjs','zotero_engine.py','grade.py']:
        assert spec['code'][code]==sha(HERE/code)
    sources={k:sha(HERE/k)for k in ['boxes_check.py','boxes_check.mjs','ledger_full.py','boxes-note.md','grade.py']}
    info=dict(plan=sha(DATA/'registration.json'),source=sources,prior={})
    for d,p,s in available('reviews'):
        assert sha(d/'lock.json')==spec['books'][d.name]
        info['prior'][d.name]={}
        for k in ('zotero','margin11'):
            f=DATA/'outputs'/k/d.name/'run.json'
            assert read(f)['input_sha256']==s
            info['prior'][d.name][k]=sha(f)
    assert set(info['prior'])==set(spec['books'])and len(spec['books'])==5
    name=base/'before.json'
    if name.exists():assert read(name)==info
    else:
        assert not list((base/'outputs').glob('*/*/run.json'))
        save(name,info)
def position_data(file,sigs,ink=False):
    data={'input_sha256':sigs}
    annotations=[]
    with fitz.open(file)as doc:
        for p in doc:
            if ink:
                label=p.number
                for j,a in enumerate(p.annots()):
                    if a.type[1]!='Ink':continue
                    inv=~p.transformation_matrix
                    paths=[[v for point in stroke for v in fitz.Point(point)*inv]for stroke in a.vertices]
                    annotations.append(dict(key=f'ink-{label}-{j}',type="ink",position=dict(pageIndex=label,paths=paths,width=a.border.get('width',1))))
            else:
                if not list(p.annots()):continue
                annotations.extend(parse_old(p,stream(p)))
    data['annotations']=annotations
    return data
def run_group(split,limit=''):
    for d,files,sigs in available(split,limit):
        ink=split=='geometry'
        agents=['zotero']if ink else ['zotero','margin11']
        targets={}
        for label in agents:
            folder=base/'outputs'/label/d.name
            folder.mkdir(parents=True,exist_ok=True)
            if (folder/'run.json').is_file():
                status=read(folder/'run.json')
                assert status['input_sha256']==sigs
                if status['ok']or '--retry'not in sys.argv:continue
            targets[label]=folder
        if not targets:continue
        subprocess.run([sys.executable,HERE/'ramcheck.py','3700','11000'],check=True,stdout=subprocess.DEVNULL)
        time0=time.monotonic()
        info=position_data(files[0],sigs,ink)
        if not ink:assert len(info['annotations'])==read(d/'lock.json')['n']
        outs=[str(targets[k]/'positions.json')if k in targets else '-'for k in ['zotero','margin11']]
        args=['node','--experimental-strip-types',Path(__file__).with_name("boxes_check.mjs"),LAB/'src',*files,*outs]
        try:
            proc=subprocess.run(args,input=json.dumps(info,ensure_ascii=True,separators=(',',':')).encode(),capture_output=True,timeout=360)
        except subprocess.TimeoutExpired:proc=None
        assert [sha(f)for f in files]==sigs
        for label,folder in targets.items():
            record=dict(key=d.name,input_sha256=sigs,tool=label,sec=round(time.monotonic()-time0,3))
            file=folder/'positions.json'
            log=proc.stdout+b'\n'+proc.stderr if proc else b'timeout'
            (folder/'run.log').write_bytes(log)
            if proc and proc.returncode==0 and file.is_file():
                rows=read(file)
                assert Counter(x['key']for x in info['annotations'])==Counter(x['key']for x in rows)
                record.update(ok=True,out={file.name:sha(file)})
            else:
                record.update(ok=False,out={},error='TimeoutExpired'if proc is None else 'exit '+str(proc.returncode))
            save(folder/'run.json',record)
            print(d.name,label,record['sec'],record['ok'],flush=True)
            if not record['ok']and '--probe'in sys.argv:
                print(log.decode('utf8',errors='replace')[-1150:]);raise SystemExit(1)
def compare():
    batch=defaultdict(list);logs={}
    for d,p,s in available('reviews'):
        mark=read(d/'truth.json')
        for lab in (DATA,base):
            audit.DATA=lab
            for tool in ('zotero','margin11'):
                logs[('orig/'if lab==DATA else 'boxes/')+tool+'/'+d.name]=sha(lab/'outputs'/tool/d.name/'run.json')
                with fitz.open(p[1])as target:
                    found=audit.grade_one(d,tool,target,{})
                assert not any(found['issues'].values())
                for z in found['rows']:
                    tag=z['method']+('_boxes'if lab==base else'')
                    z.update(method=tag,kind2=mark[z['id'].split('/')[1]]['stratum'],evidence='outline')
                    z['exact']=z['result']=='exact'
                    z['placed']=bool(z['pred'])and not z.get('no_geom',False)
                    z['mismatch']=z['positive']and z['placed']and not z['exact']
                    if z['kind']=='unknown':z['truth']='unverified'
                    batch[tag].append(z)
        audit.DATA=DATA
    table={}
    for tag,series in sorted(batch.items()):
        value=metric(series)
        value.update(unknown=value.pop('negative')['unknown'],unverified=value.pop('unsafe').get('unknown',0))
        value['inputKnown']=sum(z.get('recovered',False)and z['positive']for z in series)
        if tag.endswith('_boxes')and 'import'in value:value['import']=value['import'][:1]
        print(tag,'recovered',value['inputKnown'],'exact',value['exact'],'miss',value['miss'],'near',value['near'],'defer',value['defer'],flush=True)
        assert len(series)==1343 and value['n']==1121
        table[tag]=value
    dump_details(base/'results.csv',[('reviews',k,v)for k,v in batch.items()])
    save(base/'tables.json',table)
    save(base/'verified.json',dict(plan=sha(base/'before.json'),tables=sha(base/'tables.json'),rows=sha(base/'results.csv'),logs=logs))
if __name__=='__main__':
    plan()
    run_group('reviews')
    plan()
    compare()
