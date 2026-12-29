"""A sensitivity run on the homemade exact-page reference. The sole code
change allows a null annotation array. Keep the original and the first
unmodified restart where available. Run separately from each campaign.
"""
import sys,inspect,gc
from pathlib import Path
import second_runner as worker,second_grade as grader,second_stage as stage
import copy_runner
from copy_runner import concordance,fitz
from pypdf.generic import NullObject
import pypdf
def lift(files,out,seq):
    # Additional simple reference. 'unique' sees no correspondence.
    from pypdf import PdfReader,PdfWriter
    from pypdf.generic import ArrayObject,NameObject
    if seq is None:
        with fitz.open(files[0])as a,fitz.open(files[1])as b:
            loc=concordance(a,b)
    else:loc={p:i for i,p in enumerate(seq)if p!=None and seq.count(p)==1}
    src=PdfReader(files[0]);dest=PdfWriter(clone_from=files[1])
    pos=0
    for n,p in enumerate(src.pages):
        if n not in loc:continue
        q=dest.pages[loc[n]]
        for v in p['/Annots']if '/Annots'in p else[]:
            obj=v.get_object()
            if obj.get('/Subtype')not in ['/Highlight','/Underline','/Squiggly','/StrikeOut','/FreeText','/Square',
                    '/Circle','/Line','/Ink','/Stamp','/Text','/Polygon','/PolyLine']:continue
            item=obj.clone(dest,ignore_fields=['/P','/Popup','/A','/AA','/IRT','/FS','/ExData','/RichMediaContent'])
            item[NameObject('/P')]=q.indirect_reference
            if '/Annots'not in q or isinstance(q['/Annots'],NullObject):q[NameObject('/Annots')]=ArrayObject()
            q['/Annots'].append(getattr(item,'indirect_reference',None)or dest._add_object(item))
            pos+=1
    if pos:
        with (out/'raw.pdf').open('xb')as h:dest.write(h)

def confirm():
    line="if '/Annots'not in q:"
    assert inspect.getsource(copy_runner.lift).strip().count(line)==1
    revised=inspect.getsource(copy_runner.lift).strip().replace(line,"if '/Annots'not in q or isinstance(q['/Annots'],NullObject):")
    assert inspect.getsource(lift).strip()==revised

def main(name):
    confirm()
    assert name in ('library','supplement-sheets')and pypdf.__version__=='6.21.4'
    if name=='supplement-sheets':import shape_runner
    conf=worker.freeze()
    original=worker.lib
    assert original==worker.here/name
    pin,read,signature=worker.pin,worker.read,worker.signature
    root=original/'null-reference'
    table=grader.targets()
    todo={}
    for entry in conf['tasks']:
        folder=original/'out/unique'/entry
        receipt=read(folder/'run.json')
        assert receipt['inputs']==conf['tasks'][entry]
        if not receipt['ok']:
            assert receipt['error']=='AttributeError'
            todo[entry]=dict(source=signature(folder/'run.json'),inputs=receipt['inputs'])
    plan=dict(before=signature(original/'register.json'),items=todo,repair=signature(Path(__file__)),writer=pypdf.__version__,
        prior=signature(Path(copy_runner.__file__)),change='NullObject treated as an absent annotation array')
    header=pin(root/'plan.json',plan)
    paper={}
    for key,value in sorted(todo.items()):
        left,phase=key.split('-')
        for f in worker.path(left,phase):
            pin(root/f.relative_to(original),f.read_bytes())
        worker.lib=grader.lib=root
        try:
            files=worker.path(left,phase)
            worker.lift=lift
            worker.execute(key,'unique',value['inputs'],conf['apps'],None)
            b=table[left][phase]
            assert b['inputs']==value['inputs'] and [signature(f)for f in files]==b['inputs']
            with fitz.open(files[0])as src,fitz.open(files[1])as dst:
                truth=grader.prepare(src,dst,b,phase)
                entry=grader.score_pair(truth,key,b,phase,'unique')['unique']
            paper[key]=entry
            print('unique',key,entry['status'],flush=True)
        finally:
            worker.lib=grader.lib=original
            worker.lift=copy_runner.lift
        gc.collect();fitz.TOOLS.store_shrink(90)
    print('null array sensitivity',len(paper),pin(root/'outcomes.json',dict(plan=header,cases=paper)))
if __name__=='__main__':main(sys.argv[1])
