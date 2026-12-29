"""Offline checks for the reader edition, on generated control documents only.
Use guard_check.py make, guard_check.mjs and guard_check.py score with one fresh directory.
"""
from pathlib import Path
import sys,json,os,hashlib,xml.etree.ElementTree as xml
from collections import Counter
root=Path(__file__).resolve().parents[2]
ref=root/'tests/benchmark'
sys.path.insert(0,str(ref))
from physical_inspect import compare,metadata
from physical_controls import generate,digest,read,put,raw,judge,subjects,fitz
def make(folder):
    folder.mkdir(exist_ok=True,parents=True)
    inputs=folder/'input'
    inputs.mkdir(exist_ok=True)
    pairs={}
    def produce(key,a,b,**attrs):
        hashes=[put(inputs/(key+'-'+s+'.pdf'),data)for s,data in [('before',a),('target',b)]]
        pairs[key]=dict(source=hashes,**attrs)
    for kind,change,g in subjects():
        produce(kind+'-'+change,*generate(kind,change),kind=kind,change=change,group=g)
    for reply in (False,True):
        a,b=generate('highlight','reply'if reply else'cover')
        for idx,n in enumerate([0,4,8,16,28,64,68,128,132,512,516,644,708,1,2,3,6,32,36,256,260,1024,-1,'bad','layer']):
            with fitz.open(stream=a,filetype='pdf')as doc:
                page=doc[0]
                mark=list(page.annots())[int(reply)]
                if n=='bad':doc.xref_set_key(mark.xref,'F','(4)')
                elif n=='layer':doc.xref_set_key(mark.xref,'OC','<< /Type /OCG /Name (visible-in-source) >>')
                else:doc.xref_set_key(mark.xref,'F',str(n))
                data=raw(doc)
            accept=isinstance(n,int)and 0<=n<=1023 and not(n&291)
            ok=accept and not n&(64|128|512)
            produce(('reply'if reply else'mark')+'-%02d'%idx,data,b,kind='highlight',change='properties',
                group='flag',flag=n,reply=reply,expect=accept,xml=ok)
    images={k:digest((root/f'{k}/PageFerry-Guard.html').read_bytes())for k in ['qa','dist']}
    code={k:digest((root/k).read_bytes())for k in ['tests/reader_check.py','tests/reader.mjs','web/reader-policy.js','tools/reader.mjs','tests/benchmark/guard_check.py','tests/benchmark/guard_check.mjs','tools/print.mjs','web/print.js','bridge/plate/plate.mbt','tools/plate.mjs','web/plate.js','web/guard.js','tools/guard.mjs']}
    print(len(pairs),put(folder/'plan.json',dict(pairs=pairs,images=images,code=code)))
def score(folder):
    p=read(folder/'plan.json');w=read(folder/'run.json')
    assert w['plan']==digest((folder/'plan.json').read_bytes()) and w['image']==p['images']['qa']
    assert set(p['pairs'])==set(w['rows'])
    tally={};counts=Counter();fail=Counter()
    for k,y in p['pairs'].items():
        before=folder/'input'/(k+'-before.pdf')
        after=folder/'input'/(k+'-target.pdf')
        assert [digest(g.read_bytes())for g in [before,after]]==y['source']
        h=folder/'out'/(k+'.pdf');z=folder/'out'/(k+'.xfdf')
        q=w['rows'][k];group=y['group'];wrote=bool(q['pdf'])
        assert wrote==h.exists()and bool(q['sidecar'])==z.exists()
        checks={}
        if q['error']:checks['handled']=False
        if group=='regular' or group=='reject':checks['decision']=wrote==(group=='regular')
        if group=='flag':
            checks['decision']=wrote==y['expect']
            checks['xfdf']=bool(q['sidecar'])==y['xml']
            if q.get('edits'):
                checks['tamper']=all(q['edits'].values())
        if wrote:
            assert digest(h.read_bytes())==q['pdf']
            seen=metadata(h);expect={**metadata(before),**metadata(after)}
            checks['fields']=set(seen)==set(expect);checks['flags']=seen==expect
            paint=compare(after,h)
            checks['mu']=not paint['remove'][0];checks['second']=not paint['pdfium'][0]
            if group!='flag':
                ref=judge(before,after,h,y['change'],y['kind'],group)
                checks['existing']=ref['old'];checks['target']=ref['fromPage']
                checks['readable']=not ref['repair']
                if group=='regular':checks['geometry']=ref.get('center',ref.get('delta',1000))<.001
        if z.exists():
            assert digest(z.read_bytes())==q['sidecar']
            annot=list(xml.fromstring(z.read_bytes())[0])
            masks={'print':4,'nozoom':8,'norotate':16}
            actual=[sum(masks[f] for f in x.attrib.get('flags','').split(',')if f)for x in annot]
            with fitz.open(before)as doc:
                expected=[a.flags for page in doc for a in (page.annots()or[])]
            checks['xmlReading']=actual==expected
        tally[k]=checks
        counts[group+('/saved'if wrote else'/held')]+=1
        for key,val in checks.items():
            if not val:
                print('check',k,key,q['bits'][:2])
                fail[key]+=1
    print(dict(counts),dict(fail))
    print(put(folder/'verified.json',dict(run=digest((folder/'run.json').read_bytes()),checks=tally,counts=dict(counts),failed=dict(fail))))
    if fail:raise RuntimeError('See failing cells')
if __name__=='__main__':
    _,op,d=sys.argv
    v=Path(d).resolve()
    assert v.is_relative_to(root) and v!=root
    if op=='make':make(v)
    elif op=='score':score(v)
    else:raise ValueError(op)
