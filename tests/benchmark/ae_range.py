"""Exercise the page-range transfer function in Annotations Everywhere.
Run from a PageFerry checkout after loading the already-reviewed source
blobs into local/round05/extras. This is a guided geometry control,
not a claim of automatic attachment migration or PDF export.
"""
from run import *
from collections import Counter,defaultdict
from pathlib import Path
from grade import lines,rects,points_in,annotation_key,evaluate
import csv,json,hashlib,sys
root=Path(__file__).resolve().parent
work=DATA/'extras'
sources={'src/pdf/annotation-batch.ts':'012fa9e655e27af2ced1a16a01d8e5efa597f55a',
         'src/pdf/annotation-types.ts':'f0e3733810aaf9a8e83da796e8250ca976460734',
         'LICENSE':'0992cc1dbdb378953b8a3d8085e04fdb6d76c94c'}
def original(path):
    file=work/('ae-'+Path(path).name)
    raw=file.read_bytes().replace(b'\r\n',b'\n')
    for blob in [raw,raw.rstrip(b'\n'),raw.rstrip(b'\n')+b'\n']:
        if hashlib.sha1(b'blob '+str(len(blob)).encode()+b'\x00'+blob).hexdigest()==sources[path]:
            return blob.decode('utf8')
    raise ValueError('Upstream mismatch: '+path)
def prepare():
    name='Heptazero/annotations-everywhere'
    record=read(work/'annotations-everywhere.json')
    assert record['repo']==name and record['root']=='77b2d3620b5026ade90f008e2e94e887324e2565'
    assert all(record['files'][k][1]==v for k,v in sources.items())
    assert 'MIT License'in original('LICENSE')
    full=original('src/pdf/annotation-batch.ts')
    types=original('src/pdf/annotation-types.ts')
    start=full.index('export type AnnotationTransferMode')
    ident=types[types.index('export function makeAnnotationId('):].split('\n}',1)[0]+'\n}\n'
    # Node strips annotations. Every runtime function is unmodified. No
    # Obsidian UI or private vault state is loaded. Keep license locally.
    ts=work/'mapped.ts'
    ts.write_text('/*\n'+original('LICENSE')+'\n*/\n'+ident+full[start:],encoding='utf8',newline='\n')
    return dict(repository=name,tree=record['root'],git_blobs=sources,engine=sha(ts),host=sha(root/'map_ranges.mjs'),grade=sha(Path(__file__)))
def load(lab):
    home=DATA/lab
    assert lab in ('scans','press','final50')
    paper=lab=='final50'
    if paper:chosen=read(home/'registration.json')['books']
    else:chosen={k:v['lock']for k,v in read(home/'ready.json')['inputs'].items()}
    def dimensions(doc):
        return [dict(width=p.cropbox.width,height=p.cropbox.height,rotation=p.rotation)for p in doc]
    items={}
    for label,digest in sorted(chosen.items()):
        folder=home/'pairs'/label
        both=folder/'old.pdf',folder/'new.pdf'
        state=read(folder/'lock.json')
        assert sha(folder/'lock.json')==digest and state.get('personal') is False
        assert state['input_sha256']==[sha(f)for f in both]
        assert state['gold'if paper else'goal']==sha(folder/'truth.json')
        key=read(folder/'truth.json')
        support=defaultdict(Counter)
        with fitz.open(both[0])as a,fitz.open(both[1])as b:
            left,right=dimensions(a),dimensions(b)
            marks={}
            for p in a:
                for m in p.annots():
                    if m.type[1]!='Highlight':continue
                    k=annotation_key(m.info['content'])
                    assert k and k not in marks
                    old=key[k]
                    assert p.number==old['source' if paper else'src']
                    h=left[p.number]['height']
                    boxes=[[l,h-t,x,h-y]for l,y,x,t in rects(m)]
                    assert boxes and all(x[0]<x[2]and x[1]<x[3]for x in boxes)
                    if old['page']is not None:support[p.number+1][old['page']+1]+=1
                    marks[k]=dict(page=p.number+1,boxes=boxes)
            assert set(marks)==set(key)
            # Supply correct destination pages, never reference rectangles.
            # For the one-map pass, use the modal target page per source.
            # In the stronger pass split batches by correct target page.
            plan={p:max(c,key=lambda x:(c[x],-x))for p,c in support.items()}
            ranges=[]
            for p,t in sorted(plan.items()):
                if ranges and p==ranges[-1]['sourceTo']+1 and t==ranges[-1]['targetFrom']+p-ranges[-1]['sourceFrom']:
                    ranges[-1]['sourceTo']=p
                else:ranges.append(dict(sourceFrom=p,sourceTo=p,targetFrom=t))
            jobs=[]
            for k,m in marks.items():
                t=key[k]['page']
                if t is not None:
                    jobs.append(dict(id=k,**m,destination=t+1))
            items[label]=dict(lock=digest,group='paper'if paper else state['split'],a=left,b=right,jobs=jobs,manual=ranges,n=len(key))
    return items
