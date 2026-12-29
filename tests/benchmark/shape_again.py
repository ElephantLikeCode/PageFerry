"""One independent restart of every unsuccessful session, with the same
inputs and the exact registered tool. Never replace first-pass records.
Do not retry empty results, mismatches, low scores or rate limits.
"""
import shape_runner as shape
import second_runner as worker,second_grade as grader
from second_stage import *
from collections import defaultdict
assert lib==shape.root
parent=lib
root=parent/'retry'
def rules():
    declaration=dict(script=signature(here/'shape_again.py'),registration=signature(parent/'register.json'),
      outcomes=['failed','partial'],strategy='one separate session after all runs, no substitution in original results')
    pin(root/'rules.json',declaration)
def lock():
    rules()
    plan=worker.freeze()
    picked={}
    for key,inputs in sorted(plan['tasks'].items()):
        for who in plan['methods']:
            file=parent/'out'/who/key/'run.json'
            rec=read(file)
            assert rec['key']==key and rec['inputs']==inputs and rec['method']==who
            failed=not rec['ok'] or any(x.get('error')for x in rec.get('cases',{}).values())
            if not failed:continue
            assert not rec.get('pause') and rec.get('error')not in ('http429','http403')
            picked[key+'/'+who]=dict(first=signature(file),inputs=inputs,condition=rec.get('error',rec.get('later','partial')))
    pin(root/'plan.json',dict(rules=signature(root/'rules.json'),items=picked))
    print('supplement',len(picked),signature(root/'plan.json'),flush=True)
    return plan,picked
def again(guests=0):
    plan,picked=lock()
    assert 0<=guests<=10
    required=sum(item.endswith('/gamma')and not(root/'out/gamma'/item.split('/')[0]/'run.json').exists()for item in picked)
    if required>guests:raise RuntimeError('needs %d independent sessions'%required)
    table=grader.targets()
    summary={}
    for tag in plan['apps']:
        key=tag+'.html'
        pin(root/key,(parent/key).read_bytes())
    for item,record in picked.items():
        key,who=item.split('/')
        k,phase=key.split('-')
        for f in worker.path(k,phase):pin(root/f.relative_to(parent),f.read_bytes())
        worker.lib=grader.lib=root
        try:
            # No sharing of sessions or results across restarts.
            files=worker.path(k,phase)
            assert [signature(f)for f in files]==record['inputs']
            if who=='gamma' and not(root/'out/gamma'/key/'run.json').exists():
                import time
                print('requested',key,int(time.time()),flush=True)
            worker.execute(key,who,record['inputs'],plan['apps'],None)
            stamp=read(root/'out'/who/key/'run.json')
            assert not stamp.get('pause')
            b=table[k][phase]
            with fitz.open(files[0])as a,fitz.open(files[1])as c:
                ref=grader.prepare(a,c,b,phase)
                results=grader.score_pair(ref,key,b,phase,who)
            summary[item]=dict(first=record['first'],second=signature(root/'out'/who/key/'run.json'),
              inputs=record['inputs'],results=results,error=stamp.get('error',stamp.get('later')))
        finally:
            worker.lib=grader.lib=parent
        gc.collect();fitz.TOOLS.store_shrink(85)
    pin(root/'results.json',dict(plan=signature(root/'plan.json'),trials=summary))
    print('follow-up',len(summary),signature(root/'results.json'))
if __name__=='__main__':
    import sys,gc
    if sys.argv[1]=='reserve':rules();print('reserved',signature(root/'rules.json'))
    elif sys.argv[1]=='register':lock()
    elif sys.argv[1]=='rerun':again(int(sys.argv[2]))
    else:raise ValueError('mode')
