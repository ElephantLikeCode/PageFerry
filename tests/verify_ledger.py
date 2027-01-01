"""Re-open the actual downloads made by edition-ledger.mjs in two engines."""
from verify_site import mupdf,pdfium,norm
from pathlib import Path
from collections import Counter
import json,sys,hashlib,fitz
EXAMPLES=Path(__file__).resolve().parent.parent/'examples'
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def read_marks(f):
    data=f.read_bytes()
    text,marks=mupdf(data)
    assert marks==pdfium(data),f.name
    return text,marks
def expected(kind,source):
    if kind=='harbour':
        assert len(source)==3
        return {'mixed.pdf':[(p,w,b.replace('18 分钟','12 分钟'),q)for p,w,b,q in source if q in ['问卷回收率','平均候船时间']]}
    assert len(source)==6 and Counter(w for p,w,b,q in source)=={'周苓':2,'徐叶':2,'G. Ong':2}
    return {'quote.pdf':[(2,w,b,q) for p,w,b,q in source if q=='weekdayandweekendservices'],
        'originals.pdf':[a for a in source if a[0]==1],
        'team.pdf':[(p,w,b.replace('18 min','12 min'),q)for p,w,b,q in source]}
def check(book,root):
    assert __debug__
    cases=0
    count=Counter()
    for kind,widths in [('reviewers',[1420,320,375]),('harbour',[1380,390,320])]:
        old,new=[EXAMPLES/(kind+'-'+k+'.pdf')for k in ['old','new']]
        source=read_marks(old)[1]
        target,noted=read_marks(new)
        assert not noted
        gold=expected(kind,source)
        for w in widths:
            sub=root/f'{kind}-{w}'
            details=json.loads((sub/'run.json').read_bytes())
            assert details['stamp']==sha(book)
            assert details['driver']==sha(Path(__file__).with_name('edition-ledger.mjs'))
            assert details['input']==[sha(old),sha(new)]and details['kind']==kind
            for name,s in details['files'].items():
                assert Path(name).name==name and sha(sub/name)==s
            assert {n for n in details['files']if n.endswith('.pdf')}==set(gold)
            for name,rows in gold.items():
                text,data=read_marks(sub/name)
                assert text==target and sorted(rows)==data,(kind,name,data)
                with fitz.open(sub/name)as result,fitz.open(new)as original:
                    assert len(result)==len(original)
                    assert all(p.read_contents()==original[p.number].read_contents()for p in result)
                count['verified_marks']+=len(rows)
                count['actual_copies']+=1
            if kind=='harbour':
                log=(sub/'ledger.txt').read_text(encoding='utf-8-sig')
                assert all(s in log for s in ('林澄','12 分钟','18 分钟','72%','78%','原笔记','编辑后'))
                assert '20 分钟' not in log
            cases+=1
    print('flows',cases,'including repeat layouts',dict(count))
if __name__=='__main__':check(*map(Path,sys.argv[1:]))
