"""Placement is not equivalent to PDF text identity or to a faithful appearance."""
from box_finish import *
from collections import defaultdict
from box_trial import notes
import gc
def clean(s):return s.replace('\r\n','\n').replace('\r','\n')
def fields(doc,p,a):
    img=None
    if doc.xref_get_key(a.xref,'AP/N')[0]=='xref':
        try:
            v=a.get_pixmap(matrix=fitz.Matrix(2,2),alpha=True)
            img=[v.width,v.height,digest(v.samples)]
        except Exception:pass
    return dict(page=p.number,kind=a.type[1],rect=list(a.rect),face=img,
      author=clean(a.info.get('title')or''),content=clean(a.info.get('content')or''),flags=a.flags)
def correct(a,b):
    return b['kind']=='FreeText'and a['page']==b['page']and len(b['rect'])==4 and max(abs(i-j)for i,j in zip(a['rect'],b['rect']))<=.0100001
def rank(a,b):
    if not correct(a,b):return 0
    if a['content']!=b['content']:return 1
    if a['author']!=b['author']:return 2
    if a['face'] and a['face']==b['face']:return 4
    return 3
def counts(ref,produced,risk,k):
    k.update(n=len(ref),drawn=len(produced))
    if risk:
        k.update(atRisk=len(ref),writes=len(produced),withheld=max(0,len(ref)-len(produced)))
        return
    k.update(expected=len(ref),expectedAP=sum(bool(t['face'])for t in ref))
    used=set();touched=set()
    witnessed=[]
    for i,a in enumerate(ref):
        for j,b in enumerate(produced):
            v=rank(a,b)
            if v:witnessed.append((v,i,j))
    for score,i,j in sorted(witnessed,reverse=True):
        if i in used or j in touched:continue
        used.add(i);touched.add(j)
        k['position']+=1
        if score>=2:k['content']+=1
        if score>=3:k['exact']+=1
        if score==4:k['image']+=1
        if ref[i]['face']and ref[i]['face']==produced[j]['face']:k['pixels']+=1
        if ref[i]['flags']==produced[j]['flags']:k['flags']+=1
    k.update(bad=len(produced)-len(touched),miss=len(ref)-len(used))
def evaluate(name,d,base,app,variant):
    profile=dict(read(d/'lock.json'))
    target=profile['layout']
    risk=profile['mode']in ('gone','twice')
    k=Counter(files=1)
    with fitz.open(d/'old.pdf')as src,fitz.open(d/'new.pdf')as nextbook:
        ref=[fields(src,p,a)for p in src for a in p.annots()if a.type[1]=='FreeText']
        assert len(ref)==profile['n']
        if not risk:
            for a in ref:a['page']=target.index(a['page'])
        raw=base/(variant+'.pdf')
        z=[]
        if not app['ok']and not raw.exists():
            k.update(failed=1,unavailable=len(ref),n=len(ref))
            return k
        if variant in ('recommend','first'):
            rows=read(base/'positions.json')
            posit={w['key']:w for w in rows}
            for index,a in enumerate(notes(d/'old.pdf')):
                v=posit.get(a['key'])
                if not v:continue
                place=(v.get('recommended')if variant=='recommend'else next(iter(v.get('positions')or[]),None))
                if not place:continue
                q=place.get('pageIndex',-1)
                rects=place.get('rects')or[]
                rr=list(fitz.Rect(rects[0])*nextbook[q].transformation_matrix) if len(rects)==1 and len(rects[0])==4 and 0<=q<len(nextbook) else []
                z.append(dict(page=q,rect=rr,kind='FreeText',content='',author='',face=None,flags=-1))
                if not risk:k['sourceOK']+=int(correct(ref[index],z[-1]))
            counts(ref,z,risk,k)
            for item in ('author','exact','content','flags','image','pixels','expectedAP'):k.pop(item,None)
            return k
        if raw.exists():
            with fitz.open(raw)as dest:
                k['emitted']+=1
                k['wrongLength']+=int(len(nextbook)!=len(dest))
                for p in dest:
                    z.extend(fields(dest,p,x)for x in p.annots())
                    if p.number>=len(nextbook)or image(p)!=image(nextbook[p.number]):k['background']+=1
                k['otherType']+=sum(v['kind']!='FreeText'for v in z)
        else:
            k['noOutput']+=1
        counts(ref,z,risk,k)
        if name in ('pf083','pf084')and variant=='raw':
            rows=read(base/'positions.json')
            for r in rows:
                k['st_'+r['reason']]+=r['n']
        if name=='gamma'and variant=='raw':
            for mode,n in app.get('flags',{}).items():k['gm_'+mode]+=n
        return k
def grade(tools,partial=False):
    tally=defaultdict(lambda:defaultdict(Counter))
    results={}
    missing=[]
    for d,files,sigs in available('boxes'):
        meta=read(d/'lock.json')
        group,mode=meta['panel'],meta['mode']
        results[d.name]={}
        for tag in tools:
            dest=DATA/'outputs'/tag/d.name
            if not (dest/'run.json').exists():
                missing.append([d.name,tag]);continue
            status=read(dest/'run.json')
            assert status['input_sha256']==sigs
            assert all(sha(dest/p)==v for p,v in status['out'].items())
            variants=['recommend','first']if tag in ('zotero','margin11')else (['raw','suggested'] if tag in ('pf084','gamma')else ['raw'])
            for v in variants:
                k=evaluate(tag,d,dest,status,v)
                name=tag+('_all'if v=='suggested'else'_top'if v=='first'else'')
                results[d.name][name]=dict(k)
                tally[group+'-'+mode][name].update(k)
        gc.collect();fitz.TOOLS.store_shrink(92)
    if not partial:assert not missing,missing[:3]
    info=dict(seal=sha(DATA/'prior.json'),tally=tally,rows=results,missing=missing)
    if partial:save(DATA/'temporary.json',info)
    else:record(DATA/'scores.json',info)
    for group in ('public','bulk','two'):
        print(group)
        for tag,r in tally[group+'-move'].items():
            ordered=tally[group+'-still'][tag];t=tally[group+'-twice'][tag];f=tally[group+'-gone'][tag]
            print(tag,'still',ordered['exact'],ordered['image'],'move',*(r[x]for x in ('drawn','position','exact','image','sourceOK')),'twin',t['writes'],'gone',f['writes'],'error',sum(e['failed']for e in (ordered,r,t,f)),'bg',sum(e['background']for e in (ordered,r,t,f)))
    print('missing',len(missing))
