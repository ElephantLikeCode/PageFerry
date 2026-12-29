"""Re-run the incomplete construction without changing a chosen span.
The first execution rejected an embedded NUL in a decoded source page.
U+10FFFD is used only between pages, with an explicit collision check.
No annotation, engine input or text symbol is removed or replaced.
Pre-existing locks, including the original protocol, remain immutable.
"""
from manual_stage import *
import manual_stage as base
class Index:
    # Retain compact strings only. For a large volume, keep glyph
    # coordinates for just the active page. Page boundaries are hard.
    def __init__(self,d,take=False,slot=''):
        self.doc=d;self.current=-1;self.offset=[];self.picks=[];self.rejected=Counter()
        wanted=set(chosen(len(d)))if take else set()
        seq=[];pos=0
        for i,p in enumerate(d):
            data=lines(p);s=join(data)[0][0][0]
            assert '\U0010fffd'not in s
            self.offset.append(pos);seq.append(s);pos+=len(s)+1
            if i in wanted:
                out,bad=derive(data,i,slot+'-'+str(i))
                self.picks.extend(out);self.rejected.update(bad)
            if i%80==79:fitz.TOOLS.store_shrink(95)
        self.body='\U0010fffd'.join(seq)
    def find(self,term,quote):
        if len(term)!=len(quote)+64:return 'context'
        start=self.body.find(term)
        if start<0:return 'different'
        if self.body.find(term,start+1)>=0:return 'repeated'
        k=bisect_right(self.offset,start)-1
        if self.current!=k:
            self.text=lines(self.doc[k]);sheet,self.pts=join(self.text);self.raw,self.mem=sheet[0]
            self.current=k
        u=start-self.offset[k]+32;v=u+len(quote)
        if u<32 or v+32>len(self.raw)or self.raw[u:v]!=quote:return 'bounds'
        sel=[list(z)for z in self.pts[self.mem[u]:self.mem[v-1]+1]]
        rect=boxes(self.text,sel)
        if not rect or points_in(self.text,rect)!=sel or compact(at(self.text,sel))!=quote:return 'position'
        return k,sel

if __name__=='__main__':
    assert sha(root/'criteria.json')=='dd4de529cf718910bbb3fae58a2f7d11673555b0527064371535fa035811ba8d'
    marker=root/'page_separator.json'
    if not marker.exists():
        assert not list(root.glob('outputs/*/*/run.json'))
        record(marker,dict(initial=sha(root/'criteria.json'),script=sha(lab/'manual_stage2.py'),
           completed={f.stem:sha(f)for f in (root/'samples').glob('m*.json')},
           reason='NUL within page. Unused separator between pages. No PDF text changes.'))
    assert read(marker)['script']==sha(lab/'manual_stage2.py')
    for k,dig in read(marker)['completed'].items():assert sha(root/'samples'/(k+'.json'))==dig
    base.Index=Index
    base.make(sys.argv[1])
