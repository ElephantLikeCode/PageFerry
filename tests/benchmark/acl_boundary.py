"""Supplement old failures from a sentinel collision in the independent
reference. Keep the selection, normalization, glyph ranges, article data
and original failed starts. No matcher has yet been tried on this group.
Use precisely the original Index with a different page delimiter.
"""
from acl_stage import *
import acl_stage as stage
import inspect
from collections import Counter
class BoundaryIndex:
    def __init__(self,doc):
        self.text=[lines(p)for p in doc]
        self.data=[join(t)for t in self.text]
        self.first=[]
        for (vals,chars)in self.data:
            where=[]
            for string,ix in vals:
                assert '\U0010ffff'not in string
                start={}
                for n,i in enumerate(ix):start.setdefault(chars[i],n)
                where.append(start)
            self.first.append(where)
        self.pages=[[t[0][i][0]for t in self.data]for i in [0,1]]
        self.body=['\U0010ffff'.join(pages)for pages in self.pages]
    def point(self,num,start,end,mode=0):
        choices,pts=self.data[num]
        t,ix=choices[mode]
        if start<0 or end>len(t)or start>=end:return
        if start and ix[start-1]==ix[start]or end<len(t)and ix[end-1]==ix[end]:return
        sel=[list(pt)for pt in pts[ix[start]:ix[end-1]+1]]
        qual=visible(self.text[num],sel)
        if not qual or flat_at(self.text[num],sel,mode)!=t[start:end]:return
        return sel,qual
    def unique(self,phrase,m):
        idx=self.body[m].find(phrase)
        if idx<0 or self.body[m].find(phrase,idx+1)>=0:return
        o=self.body[m].rfind('\U0010ffff',0,idx)
        return self.body[m].count('\U0010ffff',0,idx),idx-o-1

def verify():
    original=inspect.getsource(stage.Index).strip()
    replacement=inspect.getsource(BoundaryIndex).strip().replace('class BoundaryIndex:','class Index:')
    assert original.count(r"'\0'")==4
    assert replacement==original.replace(r"'\0'",r"'\U0010ffff'")
    return sha(original.encode())
def inputs():
    data=read(base/'inputs.json')
    old=read(base/'reference.json')
    assert old['code']['acl_stage.py']==sha(here/'acl_stage.py')
    assert data['plan']==sha(base/'reference.json')
    assert not (base/'registration.json').exists()
    assert not list(base.glob('outputs/*/*/run.json'))
    received=read(base/'received.json')['entries']
    marked=[k for k,b in sorted(data['books'].items())if b.get('status')=='preparation'and b['reason']=='AssertionError'and b['at']==69]
    assert marked
    spec=dict(initial=sha(base/'inputs.json'),before=verify(),repair=sha(Path(__file__)),change='U+0000 to U+10FFFF in page separator only',keys=marked)
    lock=pin(base/'delimiter/plan.json',spec)
    stage.Index=BoundaryIndex
    diagnostics={}
    for k in marked:
        subprocess.run([sys.executable,here/'ramcheck.py','3280','24300'],check=True,stdout=subprocess.DEVNULL)
        files=[base/'download'/k/('v'+str(i)+'.pdf')for i in (1,2)]
        assert [sha(f)for f in files]==[item['sha256']for item in received[k]]
        tag=base/'delimiter'/(k+'.json')
        if not tag.exists():pin(tag,stage.prepare(k,files))
        row=read(tag)
        assert row['status']=='ok'
        folder=base/'pairs'/k
        assert row['lock']==sha(folder/'lock.json')
        truth=read(folder/'truth.json')
        control={}
        for z in ['old','new']:
            with fitz.open(folder/(z+'.pdf'))as f:
                info=BoundaryIndex(f)
                num=sum(t.count('\0')for t in info.pages[0])
                pos,pts=('source','before')if z=='old'else('page','after')
                touches=[key for key,v in truth.items()if v[pos]!=None and '\0'in at(info.text[v[pos]],v[pts])]
                control[z]=dict(n=num,marks=touches)
        assert control['old']['n']+control['new']['n']>0
        data['books'][k]=row;diagnostics[k]=control
        print(k,row['kind'],control,flush=True)
        gc.collect();fitz.TOOLS.store_shrink(88)
    assert data['books'][data['demo']]['status']=='ok'
    data.update(supplement=lock,delimiter=diagnostics)
    count=sum(x['status']=='ok'for x in data['books'].values())
    print('combined',count,pin(base/'combined.json',data))
if __name__=='__main__':inputs()
