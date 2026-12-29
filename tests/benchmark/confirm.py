"""Confirmation. The old test files stay intact. All selections and
eligibility decisions use the original two constructors and no app."""
from run import *
from fetch import table,order,source,pdfpath
import gold, crosspaper, shutil
cohort=range(36,84)
def freeze():
    spec=['confirmation.md','protocol.md','cross-plan.md','fetch.py','gold.py',
      'crosspaper.py','confirm.py','match.mjs','run.py','grade.py','cross_eval.py',
      'zotero_engine.mjs','zotero_engine.py','proposals.mjs','ledger.py','ideal.py',
      'perfect_parts.js','perfect_parts.mjs','pdfanno_text.py']
    src=Path(__file__).resolve().parent
    seals={k:sha(src/k)for k in spec}
    seals.update({k:sha(DATA/k)for k in ('candidate-test.html','v057.html','baseline/test.html','arXivEdits/data/sentence_alignment/test.json')})
    source_code=Path('tests')
    seals.update({k:sha(source_code/k)for k in ('gamma_review.py','gamma_local.py','shuffle.py')})
    obj=dict(files=seals,indices=list(cohort))
    file=DATA/'confirm-frozen.json'
    if file.exists():assert read(file)==obj
    else:
        assert not any(p.exists() for i in cohort for f in ['ar%02d','seam%02d'] for p in (DATA/'outputs').glob('*/'+f%i+'/run.json'))
        save(file,obj)
    return sha(file)
def intake():
    frozen=freeze()
    a=table();seq=sorted(a,key=order)
    assert len(set(source(a,k)for k in seq))==len(seq)==150
    work=DATA/'confirm-stage'
    gold.pairs=crosspaper.pairs=work
    work.mkdir(exist_ok=True)
    receipt=dict(freeze=frozen,sources={},missing=[],locks={},overlap=[])
    used={h for f in (DATA/'pairs').glob('*/lock.json')for r in [read(f)]if r.get('personal')is False and r['split']not in('confirm','confirmcross')for h in r.get('original',[])if isinstance(h,str)}
    for i in cohort:
        k=seq[i];pdfs=[pdfpath(k,v)for v in ('1','2')]
        num=source(a,k)
        if not all(f.exists()for f in pdfs):
            receipt['missing'].append(i);continue
        hashes=[sha(f)for f in pdfs]
        receipt['sources'][str(i)]=dict(article=num,hashes=hashes)
        if set(hashes)&used:receipt['overlap'].append(i)
        gold.stage(k,i,a[k]);crosspaper.controls(i,k,a[k])
        for label,group in [('ar%02d'%i,'confirm'),('seam%02d'%i,'confirmcross')]:
            src=work/label;dst=DATA/'pairs'/label
            meta=read(src/'lock.json')
            assert meta['original']==hashes and meta['personal']==False
            assert meta['gold']==sha(src/'truth.json')
            meta['split']=group
            if not (dst/'lock.json').is_file():
                dst.mkdir(exist_ok=True)
                for fn in (['truth.json','old.pdf','new.pdf']if meta['n']else['truth.json']):
                    shutil.copyfile(src/fn,dst/fn)
                save(dst/'lock.json',meta)
            else:assert read(dst/'lock.json')==meta
            assert meta['gold']==sha(dst/'truth.json')
            if meta['n']:assert [sha(dst/f)for f in ('old.pdf','new.pdf')]==meta['input_sha256']
            receipt['locks'][label]=sha(dst/'lock.json')
        print(i,'ok',flush=True)
    assert len(receipt['sources'])+len(receipt['missing'])==len(cohort)
    file=DATA/'confirm-lock.json'
    if file.exists():assert read(file)==receipt
    else:save(file,receipt)
    print('sealed',sha(file),len(receipt['sources']),receipt['missing'],receipt['overlap'])
    for g in ('confirm','confirmcross'):
        locks=[read(d/'lock.json')for d,_,_ in available(g)]
        print(g,len(locks),sum(a['n']for a in locks))
if __name__=='__main__':
    if '--freeze'in sys.argv:print('before',freeze())
    else:intake()
