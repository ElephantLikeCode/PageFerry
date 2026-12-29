"""Reopen every export, attribute missing data and keep unknowns separate.
No output of this reader is consumed by a tested engine. No network.
"""
from acl_trial import *
from collections import defaultdict,Counter
import csv,io
def selector_rows(truth,d,files,x):
    path=base/'selector'/(d.name+'.json')
    v=read(path)
    assert v['inputs']==x and v['n']==len(truth)
    assert len(v['items'])==len(truth)*2
    with fitz.open(files[0])as old,fitz.open(files[1])as new:
        seen=set()
        a={};b={}
        for item in v['items']:
            m,k=item['method'],item['id']
            assert m in ('hypothesis','quote')and k in truth and(m,k)not in seen
            seen.add((m,k))
            ref=truth[k]
            source=hypo_score.decode(old,a,item['source'],item['sourceQ'])
            found=item.get('result')
            newpos=hypo_score.decode(new,b,found['index'],item.get('quad'))if found else None
            problem=item['dropped']
            q=grade.evaluate(m,ref,newpos,problem,body=False,failed=problem=='error')
            if found and newpos is None:q['result']='no_geometry'
            yield dict(**q,id=d.name+'/'+k,source=int(source==(ref['source'],ref['before'])))
def compact_row(a,ref):
    kind=ref['kind'];nm=a['method'];pred=a['pred']
    want=a['truth']
    result=a['result']
    if kind=='unknown':
        assert want=='abstain'
        want=''
        if result=='unsafe':result='placed_unknown'
    else:assert want==grade.fp(ref['page'],ref['after'])
    assert result!='unsafe'
    body=''if not a['n']else int(a['body']and a['n']==1)
    src=a.get('source',int(a['recovered'])if 'recovered'in a else '')
    return dict(id=a['id'],method=nm,arm=ref['stratum'],kind=kind,changed_page=''if not want else int(ref['page']!=ref['source']),
       truth=want,prediction=pred,result=result,overlap90=int(a['near'])if want else '',body=body,source=src)
def assess(tag):
    cfg=freeze()
    assert tag in cfg['methods']+['selector']
    out=base/'measure'/tag
    records={}
    for d,files,x in available('hold'):
        lock=read(d/'lock.json')
        assert lock['gold']==sha(d/'truth.json')
        truth=read(d/'truth.json')
        modes=cfg['selectors']if tag=='selector'else grade.outputs(tag)
        dest=out/(d.name+'.json')
        proof=base/'selector'/(d.name+'.json')if tag=='selector'else base/'outputs'/tag/d.name/'run.json'
        if not dest.exists():
            if tag=='selector':
                rows=list(selector_rows(truth,d,files,x));failures={};status=True
            else:
                session=read(proof);assert 'pause'not in session
                if session['ok']:
                    if tag in ['align','cloner']:assert session['child']=='1.26.7'
                    if tag.startswith('pf'):assert session['qa']==cfg['apps'][tag]
                assert all(sha(proof.parent/k)==v for k,v in session['out'].items())
                with fitz.open(files[1])as view:
                    rec=grade.grade_one(d,tag,view,{})
                rows=rec['rows'];failures=rec['issues'];status=session['ok']
            assert {v['method']for v in rows}==set(modes)
            for mode in modes:
                ids=Counter(v['id']for v in rows if v['method']==mode)
                assert len(ids)==len(truth)and all(n==1 for n in ids.values())
            data=[compact_row(z,truth[z['id'].split('/')[1]])for z in rows]
            pin(dest,dict(study=sha(base/'registration.json'),source=sha(proof),ok=status,
                  reader=sha(Path(__file__)),issues=failures,data=data))
        sheet=read(dest)
        assert sheet['study']==sha(base/'registration.json')and sheet['source']==sha(proof)
        assert sheet['reader']==sha(Path(__file__))
        records[d.name]=sheet
        print(d.name,tag,'ok'if sheet['ok']else'failed',sheet['issues'],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(82)
    for m in modes:
        print(m,Counter(r['result']for q in records.values()for r in q['data']if r['method']==m and r['kind']=='printed'))
def full():
    cfg=freeze()
    manifest={};rows=[]
    plan=sha(base/'registration.json')
    for tag in cfg['methods']+['selector']:
        for label in cfg['books']:
            q=base/'measure'/tag/(label+'.json')
            v=read(q);assert v['study']==plan and v['reader']==sha(Path(__file__))
            p=base/'selector'/(label+'.json')if tag=='selector'else base/'outputs'/tag/label/'run.json'
            assert v['source']==sha(p)
            if tag!='selector':
                job=read(p)
                assert job['input_sha256']==read(base/'pairs'/label/'lock.json')['input_sha256']
                assert all(sha(p.parent/f)==h for f,h in job['out'].items())
                assert job['ok']==v['ok']
            manifest[label+'/'+tag]=dict(source=v['source'],score=sha(q),ok=v['ok'],issues=v['issues'])
            rows.extend(v['data'])
    stream=io.StringIO(newline='')
    fields='id method arm kind changed_page truth prediction result overlap90 body source'.split()
    writer=csv.DictWriter(stream,fieldnames=fields,lineterminator='\n');writer.writeheader();writer.writerows(rows)
    code=pin(base/'public/positions.csv',stream.getvalue().encode())
    proof=dict(study=plan,reader=sha(Path(__file__)),data=code,checks=manifest,rows=len(rows))
    print('complete',len(manifest),len(rows),pin(base/'public/ledger.json',proof))
if __name__=='__main__':
    if sys.argv[1]=='finish':full()
    else:assess(sys.argv[1])
