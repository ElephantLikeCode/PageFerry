"""Recover all written targets. Failures and absent records never disappear.
Every result uses the same immutable target glyph indices as the locator oracle.
"""
from gold import *
from run import available
from statistics import mean
import csv,os
from pathlib import Path
folder=DATA/'scores'
def annotation_key(text):
    ids=set(re.findall(r'case-[0-9]{4}',text))
    return next(iter(ids))if len(ids)==1 else ''
def location(ref,doc,cache,p,bb):
    if p is None or p<0 or p>=len(doc):return (-1,[])
    if p not in cache:cache[p]=lines(doc[p])
    points=points_in(cache[p],bb)
    return (p,points)
def read_export(file,doc,cache,book):
    hit=defaultdict(list)
    extras=Counter()
    if not file.exists():return hit,extras
    with fitz.open(file)as pdf:
        if len(pdf)!=len(doc) or any(p.get_text()!=q.get_text()for p,q in zip(pdf,doc)):
            extras['target_changed']+=1
        for page in pdf:
            for a in page.annots():
                note=a.info.get('content','').strip()
                k=annotation_key(note)
                if k not in book:
                    extras['unmapped_'+a.type[1]]+=1
                    continue
                try:
                    if a.type[1]!='Highlight':raise ValueError('Different annotation type')
                    pt=location(k,doc,cache,page.number,rects(a))
                except Exception:
                    pt=(-1,[])
                hit[k].append((pt,note==k,note.startswith('[FUZZY')))
    return hit,extras
def proposal(t,obj,doc,cache):
    if not obj:return None
    try:
        if t.startswith('pf'):
            p=obj['page']-1
            bb=[fitz.Rect(b)*doc[p].derotation_matrix for b in obj['rect']]
            if obj['to'].get('tail'):return (p,[[int(1e6),0]])
        elif t in ('margin','zotero','margin11'):
            p=obj['pageIndex'];bb=[fitz.Rect(b)*doc[p].transformation_matrix for b in obj['rects']]
            if obj.get('nextPageRects'):return (p,[[int(1e6),0]])
        else:
            p=obj['page_index'];bb=[fitz.Quad([q[j:j+2]for j in range(0,8,2)]).rect for q in obj['quads']]
        return location('',doc,cache,p,bb)
    except (KeyError,ValueError,IndexError,TypeError):return (-1,[])
def fp(p,r):return 'p'+str(p+1)+'-'+digest(json.dumps(r))[:16]
def evaluate(label,truth,loc,status,body=True,failed=False,nout=0,multiple=False):
    want=truth['page']
    target=truth.get('after',[])
    base=dict(method=label,status=status,body=body,truth=fp(want,target)if want is not None else 'abstain',pred='',n=nout,f=0,near=False,extra=0,missing=0)
    if failed:return {**base,'result':'failed'}
    if multiple:return {**base,'result':'duplicate','pred':'multiple'}
    if loc is None:return {**base,'result':'defer'}
    p,pts=loc
    base['pred']=fp(p,pts)
    if want is None:return {**base,'result':'unsafe'}
    if p<0:return {**base,'result':'invalid'}
    if p!=want:return {**base,'result':'page'}
    a=set(map(tuple,target));b=set(map(tuple,pts));f=2*len(a&b)/max(1,len(a)+len(b))
    base.update(f=round(f,6),near=f>=.9,extra=len(b-a),missing=len(a-b))
    if pts==target:return {**base,'result':'exact'}
    if not b:return {**base,'result':'blank'}
    return {**base,'result':'disjoint' if not a&b else 'extra'if b>a else 'partial'if b<a else 'shift'}
def outputs(t):
    if t.startswith('pf'):return [t,t+'_top']+([t+'_all']if t not in ('pf04','pfc')else [])
    if t=='gamma':return ['gamma','gamma_plain','gamma_all']
    if t=='maforn':return ['maforn','maforn_plain']
    if t=='pdfanno':return ['pdfanno','pdfanno_plain']
    if t in ('margin','zotero','margin11'):return [t,t+'_top']
    return [t]
