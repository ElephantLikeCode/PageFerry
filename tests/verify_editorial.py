"""Validate exported editor fixtures outside the browser."""
from pathlib import Path
import fitz
import re,math
base=Path("qa/editorial")
def records(path):
    result={}
    with fitz.open(base/(path+'.pdf'))as pdf:
        data={}
        for p in pdf:
            for a in p.annots():
                raw=pdf.xref_get_key(a.xref,'Rect')[1]
                rect=[float(v)for v in re.findall(r'[-+]?(?:\d+\.?\d*|\.\d+)',raw)]
                pts=[k for t in (a.vertices or[])for k in t]
                data[a.xref]=(a.info['content'],dict(page=p.number,author=a.info['title'],kind=a.type[1],
                    link=a.irt_xref,role=pdf.xref_get_key(a.xref,'RT'),flags=a.flags,rect=rect,pts=pts,
                    color=a.colors['stroke'],opacity=a.opacity))
        for k,(msg,row)in data.items():
            if row['link']:row['link']=data[row['link']][0]
            assert msg and msg not in result
            result[msg]=row
        return result
truth=records("old")
assert len(truth)==7
for name in ("result","ui-390","ui-1280"):
    got=records(name)
    assert got.keys()==truth.keys()
    for key,z in got.items():
        old=truth[key]
        assert z['page']==old['page']+1
        for k in ('rect','pts','color'):
            assert len(z[k])==len(old[k])and all(abs(x-y)<.0002 for x,y in zip(z[k],old[k])),(k,key)
        for k in ('kind','author','link','role','flags'):
            assert z[k]==old[k],(k,key,old[k],z[k])
        assert abs(z['opacity']-old['opacity'])<.0002
    print(name,len(got),'independently verified')
many=records('bulk')
assert len(many)==350
for i in range(350):
    x=30+25*(i%19);y=30+24*(i//19)
    a=many['第 %d 条笔记'%i]
    assert a['page']==1 and a['rect']==[x,y,x+18,y+18]
print('350 notes on one page')
