"""Read original comments by exact body or /NM, preserving the original files."""
from tech_pair import *
from grade import proposal,location
from collections import defaultdict
import csv
def measure(partial=False,extra=()):
    plan=stage()
    original=get_reference()
    by_body={x['body']:i for i,x in enumerate(original)}
    by_key={x['key']:i for i,x in enumerate(original)}
    by_tag={x['tag']:i for i,x in enumerate(original)}
    assert len(by_body)==len(by_tag)==len(by_key)==5
    tables={};values=[];proofs={}
    with fitz.open(folder/'new.pdf')as clean:
        cache={}
        def identity(note,tag=''):
            if note in by_body:return by_body[note]
            if tag in by_tag:return by_tag[tag]
            options={i for body,i in by_body.items()if note.strip().endswith(body)}
            if len(options)==1:return options.pop()
            return -1
        def pdf(path):
            hits=defaultdict(list)
            if not path.is_file():return hits
            with fitz.open(path)as doc:
                assert len(doc)==len(clean)
                for p in doc:
                    for a in p.annots():
                        body=a.info.get('content')or'';uid=a.info.get('id')or''
                        i=identity(body,uid)
                        coords=a.vertices if a.type[1]=='Highlight'else[]
                        pt=location(i,clean,cache,p.number,rects(a))if coords else (p.number,[])
                        hits[i].append((pt,coords,body,uid))
            return hits
        def evaluate(label,source,hits,ok,writing=False):
            c=Counter(total=len(original));c['extra']=len(hits.get(-1,[]))
            c['write']=int(writing)
            for i,r in enumerate(original):
                opts=hits.get(i,[])
                target=r['page'];data=dict(method=label,id=i+1,source=r['source']+1,reference=target+1,destination='',status='',body='',identifier='',quad='',f1=0)
                status='held'if ok else'failed'
                if len(opts)>1:status='multiple'
                if len(opts)==1:
                    (p,indices),points,body,uid=opts[0]
                    exact=p==target and indices==r['after']
                    status='exact'if exact else 'page'if p!=target else'extent'
                    data['destination']=p+1
                    if p==target:
                        c['page']+=1
                        hit=set(map(tuple,r['after']))&set(map(tuple,indices))
                        f=2*len(hit)/(len(r['after'])+len(indices))
                        c['near']+=int(f>=.90);data['f1']=round(f,6)
                    if writing:
                        coords=r['vertices']
                        data['quad']=int(p==target and len(points)==len(coords)and all(abs(v-w)<=.1 for xy,uv in zip(coords,points)for v,w in zip(xy,uv)))
                        data['body']=int(r['body']==body)
                        data['identifier']=int(r['tag']==uid)
                        for k in ('quad','body','identifier'):c[k]+=data[k]
                c[status if status in ('exact','held','failed')else'wrong']+=1
                data['status']=status
                values.append(data)
            assert c['exact']+c['wrong']+c['held']+c['failed']==c['total']
            tables[label]=dict(c)
            print(label,*[c[k]for k in ('page','exact','near','wrong','held','failed','identifier','quad')],flush=True)
        for method in [*tools,*extra]:
            out=DATA/'outputs'/method/name
            record=out/'run.json'
            if partial and not record.is_file():continue
            run=read(record)
            assert run['input_sha256']==inputs
            for f,z in run['out'].items():assert sha(out/f)==z
            proofs[method]=dict(receipt=sha(record),ok=run['ok'],out=run['out'])
            if method in ('margin','margin11','zotero','pdfanno'):
                hits=defaultdict(list)
                if run['ok']:
                    rows=read(out/'positions.json')
                    for z in rows['results']if method=='pdfanno'else rows:
                        if method=='pdfanno':
                            idx=identity(z['old_anchor'].get('note')or'')
                            raw=z.get('new_anchor')
                            if not raw or not raw.get('quads'):continue
                        else:
                            idx=by_key.get(z['key'],-1)
                            raw=z.get('recommended')
                        pt=proposal(method,raw,clean,cache)
                        if pt:hits[idx].append((pt,None,None,None))
                evaluate(method,method,hits,run['ok']);continue
            if method in qa and run['ok']:assert run['qa']==qa[method][1]
            hits=pdf(out/'raw.pdf')
            evaluate(method,method,hits,run['ok'],True)
            if method=='gamma'or method.startswith('pf'):
                evaluate(method+'_all',method,pdf(out/'suggested.pdf'),run['ok'],True)
                if method=='gamma':
                    flags={identity(x['note']):x['status']for x in read(out/'flags.json')}if run['ok']else{}
                    evaluate('gamma_plain',method,{k:v for k,v in hits.items()if flags.get(k)=='plain'},run['ok'],True)
    dest=DATA/('preview'if partial else'ledger'if not extra else'replay')
    dest.mkdir(exist_ok=True)
    with (dest/'results.csv').open('w',encoding='ascii',newline='')as f:
        writer=csv.DictWriter(f,values[0].keys(),lineterminator='\n')
        writer.writeheader();writer.writerows(values)
    save(dest/'tables.json',tables)
    save(dest/'verified.json',dict(plan=sha(DATA/'before.json'),source=sha(Path(__file__)),complete=not partial,n=len(values),cases=proofs,
       tables=sha(dest/'tables.json'),rows=sha(dest/'results.csv')))
if __name__=='__main__':measure('--partial'in sys.argv)
