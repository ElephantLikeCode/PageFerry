"""Zotero engine position audits. Use only hash-locked public test files.
Import highlights into Zotero-style positions in memory, since both plugins
normally skip annotations embedded directly inside a PDF.
"""
from run import *
from margin_source import transform,parse_old,stream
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
            folder=DATA/'outputs'/label/d.name
            folder.mkdir(parents=True,exist_ok=True)
            if (folder/'run.json').is_file():
                status=read(folder/'run.json')
                assert status['input_sha256']==sigs
                if status['ok']or '--retry'not in sys.argv:continue
            targets[label]=folder
        if not targets:continue
        time0=time.monotonic()
        info=position_data(files[0],sigs,ink)
        if not ink:assert len(info['annotations'])==read(d/'lock.json')['n']
        outs=[str(targets[k]/'positions.json')if k in targets else '-'for k in ['zotero','margin11']]
        args=['node','--experimental-strip-types',Path(__file__).with_name("zotero_engine.mjs"),LAB/'src',*files,*outs]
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
if __name__=='__main__':
    run_group(sys.argv[1],sys.argv[2]if len(sys.argv)>2 and not sys.argv[2].startswith('--')else '')