def score(lab,plans,answers,rows):
    assert set(plans)==set(answers)
    paper=lab=='final50';tables=defaultdict(Counter)
    for label,ex in plans.items():
        folder=DATA/lab/'pairs'/label
        truth=read(folder/'truth.json')
        name=ex['group']
        with fitz.open(folder/'new.pdf')as doc:
            for trial in ['ranges','per_record']:
                tally=tables[name+'-'+trial]
                out=answers[label][trial]
                assert set(out)=={k for k,v in truth.items()if v['page']is not None}
                tally['files']+=1
                tally['rangeRows']+=len(ex['manual']) if trial=='ranges' else len(ex['jobs'])
                cache={}
                for k,g in truth.items():
                    if g['page']is None:
                        tally['screenedOut']+=1;continue
                    tally['eligible']+=1
                    result=out[k]
                    code='unsupported'
                    if result:
                        n=result['page']-1
                        height=ex['b'][n]['height']
                        boxes=[fitz.Rect(x,height-t,r,height-y)for x,y,r,t in result['boxes']]
                        if n!=g['page']:code='otherPage'
                        elif paper:
                            if not n in cache:cache[n]=lines(doc[n])
                            val=evaluate('external',g,(n,points_in(cache[n],boxes)),'manual')
                            code=val['result']
                            if val['near']:tally['near']+=1
                        else:
                            assert len(boxes)==1
                            rect=[v for p in fitz.Rect(boxes[0]).quad for v in p]
                            code='exact' if len(rect)==len(g['rect']) and max(abs(x-y)for x,y in zip(rect,g['rect']))<=.1 else 'range'
                    tally[code]+=1
                    rows.append([name,label+'/'+k,trial,g['page']+1,result['page'] if result else'',code])
    return {k:dict(x)for k,x in tables.items()}
def main():
    assert DATA==root
    here=work/'ranges';here.mkdir(exist_ok=True)
    facts=prepare()
    sets={x:load(x)for x in ('scans','press','final50')}
    inp=here/'requests.json';save(inp,sets)
    facts['inputs']=sha(inp)
    facts['locks']={g:{k:v['lock']for k,v in items.items()}for g,items in sets.items()}
    stamp=here/'registration.json'
    if stamp.exists():assert read(stamp)==facts
    else:save(stamp,facts)
    path=here/'answers.json'
    subprocess.run(['node','--experimental-strip-types',root/'map_ranges.mjs',inp,path],check=True)
    answers=read(path)
    cases=[];tables={}
    for g,data in sets.items():
        result=score(g,data,answers[g],cases)
        assert not set(tables)&set(result)
        tables.update(result)
    with (here/'positions.csv').open('w',encoding='utf8',newline='')as f:
        t=csv.writer(f,lineterminator='\n')
        t.writerow('group id trial assignedPage placedPage outcome'.split());t.writerows(cases)
    save(here/'tables.json',tables)
    save(here/'checked.json',dict(records=len(cases),outputs=sha(path),plan=sha(stamp),cases=sha(here/'positions.csv'),report=sha(here/'tables.json')))
    for g,d in tables.items():
        if g.endswith('-ranges')or g.startswith('paper'):print(g,d)
if __name__=='__main__':main()
