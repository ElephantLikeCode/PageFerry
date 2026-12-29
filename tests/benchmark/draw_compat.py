import re
from drawing_metric import *
def cleaned(key,t):
    files=inputs(key,t)
    data=files[0].read_bytes()
    m=list(re.finditer(rb'/AP[\r\n\t ]+null(?=[\s/>])',data))
    assert len(m)*2==t['n']
    before=data
    data=re.sub(rb'/AP[\r\n\t ]+null(?=[\s/>])',lambda r:b' '*len(r[0]),data)
    assert len(data)==len(before)
    target=stage2/'equivalent'/t['set']/'old.pdf'
    fix(target,data)
    with fitz.open(files[0])as a,fitz.open(target)as b:
        assert a.xref_length()==b.xref_length() and len(a)==len(b)
        n=0
        for i in range(1,a.xref_length()):
            aa,bb=a.xref_object(i),b.xref_object(i)
            if a.xref_is_stream(i):
                assert a.xref_stream_raw(i)==b.xref_stream_raw(i)
            if aa!=bb:
                assert a.xref_get_key(i,'Type')==('name','/Annot') and '/AP null'in aa
                assert aa.replace('  /AP null\n','')==bb
                n+=1
        assert n==len(m)
        for x,y in zip(a,b):
            assert list(x.annot_xrefs())==list(y.annot_xrefs())
            assert x.get_pixmap().digest==y.get_pixmap().digest
            assert x.get_pixmap(annots=False).digest==y.get_pixmap(annots=False).digest
    return target
root=stage2/'equivalent'
def cleanplan():
    spec=registered()
    contract=root/'plan.json'
    results={}
    for key,t in spec['jobs'].items():
        if t['editor']!='conventional':continue
        if t['set']not in results:
            results[t['set']]=sig(cleaned(key,t))
        assert sig(root/t['set']/'old.pdf')==results[t['set']]
    fix(contract,dict(plan=sig(stage2/'manifest.json'),raw=sig(Path(__file__)),files=results,
                      modes=['align','cloner','exactmap','ranges','maforn','pf092']))
    print('registered',sig(contract),len(results))
def recheck(mode,phase):
    spec=registered();contract=root/'plan.json';plan=read(contract)
    assert plan['plan']==sig(stage2/'manifest.json') and sig(Path(__file__))==plan['raw'] and mode in plan['modes']
    jobs={k:j for k,j in spec['jobs'].items()if j['editor']=='conventional'and(phase!='design'or j['inspection'])}
    if phase=='score':
        out={}
        for key,t in jobs.items():
            folder=root/'results'/mode/key
            out[key]=score(key,t,mode,folder)
        fix(root/'scores'/(mode+'.json'),dict(plan=sig(contract),method=mode,cases=out))
        return
    for key,t in jobs.items():
        folder=root/'results'/mode/key
        src=root/t['set']/'old.pdf'
        assert sig(src)==plan['files'][t['set']]
        f=inputs(key,t);f[0]=src
        folder.mkdir(exist_ok=True,parents=True)
        if(folder/'run.json').exists():
            row=read(folder/'run.json')
            assert row['repacked']==sig(src)and row['contract']==sig(contract)and row['inputs']==t['hashes']
            assert row['pdf']=={p.name:sig(p)for p in folder.glob('*.pdf')}
            continue
        assert not list(folder.glob('*.pdf'))
        info={'tools':plan['modes']}
        if mode=='ranges':
            link=goal(t)
            seq=[None]*link['new']
            for i,e in enumerate(link['dest']):
                if e:seq[e[0]]=i
            info['seq']=seq
        if mode=='pf092':
            p=read(here/'build92.json');h=sig(here/'test92.html')
            assert h==p['test']
            fix(root/'pinned.json',dict(plan=sig(contract),script=h))
        subprocess.run([sys.executable,here/'ramcheck.py','3700'if mode=='pf092'else'3180','33000'],check=True,stdout=subprocess.DEVNULL)
        start=time.monotonic();msg='ok'
        try:
            if mode=='pf092':
                os.environ['PF_TEST']=str(here/'test92.html')
                runner.runpf(mode,f,[sig(i)for i in f],folder)
            else:runner.one(mode,f,folder,info,None)
        except Exception as e:
            msg=type(e).__name__; (folder/'trace.log').write_text(str(e)[:600],encoding='utf8')
        row=dict(tool=mode,inputs=t['hashes'],repacked=sig(src),contract=sig(contract),status=msg,elapsed=round((time.monotonic()-start)*1000),
                 pdf={p.name:sig(p)for p in folder.glob('*.pdf')})
        fix(folder/'run.json',row)
        print(key,mode,msg,flush=True)
if __name__=='__main__':
    if sys.argv[1]=='prepare':cleanplan()
    else:recheck(*sys.argv[1:])
