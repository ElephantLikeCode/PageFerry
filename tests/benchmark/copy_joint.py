"""Count distinct supported matches across old and supplementary references."""
from copy_two import *
from copy_grade import vis
from functools import lru_cache
from authentic import best
def joint(key,job):
    b,old,first,refer=reference(job)
    root=base/'two-text'
    spec=read(root/'protocol.json')
    checks=read(root/'scores.json')
    markers=categories(first,refer)
    src,dst=pair(job)
    with fitz.open(src)as a,fitz.open(dst)as doc:
        truth=identity(job,a,doc)
        oldpts=truth.letters
        oldids={row['xref']:row for row in old}
        # Root-level highlighted ranges. No one-to-many edges or replies.
        assert not any(z['parent']for z in old)
        assert set(oldpts)==first
        assert all(m['kind']in ['Highlight','Underline','Ink']for m in old)
        accepted=set(first)|markers['windowNew']
        refs=[('strict',set(first)),('extended',accepted),('joined',accepted|markers['quoteNew']),('dual',set(refer))]
        total={label:len(ids)for label,ids in refs}
        data={}
        for tag in spec['methods']:
            source=paths('edition',key,tag)
            f=source/'raw.pdf'
            assert (signature(f)if f.exists()else None)==checks['results'][tag]['raw']
            assert signature(source/'run.json')==checks['results'][tag]['run']
            post=[]
            if f.exists():
                with fitz.open(f)as pdf:post=scan(pdf)
            original=vis(doc,[p for p in post if p['page']<len(doc)])
            secondary={}
            for p in post:
                ids=marks(b,p)
                if ids:secondary[p['xref']]=(p['page'],tuple(z[0]for z in ids))
            for label,keys in refs:
                scores=[]
                for stage in range(4):
                    edges={}
                    for i in keys:
                        row=oldids[i]
                        for p in post:
                            k=p['xref']
                            if p['kind']!=row['kind']or p['parent']:continue
                            if stage in (0,2)and row['author']!=p['author']:continue
                            if stage in (0,1)and row['msg']!=p['msg']:continue
                            if label!='dual'and i in first:
                                ok=oldpts[i]==(p['page'],original.get(k))
                            else:ok=refer[i][1]==secondary.get(k)
                            if ok:edges[i,k]=1
                    hit=best(sorted(keys),[m['xref']for m in post],edges)
                    scores.append(len(hit))
                assert scores[0]<=min(scores[1:3])<=max(scores[1:3])<=scores[3]<=min(len(keys),len(post))
                if label=='dual':assert scores[0::3]==checks['results'][tag]['total']
                data.setdefault(tag,{})[label]=scores
            print(tag,*data[tag].values(),flush=True)
        save(root/'joint.json',dict(checks=signature(root/'scores.json'),script=signature(Path(__file__)),
            counts=total,labels=['strict','text','author','place'],matrix=data))
if __name__=='__main__':
    for key,job in read(base/'edition'/'registered.json')['cases'].items():
        if job['mode']=='new':joint(key,job)