def external_marks(out,stem,doc,cache,truth):
    """Map Apache PDFBox's parsed output to PyMuPDF coordinates. Check the
    parsed names, text and vertices against the exact XML values independently."""
    import base64,xml.etree.ElementTree as et
    hit=defaultdict(list)
    source=out/(stem+'.xfdf')
    if not source.is_file():return hit
    table=out/(source.name+'.pdfbox.tsv')
    if not table.is_file():raise RuntimeError('Apache PDFBox readback missing '+out.name)
    lines_=table.read_text(encoding='utf8').splitlines()
    ns='{http://ns.adobe.com/xfdf/}'
    nodes=list(et.parse(source).getroot().find(ns+'annots'))
    assert len(nodes)==len(lines_)
    for node,line in zip(nodes,lines_):
        kind,p,author,text,xy=line.split('\t')
        p=int(p);xy=json.loads(xy)
        author=base64.b64decode(author).decode('utf8')
        note=base64.b64decode(text).decode('utf8')
        vals=[float(z)for z in node.attrib['coords'].split(',')]
        assert kind=='FDFAnnotationHighlight'and node.tag==ns+'highlight'
        assert p==int(node.attrib['page'])and node.attrib['title']==author
        assert len(vals)==len(xy)and max(abs(i-j)for i,j in zip(vals,xy))<.0002
        assert note==node.findtext(ns+'contents') and note in truth and len(xy)%8==0
        q=[fitz.Quad([tuple(xy[j:j+2])for j in range(i,i+8,2)]).rect*doc[p].transformation_matrix for i in range(0,len(xy),8)]
        hit[note].append((location(note,doc,cache,p,q),True,False))
    return hit
