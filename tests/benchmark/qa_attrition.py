from qasper_build import *
from run import available,sha
from collections import Counter
def info():
    results={}
    for group in ('qarevised','qacontrol'):
        x=Counter();us=Counter();got=Counter()
        for lock in sorted(pairs.glob('qa*/lock.json')):
            m=read(lock)
            if group!=m['split']:continue
            x.update(m['reject']);us.update(m['unique_counts']);got.update(m['strata'])
        print(group,'unique',us,'included',got,'rejected',x)
def unmatched():
    for i,(k,article)in enumerate(qa.chosen().items()):
        d=pairs/('qa%02d'%i)
        m=read(d/'lock.json')
        if m['split']!='qarevised':continue
        spaces,bad,totals=select(article)
        with fitz.open(qa.file(k,'v1'))as a,fitz.open(qa.file(k,''))as b:
            A=Book(a);B=Book(b)
            fail=Counter()
            for s,kind in spaces.items():
                x=A.anchor(s)
                if isinstance(x,str):fail['before_'+x]+=1;continue
                y=B.anchor(s)
                if isinstance(y,str):
                    fail['after_'+y]+=1
                    if A.check(x):print(d.name,x['page']+1,kind,len(s),y,flush=True)
                elif not A.check(x)or not B.check(y):fail['geometry']+=1
            print('total',d.name,m['available'],m['n'],dict(fail))
if __name__=='__main__':info();unmatched()
