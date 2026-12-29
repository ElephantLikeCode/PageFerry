"""Second public collection, blinded export readback. Persist counts and
hashes only, never annotation strings, OCR, authors, glyphs, or coordinates."""
from second_runner import freeze,lib,path,here,methods,phases
from second_stage import *
def prepare(src,dst,book,phase):
    key=Key(src,dst,book)
    assert not key.stat['unknown'] and not key.stat['added']
    assert key.stat['known']==book['keep']and key.stat['drop']==book['drop']and key.stat['double']==book['double']
    if phase=='inset':
        # Same inset in PDF and upright page coordinates. Every page
        # checked by inspecting the actual outer Form matrix.
        assert len(src)==len(dst)==len(book['seq'])and not key.duplicates
        key.visual={}
        for x in key.before:
            assert key.body[x['xref']]is x
            rect=src[x['page']].rect
            offset=[rect.width/16,rect.height/16]
            lines=x['pts']
            assert all(len(line)%2==0 for line in lines)
            x['pts']=[[float(t)*.875+offset[i%2]for i,t in enumerate(line)]for line in lines]
            if x['page']in book['orderChanged']:key.letters.pop(x['xref'],None)
    return key
def maps(truth,observed,ranges):
    def without(items,criterion):
        for x in items:
            y=dict(x)
            if criterion!='full':y['author']=''
            if criterion=='place':y['msg']=''
            yield y
    z={}
    for layer in ('full','text','place'):
        z[layer]=group(union_match(list(without(truth.before,layer)),list(without(observed,layer)),truth.body,truth.letters,ranges))
    for k,n in truth.stat['known'].items():
        assert 0<=z['full'].get(k,0)<=z['text'].get(k,0)<=z['place'].get(k,0)<=n
    return z
def count_on_sheet(truth,observed,new):
    if not truth.visual:return {}
    def tag(items,mask):
        return [dict(x,author=json.dumps([x['author'],mask[x['xref']]]))for x in items if x['xref']in mask]
    shown=visible(observed,new)
    return group(match(tag(truth.before,truth.visual),tag(observed,shown),'strict',0))
def score(truth,new,book):
    target=truth.target
    items=scan(new)
    assert len({x['xref']for x in items})==len(items)
    positions=vis(target,[a for a in items if a['page']<len(target)])
    levels=maps(truth,items,positions)
    levels['read']=group(items)
    levels['double']=group(x for x in items if x['page']in truth.duplicates)
    levels['insert']=group(x for x in items if x['page']>=len(book['seq'])or book['seq'][x['page']]is None)
    levels['drawn']=count_on_sheet(truth,items,new)
    for k,n in levels['read'].items():
        assert levels['drawn'].get(k,0)<=levels['full'].get(k,0)
        assert levels['place'].get(k,0)+levels['double'].get(k,0)+levels['insert'].get(k,0)<=n
    with stripped(target)as a,stripped(new)as b:levels['background']=structure(a,b)
    return levels
def targets():
    q=read(lib/'targets.json')['rows']
    for slot,record in read(lib/'catalog-copy.json')['entries'].items():
        k,m=slot.split('-')
        assert q[k][m]['status']!='ok'
        q[k][m]=record
    return q
def variants(t):
    yield t,'raw'
    if t in ('pf098','pf099','gamma'):yield t+'_all','suggested'
def score_pair(container,k,b,phase,tool):
    root=lib/'out'/tool/k
    stamp=root/'run.json'
    r=read(stamp)
    assert r['key']==k and r['method']==tool and r['inputs']==b['inputs']
    assert r['files']=={z.name:signature(z)for z in root.glob('*.pdf')}
    if tool in ('cloner','align')and r['ok']:assert r['child']=='1.26.7'
    data={}
    for label,f in variants(tool):
        path_=root/(f+'.pdf')
        result=dict(run=signature(stamp),seconds=r['duration'],pdf=r['files'].get(path_.name))
        data[label]=result
        stage=r.get('cases',{}).get(f,{})
        if 'items'in stage:result.update(selected=stage['items'],offered=r['n'])
        if 'flags'in r:result['flags']=r['flags']
        if not r['ok']or stage.get('error'):
            result.update(status='failed',error=r.get('error',r.get('later','writer')))
        elif not path_.is_file():result.update(status='empty')
        else:
            with fitz.open(path_)as new:
                result.update(status='ok',readerRepair=new.is_repaired,**score(container,new,b))
        if result['status']=='empty'and tool.startswith('pf'):assert stage.get('items')==0
    return data
def grade(partial=False):
    plan=freeze()
    table=targets()
    rows={}
    for key,inputs in sorted(plan['tasks'].items()):
        k,phase=key.split('-')
        b=table[k][phase]
        files=path(k,phase)
        assert [signature(f)for f in files]==inputs==b['inputs']
        dest=lib/'scores'/(key+'.json')
        options=[t for t in methods if (lib/'out'/t/key/'run.json').exists()]
        if not partial:assert options==methods
        if not options:continue
        if dest.exists():
            report=read(dest)
            assert report['id']==key
            for t in methods:
                assert report['results'][t]['run']==signature(lib/'out'/t/key/'run.json')
        else:
            with fitz.open(files[0])as old,fitz.open(files[1])as new:
                truth=prepare(old,new,b,phase)
                results={}
                for t in options:results.update(score_pair(truth,key,b,phase,t))
                report=dict(id=key,results=results,original=truth.stat['all'],n=b['n'],keep=b['keep'],drop=b['drop'],double=b['double'],
                            visible=group(x for x in truth.before if x['xref']in truth.visual),inputs=inputs)
            if options==methods:pin(dest,report)
        rows[key]=report
        print('readback',key,len(options),report['n'],flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    body=dict(reg=signature(lib/'register.json'),rows=rows)
    if partial:(lib/'peek.json').write_text(json.dumps(body),encoding='utf8')
    else:
        assert set(rows)==set(plan['tasks'])
        print('signed totals',len(rows),pin(lib/'public.json',body))
    for phase in phases:
        a=Counter()
        for key,rep in rows.items():
            if not key.endswith('-'+phase):continue
            a['known']+=sum(rep['keep'].values())
            for t,item in rep['results'].items():
                if item['status']=='failed':a['failed-'+t]+=1
                for v in ('full','place','read','double'):
                    a[t+'-'+v]+=sum(item.get(v,{}).values())
        print(phase,dict(a))
if __name__=='__main__':grade('preview'in sys.argv)
