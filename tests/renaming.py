"""Check renamed-page review, including a set of lookalike traps.
The reader is never given the answer table. Use name change approval
only after verifying a common referent in the source application.
"""
import sys,json,random,fitz
from pathlib import Path
import proofreading as demo
root=Path("qa/names")
root.mkdir(exist_ok=True,parents=True)
def create():
    expected={}
    for title in ['old','new','adversarial']:
        with fitz.open()as doc:
            order=list(range(len(demo.rooms)))
            if title!='old':
                random.Random(44051).shuffle(order)
                p=doc.new_page(width=602,height=840)
                p.insert_text((40,150),"分馆阅览须知　　修订本",fontname="china-s",fontsize=17)
            for i in order:
                room=demo.rooms[i]
                if title=='new':demo.rooms[i]=room+'新馆'
                if title=='adversarial':
                    demo.rooms[i]=room+['旧馆','西馆','不适用','二期3号'][i%4]
                try:labels=demo.add(doc,i,True)
                finally:demo.rooms[i]=room
                if title=='old':continue
                p=doc[-1]
                for note in list(p.annots()):p.delete_annot(note)
                if title=='new':expected.update(labels)
                elif i%4==0:
                    p.draw_line((32,294),(274,294),width=2)
                elif i%4==1:
                    p.add_stamp_annot(fitz.Rect(114,427,192,472))
            doc.save(root/(title+'.pdf'),garbage=3,deflate=True)
    (root/'truth.json').write_text(json.dumps(expected))
def check():
    expected=json.loads((root/'truth.json').read_bytes())
    assert len(expected)==252
    with fitz.open(root/'reviewed.pdf')as out, fitz.open(root/'new.pdf')as src:
        assert len(out)==len(src)
        exact=[];ious=[];seen=set()
        for p,q in zip(out,src):
            assert p.get_text()==q.get_text()
            chars=[(t['c'],fitz.Rect(t['bbox']))for b in p.get_text("rawdict")["blocks"]if 'lines'in b for l in b['lines']for s in l['spans']for t in s['chars']]
            def indices(box):
                return [i for i,(ch,r)in enumerate(chars)if ch.strip() and (r.tl+r.br)*.5 in box]
            for a in p.annots():
                key=a.info['content'].split()[0]
                assert a.info['title']=="阅览室测试"and a.type[1]=="Highlight"
                assert key in expected and key not in seen
                seen.add(key)
                ref=expected[key]
                assert p.number==ref['page']
                x,y=zip(*a.vertices)
                got=fitz.Rect(min(x),min(y),max(x),max(y))
                want=fitz.Rect(ref['box'])
                cover=demo.area(want&got)
                ious.append(cover/(demo.area(want)+demo.area(got)-cover))
                assert indices(want)and indices(want)==indices(got)
                exact.append(key)
    assert len(exact)==252 and min(ious)>.78
    print("renamed pages",len(exact),"strict matches, minimum IoU",round(min(ious),4))
if __name__=="__main__":check()if "check"in sys.argv else create()
