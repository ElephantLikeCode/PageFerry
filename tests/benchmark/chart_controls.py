"""Two post-hoc controls prompted by the 40-character floor in concordance().
Only use generated inputs. No expected page, frame or character map is supplied.
The controls may not be safe or useful on personal documents. Never use them
to clone fields from arbitrary files. All exports use the frozen auditor.
"""
from plate_packets import *
from copy_grade import stripped,fingerprint
import copy_runner,plate_review
from collections import defaultdict
from pypdf import PdfReader,PdfWriter
from pypdf.generic import ArrayObject,NameObject,FloatObject,TextStringObject
controls=('pixelcopy','imagefit')
def entire(files,folder):
    def keys(f):
        with fitz.open(f)as d,stripped(d)as a:return [fingerprint(p)for p in a]
    x,y=map(keys,files)
    seq=[x.index(t)if x.count(t)==1 and y.count(t)==1 else None for t in y]
    copy_runner.lift(files,folder,seq)
    return len([s for s in seq if s is not None])
def singles(src):
    all_images=defaultdict(list)
    for pg in src:
        images=pg.get_image_info(hashes=True)
        for im in images:
            key=im['width'],im['height'],im['digest']
            mat=fitz.Matrix(*im['transform'])
            supported=(len(images)==1 and not pg.rotation and pg.rect==pg.mediabox and
                not mat.b and not mat.c and min(mat.a,mat.d)>0 and
                pg.rect.contains(fitz.Rect(im['bbox'])))
            all_images[key].append((pg.number,mat,pg.rect.height,supported))
    return {k:v[0]for k,v in all_images.items()if len(v)==1 and v[0][-1]}
def frame(files):
    with fitz.open(files[0])as a,fitz.open(files[1])as b:
        x,y=singles(a),singles(b)
        matches={}
        for k in x.keys()&y.keys():
            i,m,h,_=x[k];j,n,w,_=y[k]
            scale=n.a/m.a
            if abs(n.d/m.d-scale)>.0001 or not .2<=scale<=5:continue
            offset=[n.e-scale*m.e,w-n.f-scale*(h-m.f)]
            matches[i]=(j,scale,offset)
    return matches
def emit(files,folder):
    mapping=frame(files)
    old=PdfReader(files[0]);out=PdfWriter(clone_from=files[1])
    wrote=0
    for i,p in enumerate(old.pages):
        if i not in mapping:continue
        j,s,o=mapping[i];target=out.pages[j]
        def size(x):return FloatObject(float(x)*s)
        def coords(seq):
            assert not len(seq)%2
            return ArrayObject([FloatObject(float(v)*s+o[k%2])for k,v in enumerate(seq)])
        for ref in p.get('/Annots',[]):
            obj=ref.get_object()
            if obj.get('/Subtype')not in ['/Square','/Line','/Ink','/FreeText','/Highlight','/Underline','/Text']:continue
            b=obj.clone(out,ignore_fields=['/P','/Popup','/A','/AA','/IRT','/FS','/ExData','/RichMediaContent'])
            b[NameObject('/P')]=target.indirect_reference
            for entry in ['/Rect','/CL','/L','/QuadPoints','/Vertices']:
                if entry in b:b[NameObject(entry)]=coords(b[entry])
            if '/InkList'in b:b[NameObject('/InkList')]=ArrayObject([coords(r)for r in b['/InkList']])
            if '/DA'in b:
                text=re.sub(r'(\d+(?:\.\d+)?)\s+Tf\b',lambda q:f'{float(q[1])*s:.6f} Tf',str(b['/DA']))
                b[NameObject('/DA')]=TextStringObject(text)
            if '/BS'in b and '/W'in b['/BS']:b['/BS'][NameObject('/W')]=size(b['/BS']['/W'])
            if '/Annots'not in target:target[NameObject('/Annots')]=ArrayObject()
            target['/Annots'].append(getattr(b,'indirect_reference',None)or out._add_object(b))
            wrote+=1
    if wrote:
        with (folder/'raw.pdf').open('xb')as h:out.write(h)
    return len(mapping)
def survey():
    spec,jobs,roster=info()
    spec2=dict(roster=roster,images={f:checksummed(base/f)for f in ('chart_controls.py','copy_grade.py','copy_runner.py','plate_review.py')},methods=controls)
    plan=pin(work/'supplement.json',spec2)
    summary={}
    for method in controls:
        for key,meta in sorted(jobs.items()):
            inbox=actual_files(key,meta)
            folder=work/'exports'/method/key
            receipt=folder/'run.json'
            if receipt.exists():
                assert load(receipt)['post']==plan
                continue
            if not key.startswith('ch-')or key.endswith('0'):
                subprocess.run([sys.executable,base/'ramcheck.py','3520','18000'],check=True,stdout=subprocess.DEVNULL)
            folder.mkdir(parents=True,exist_ok=True)
            assert not list(folder.iterdir())
            row=dict(method=method,roster=roster,post=plan,inputs=meta['inputs'],output={})
            start=time.monotonic()
            try:
                row['pairs']=(entire if method=='pixelcopy'else emit)(inbox,folder)
                out=folder/'raw.pdf'
                if out.exists():row['output']['raw']=checksummed(out)
                row['ok']=True
            except Exception as e:
                row.update(ok=False,failure=type(e).__name__)
                import traceback
                traceback.print_exc()
            row['seconds']=round(time.monotonic()-start,2)
            pin(receipt,row)
            print(method,key,row.get('pairs'),row['ok'],flush=True)
        plate_review.evaluate(method)
        summary[method]={}
        for key in sorted(jobs):
            data=load(work/'verified'/method/(key+'.json'))
            assert data['run']==load(work/'exports'/method/key/'run.json')
            summary[method][key]=data
    print('added',pin(work/'post.json',dict(plan=spec2,results=summary)))
if __name__=='__main__':survey()
