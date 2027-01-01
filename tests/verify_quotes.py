"""Validate browser downloads with two independent readers using self-authored pairs."""
import hashlib,sys,json,re,collections
from pathlib import Path
from verify_site import mupdf,pdfium,norm
import fitz
def read(p):return json.loads(p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def check(standalone,pairs,test):
    source=read(pairs/'ready.json')
    for variant in ('verbatim','amended'):
        counts=collections.Counter()
        for key,rec in source['records'].items():
            loc=pairs/'pairs'/key
            f=test/variant/key
            checks=read(f/'run.json')
            assert checks['key']==key and checks['stamp']==sha(standalone)
            assert checks['lock']==sha(loc/'lock.json')==rec['lock']
            assert checks['driver']==sha(Path(__file__).with_name('note-review.mjs'))
            assert sha(f/'copy.pdf')==checks['pdf'] and sha(f/'check.txt')==checks['log']
            assert [sha(loc/k)for k in ('old.pdf','new.pdf')]==rec['input']
            truth=read(loc/'truth.json')
            assert sha(loc/'truth.json')==rec['truth'] and len(truth)==24
            before,initial=mupdf((loc/'new.pdf').read_bytes())
            after,found=mupdf((f/'copy.pdf').read_bytes())
            assert before==after and initial==[]
            with fitz.open(loc/'new.pdf')as doc,fitz.open(f/'copy.pdf')as new:
                assert len(doc)==len(new)
                assert all(p.read_contents()==new[p.number].read_contents()for p in doc)
            assert found==pdfium((f/'copy.pdf').read_bytes())
            assert sorted(checks['kept'])==list(range(1,25))
            assert sorted(checks['prompts'])==[i+1 for i,v in enumerate(truth)if v['goal']]
            assert not set(checks['changed'])-set(checks['prompts'])
            log=(f/'check.txt').read_text(encoding='utf-8-sig')
            gold=[]
            for i,v in enumerate(truth,1):
                body=v['note']
                if v['goal']:
                    assert body in log
                if i in checks['changed']:
                    assert variant=='amended'and v['goal']and body.count(v['value'])==1
                    def compact(t):return re.sub(r'\s+','',t)
                    hit=[b for _,_,b,word in found if word==norm(v['quote'])]
                    assert len(hit)==1
                    proposed=body.replace(v['value'],v['revised'])
                    # A physical line wrap can change spacing around a unit.
                    prefix,suffix=body.split(v['value'])
                    assert hit[0].startswith(prefix) and hit[0].endswith(suffix)
                    assert compact(hit[0])==compact(proposed)
                    body=hit[0]
                    assert body in log
                    counts['confirmed_edit']+=1
                else:
                    counts['unchanged']+=1
                gold.append((v['to'][0],'Reader',body,norm(v['quote'])))
            assert sorted(gold)==found,(key,set(gold)^set(found))
            counts['exact']+=len(found)
            counts['preserved_author']+=sum(a=='Reader'for _,a,_,_ in found)
        print(variant,dict(counts))
if __name__=='__main__':
    if not __debug__:raise RuntimeError('Requires Python assertions')
    check(*(Path(name)for name in sys.argv[1:]))