def grade_one(d,t,doc,cache):
    a=read(d/'lock.json')
    assert a['gold']==sha(d/'truth.json')
    truth=read(d/'truth.json')
    out=DATA/'outputs'/t/d.name
    if t=='pdfanno-long':t='pdfanno'
    if not (out/'run.json').exists():return None
    run=read(out/'run.json')
    assert run['input_sha256']==a['input_sha256']
    for name,hash_ in run['out'].items():assert sha(out/name)==hash_
    probs=Counter()
    rows=[]
    written={};suggest={};flags={};look={}
    signed_forms=a['split']=='forms'and t.startswith('pf')
    sidecar=signed_forms and t!='pf04'
    methods=outputs(t)+([t+'_xfdf',t+'_xfdf_all']if sidecar else [])
    if signed_forms and not run['ok']:
        refused='数字签名' in (out/'run.log').read_text('utf8',errors='replace')
    else:refused=sidecar and run['ok']
    if sidecar and run['ok']:
        assert read(out/'mode.json')['signatureMarker']
        assert not (out/'raw.pdf').is_file() and not (out/'suggested.pdf').is_file()
        external=external_marks(out,'raw',doc,cache,truth)
        external_first=external_marks(out,'suggested',doc,cache,truth)
    if run['ok']:
        if t not in ('margin','pdfanno','zotero','margin11'):
            written,probs=read_export(out/'raw.pdf',doc,cache,truth)
        if t=='gamma'or t.startswith('pf')and t+'_all'in outputs(t):
            suggest,more=read_export(out/'suggested.pdf',doc,cache,truth)
            probs.update({'second_'+k:v for k,v in more.items()})
        if t=='gamma':
            allflags=read(out/'flags.json')
            for z in allflags:flags[annotation_key(z["note"])]=z['status']
            if len(allflags)!=len(flags):probs['flag_collisions']+=len(allflags)-len(flags)
        if t.startswith('pf')or t in ('margin','pdfanno','zotero','margin11'):
            raw=read(out/'positions.json')
            if t=='pdfanno':raw=raw['results']
            for z in raw:
                key=annotation_key(z['old_anchor'].get('note')or'') if t=='pdfanno' else z['key'] if t in ('margin','zotero','margin11') else z['note']
                if key in look:probs['collisions']+=1
                look[key]=z
            if set(look)!=set(truth):probs['missing_engine_records']+=len(set(truth)-set(look));probs['unexpected_engine_records']+=len(set(look)-set(truth))
    originals={}
    matrices={}
    with fitz.open(d/'old.pdf') as old:
        for k,z in truth.items():
            p=z['source']
            if p not in originals:
                originals[p]=lines(old[p])
                matrices[p]=old[p].transformation_matrix
    def same_text(t,hits):
        return compact(at(t,hits))
    for k,z in truth.items():
        count=len(rows)
        common=dict(id=d.name+'/'+k,pair=d.name,split=a['split'],kind=z['kind'],manual=z.get('manual',False),
            pages=z.get('source')!=z.get('page'),wrap=z.get('lines',[0,0]),literal=z.get('literal',False),length=len(z.get('before',[])),positive=z.get('page') is not None)
        def add(label,pt=None,mode='none',body=True,n=0,**kw):
            r=evaluate(label,z,pt,mode,body=body,failed=not run['ok'],nout=n,multiple=n>1)
            if refused and label in (t,t+'_all'):
                r['result']='blocked'
                r['status']='signature'
            literal=False
            if pt and pt[0]>=0 and pt[1]and pt[1][0][0]<1000000:
                literal=same_text(originals[z['source']],z['before'])==same_text(cache[pt[0]],pt[1])
            if z['kind']=='double'and pt:
                r['on_copy']=pt[0] in z['targets']
                r['on_copy_exact']=r['on_copy']and pt[1]==z['after']
            rows.append({**common,**r,**kw,'readback':literal})
        def record(label,arr,mode,enabled=True):
            a=arr[0]if arr and enabled else [None,True,False]
            add(label,a[0],mode,a[1],len(arr)if enabled else 0)
        if not run['ok']:
            for label in methods:add(label,mode='blocked'if refused else 'failed')
            continue
        raw=written.get(k,[])
        o=look.get(k,{})
        if t=='gamma':
            tag=flags.get(k,'unknown')
            record(t,raw,tag)
            record(t+'_plain',raw,tag,tag=='plain')
            record(t+'_all',suggest.get(k,[]),tag)
        elif t=='maforn':
            flag=any(y[2]for y in raw)
            tag='fuzzy' if flag else 'plain' if raw else 'none'
            record(t,raw,tag)
            record(t+'_plain',raw,tag,not flag)
        elif t.startswith('pf')or t in ('margin','pdfanno','zotero','margin11'):
            tag=o.get('status','no_record')
            if t=='pdfanno':
                pt=proposal(t,o.get('new_anchor'),doc,cache)
                caution=o.get('review_required',True)
                add(t,pt,tag,caution=caution)
                add(t+'_plain',pt if not caution else None,tag)
            else:
                opts=o.get('positions',[])if t in ('margin','zotero','margin11')else o.get('opts',[])
                positions=[proposal(t,b,doc,cache) for b in opts]
                if t in ('margin','zotero','margin11'):add(t,proposal(t,o.get('recommended'),doc,cache),tag)
                else:
                    record(t,raw,tag)
                    if sidecar:
                        record(t+'_xfdf',external.get(k,[]),tag)
                        record(t+'_xfdf_all',external_first.get(k,[]),tag)
                        if bool(external.get(k))!=(tag=='same'):probs['ui_mismatch']+=1
                    elif bool(raw)!=(tag=='same'):probs['ui_mismatch']+=1
                    if t+'_all' in outputs(t):record(t+'_all',suggest.get(k,[]),tag)
                best=any(pt and pt==(z['page'],z['after'])for pt in positions)
                add(t+'_top',positions[0]if positions else None,tag,reason=o.get('reason',''),best=best)
        else:record(t,raw,'output' if raw else 'none')
        if t in ('zotero','margin11'):
            source=o.get('input',{})
            pos=source.get('position',{})
            p=z['source']
            q=[fitz.Rect(b)*matrices[p] for b in pos.get('rects',[])]
            same=p==pos.get('pageIndex')and points_in(originals[p],q)==z['before']
            for r in rows[count:]:
                r.update(recovered=bool(same),contiguous=source.get('contiguous',False),text_adjust=source.get('changed',False))
        assert len(rows)-count==len(methods),(t,count,len(rows),methods)
    return dict(pair=d.name,tool=t,rows=rows,issues=dict(probs),state='ok'if run['ok']else 'failed',seconds=run['sec'])
def brief(rows):
    for label in sorted(set(z['method']for z in rows)):
        group=[z for z in rows if z['method']==label]
        c=Counter(z['result']for z in group)
        print(label,len(group),dict(sorted(c.items())),'near',sum(x['near']for x in group),'unchanged_body',sum(x['n']>0 and x['body']for x in group))
def collect(split,methods,force=False):
    folder.mkdir(exist_ok=True)
    rows=[]
    for d,files,sigs in available(split):
        with fitz.open(files[1])as doc:
            cache={}
            for t in methods:
                path=folder/(d.name+'-'+t+'.json')
                if path.exists()and not force:r=read(path)
                else:
                    r=grade_one(d,t,doc,cache)
                    if not r:continue
                    dump(path,r)
                if any(r['issues'].values())or r['state']!='ok':print('note',t,d.name,r['state'],r['issues'],flush=True)
                rows+=r['rows']
    return rows
if __name__=='__main__':
    brief(collect(sys.argv[1],sys.argv[2].split(','),'--force'in sys.argv))
