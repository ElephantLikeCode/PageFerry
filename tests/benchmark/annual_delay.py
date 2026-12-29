"""Separate wall-clock check for pdfanno. Never update the first records.
Take the lexicographically first 360-second timeout in the first eight
pairs of EACH annual block that ran pdfanno. These pairs must have
finished their first attempt. Do not infer scores for any other pairs.
Only public inputs. No Cloner adapter runs in this supplement.
"""
from pathlib import Path
from collections import Counter
import os,sys,fitz,json,gc
import acl_fetch
from acl_fetch import pin,sha,read,here
lab=acl_fetch.base=here/'annual-delay'
assert Path(os.environ['PF_LAB']).resolve()==lab
import run,grade,long
assert lab==run.DATA==grade.DATA==long.DATA
def choose():
    attempts={};early={}
    for source in ['annual','checked']:
        b=here/source
        plan=read(b/'registration.json')
        prior={}
        for k,h in sorted(plan['books'].items())[:8]:
            d=b/'pairs'/k
            assert sha(d/'lock.json')==h
            lock=read(d/'lock.json')
            assert lock['personal']is False and lock['group']=='edition'
            path=b/'outputs/pdfanno'/k/'run.json'
            log=read(path)
            assert log['input_sha256']==lock['input_sha256']
            prior[k]=[sha(path),log['ok'],log.get('error','')]
        which=next(k for k,t in prior.items()if not t[1] and t[2]=='TimeoutExpired')
        early[source]=prior
        attempts[which]=[source,sha(b/'registration.json'),plan['books'][which],prior[which][0]]
    return attempts,early
def main():
    trials,early=choose()
    study=pin(lab/'before.json',dict(attempts=trials,candidates=early,initial=360,retry=1500,
         code={f:sha(here/f)for f in ['grade.py','long.py','run.py',Path(__file__).name]}))
    print('longer time',list(trials),study,flush=True)
    for k,(source,reg,lock,start)in trials.items():
        b=here/source;d=b/'pairs'/k
        long.extend(d)
        assert start==sha(b/'outputs/pdfanno'/k/'run.json')and lock==sha(d/'lock.json')
        details=read(d/'lock.json')
        assert details['input_sha256']==[sha(d/f)for f in ['old.pdf','new.pdf']]
        path=lab/'outputs/pdfanno-long'/k/'run.json'
        log=read(path)
        assert log['input_sha256']==details['input_sha256']
        with fitz.open(d/'new.pdf')as doc:
            result=grade.grade_one(d,'pdfanno-long',doc,{})
        assert log['ok']==(result['state']=='ok')
        replies=[];count=Counter()
        for row in result['rows']:
            name,idx=row['id'].split('/')
            assert k==name
            mode=row['method']
            replies.append([row['id'],mode,row['truth'],row['pred'],row['result'],int(row['near'])])
            if mode=='pdfanno':count[row['result']]+=1
        assert len(replies)==details['n']*2
        pin(lab/(k+'.json'),dict(script=study,pair=k,retry=sha(path),success=log['ok'],elapsed=log['sec'],outcome=log.get('error',''),issues=result['issues'],rows=replies))
        print(k,log['ok'],log['sec'],log.get('error',''),count,flush=True)
        gc.collect()
if __name__=='__main__':main()
