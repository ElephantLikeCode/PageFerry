"""Public-only controls for the separate visible paint experiment."""
from underlay import *
from plate_compare import art,assign,render,mask
import fitz
def okfile(p):
    m=p.with_suffix('.json')
    if not m.exists():return
    info=read(m)
    if info.get('sha256')and not info.get('parse'):
        assert p.is_file()and not p.is_symlink()and p.resolve().is_relative_to(dest.resolve())
        assert sha(p.read_bytes())==info['sha256']
        return info
def ready(k,c):
    assert c in ('current','cited')
    f=dest/k/(c+'.pdf')
    return f if okfile(f)else None
def derive(k,fi):
    source=fi/'annotated.pdf'
    carriers=[]
    notes=[]
    with fitz.open(source)as a:
        for idx in range(len(a)):
            try:res=art(a[idx])
            except Exception:
                notes.append(idx)
                continue
            if not res:continue
            kind,n,without,draw=res
            carriers.append(dict(i=idx,groups=n,kind=kind))
            assign(a,idx,without)
        if not carriers:return dict(items=[],unassessed=len(notes))
        result=dict(items=carriers,unassessed=len(notes))
        if len(a)*2+1>300:
            result['oversize']=True
            return result
        root=base/'controls'/k
        root.mkdir(exist_ok=True,parents=True)
        assert root.resolve().is_relative_to(base.resolve())
        table={u['i']:u for u in carriers}
        for j,u in enumerate(carriers):u['change']=['double','gone','number','marked'][(j+int(k[2:]))%4]
        for task in ('reverse','mixed'):
            with fitz.open()as out:
                cover=out.new_page()
                cover.insert_text((60,125),"Reading-copy control",fontsize=22)
                cover.insert_text((60,168),"Generated for local measurement only.",fontsize=12)
                for i in reversed(range(len(a))):
                    change=table[i]['change']if i in table and task=='mixed'else'kept'
                    if change=='gone':continue
                    if i in table:table[i][task]=len(out)
                    out.insert_pdf(a,from_page=i,to_page=i,annots=False,links=False)
                    if change=='double':
                        out.insert_pdf(a,from_page=i,to_page=i,annots=False,links=False)
                        assert out[-1].xref!=out[-2].xref
                    elif change=='number':
                        pg=out[-1]
                        pg.insert_text((14,30),'860137',fontsize=14,color=(.2,.1,.1),overlay=True)
                    elif change=='marked':
                        pg=out[-1]
                        item=pg.add_text_annot((27,30),'Control note')
                        item.set_info(title='Control',creationDate='D:20260101000000Z',modDate='D:20260101000000Z')
                        item.update()
                name=root/(task+'.pdf')
                result[task]=dict(pages=len(out))
                if len(a)+len(out)>300:
                    result[task]['status']='too_many_pages'
                    continue
                if not name.is_file():
                    data=out.tobytes(deflate=True,garbage=1,no_new_id=True)
                    if len(data)+source.stat().st_size>108*1024*1024:
                        result[task]['status']='too_large'
                        continue
                    fixed(name,data)
                result[task].update(status='ok',sha256=sha(name.read_bytes()))
    return result
def protocol():
    people=freeze()
    version=read(r/'build86.json')
    assert sha((r/'test86.html').read_bytes())==version['test']and sha((r/'v086.html').read_bytes())==version['app']
    methods=['posted.py','underlay.py','posted-list.json','paper-ink-plan.md','plate_compare.py','plate_prepare.py',
         'plate_trial.mjs','plate_study.py']
    digests={n:sha((r/n).read_bytes())for n in methods}
    fixed(base/'arch.json',dict(plan=sha((base/'second.json').read_bytes()),reader=version['test'],release=version['app'],code=digests))
    return people
def prepare():
    people=protocol()
    available={}
    for row in people:
        k=row['id'];s=available[k]=dict(cohort=k[1],idx=row['idx'],part='design'if int(k[2:])<4 else'validation')
        fi=dest/k
        source=fi/'annotated.pdf'
        meta=okfile(source)
        if not meta:
            s['status']='unavailable';continue
        s.update(original=meta['sha256'],pages=meta['n'],native=sum(meta.get('marks',{}).values()))
        ref=ready(k,'cited')or ready(k,'current')
        if ref:
            s.update(reference=okfile(ref)['sha256'],file=ref.stem,size=okfile(ref)['n'],url=okfile(ref)['url'])
        if s['native']:s['status']='native';continue
        s['status']='ready'if ref else 'missingReference'
        try:s['synthetic']=derive(k,fi)
        except Exception as e:
            s['derived_error']=type(e).__name__
            print(k,'control',type(e).__name__,str(e)[:75],flush=True)
        print(k,s['part'],s['status'],s.get('pages'),len(s.get('synthetic',{}).get('items',[])),flush=True)
        fitz.TOOLS.store_shrink(99)
    fixed(base/'catalogue.json',dict(lock=sha((base/'arch.json').read_bytes()),files=available))
if __name__=='__main__':
    if sys.argv[1]=='register':
        protocol()
        print('plan',sha((base/'arch.json').read_bytes()))
    elif sys.argv[1]=='prepare':prepare()
    else:raise RuntimeError('stage')
