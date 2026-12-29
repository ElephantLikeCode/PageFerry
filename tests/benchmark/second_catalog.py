"""Repair only the factory's render mismatches before giving any engine
the inputs. Do not discard any first-generation receipts. Keep the original
catalog and page resource references. Require independent page nodes."""
from second_stage import *
def make(k,m):
    assert m in ['cover','mixed']
    source=lib/'raw'/k/'read.pdf'
    final=lib/'controls'/k/(m+'.pdf')
    with fitz.open(source)as doc, stripped(doc)as new:
        a=scan(doc)
        marked=sorted(set(x['page']for x in a))
        parts={p:i%3 for i,p in enumerate(marked)}
        seq=[]
        for i in range(len(doc)):
            c=parts.get(i,0)if m=='mixed'else 0
            seq.extend([i]*[1,0,2][c])
        if m=='mixed':
            seq.sort(key=lambda p:sha(('public readers / '+k+' / '+str(p)).encode()))
        seq.insert(0,None)
        counts=Counter(seq)
        def count(n):return group(x for x in a if counts[x['page']]==n)
        ids=[];used=set()
        for j,n in enumerate(seq):
            if n is None:
                ids.append(len(new))
                pg=new.new_page()
                pg.insert_text((48,92),'Reading copy',fontsize=20)
            elif n not in used:
                ids.append(n);used.add(n)
            else:
                ids.append(len(new))
                new.fullcopy_page(n)
        new.select(ids)
        data=new.tobytes(garbage=2,deflate=True,no_new_id=True)
        with stripped(doc)as orig,fitz.open(stream=data,filetype='pdf')as target:
            assert len(seq)==len(target)==len({p.xref for p in target})and not scan(target)
            for i,j in enumerate(seq):
                if j is None:continue
                verify_source(orig[j],target[i])
                assert pixels(orig[j])==pixels(target[i])
                for scale in (1,2):
                    mat=fitz.Matrix(scale,scale)
                    assert orig[j].get_pixmap(matrix=mat,annots=False).digest==target[i].get_pixmap(matrix=mat,annots=False).digest
        pin(final,data)
        return dict(status='ok',inputs=[signature(source),signature(final)],n=len(a),seq=seq,keep=count(1),drop=count(0),double=count(2),
               glyphs=0,verified=0,orderChanged=[])
def main():
    assert signature(lib/'targets.json')=='fd1efef7ffe9b01dd7c2047f7860a3a781bc5dc3ad1b77b14e883d5cbaaffb01'
    assert not (lib/'register.json').is_file()
    data=read(lib/'targets.json')
    changes={}
    for k,v in data['rows'].items():
        for m,item in v.items():
            if item['status']=='ok':continue
            assert item==dict(status='AssertionError',at=121)
            t=k+'-'+m
            assert t in ('e000-cover','e000-mixed','e200-cover')
            revised=make(k,m)
            pin(lib/'controls'/k/(m+'.catalog.json'),revised)
            changes[t]=revised
            print('ready',t,len(revised['seq']),flush=True)
    print('corrected',pin(lib/'catalog-copy.json',dict(code=signature(Path(__file__)),parent=signature(lib/'targets.json'),entries=changes)))
if __name__=='__main__':main()
