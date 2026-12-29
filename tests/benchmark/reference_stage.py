"""Anchor reviewer-linked sentences in authentic v1 and v2 PDFs.
No matcher output, diffs, annotations or document prose go into the registry.
Only the independent PDF and article positions enter the gold files.
"""
from gold import Book,DATA,compact,read,sha,at,boxes
from reader_marks import old_copy,write_pair
import reference_set as refs
from pathlib import Path
from collections import Counter
import fitz,sys,json,re,gc
assert DATA==refs.BOOK and DATA.name=='references'
def unique(nodes,text):
    phrase=compact(text)
    if not phrase:return False
    return sum(1 if (i:=t.find(phrase))>=0 and t.find(phrase,i+1)<0 else 2 if i>=0 else 0 for t in nodes)==1
def clean(doc):
    new=fitz.open()
    new.insert_pdf(doc,links=False,widgets=False,annots=False)
    new.set_metadata({})
    return new
def footer(doc):
    for pg in doc:
        if pg.number==0:continue
        body=''.join(pg.get_text().lower().split())
        if 'reviewerreport'in body and ('openpeerreview'in body or 'doi.org/10.5256/'in body or 'reviewerexpertise:'in body):return pg.number
        if 'openpeerreview'in body and 'openpeerreview' in body[:200] and ('currentpeerreviewstatus'in body or 'version1'in body):return pg.number
    return len(doc)
def locate(doc,text,stop):
    if not compact(text):return 'empty'
    found=doc.anchor(text)
    if isinstance(found,str):return found
    if found['page']>=stop:return 'supplement'
    if not doc.check(found):return 'geometry'
    return found
def build(plan,label,mapping,z,downloads,write):
    pid=plan['id']
    a,b=[downloads[label+'_'+str(v)] for v in [1,2]]
    if a['status']!='ok'or b['status']!='ok':return dict(state='unavailable',links=plan['n'])
    if a['sha256']==b['sha256']:return dict(state='identical',links=plan['n'])
    x,y=[DATA/'raw'/(label+'_'+str(v)+'.pdf')for v in [1,2]]
    assert sha(x)==a['sha256'] and sha(y)==b['sha256']
    versions=[refs.article(z,pid,i)for i in (1,2)]
    bodies=[[compact(t['content']) for t in v['nodes']if t['ntype']!='ref']for v in versions]
    nodes={n['ix']:n for n in versions[0]['nodes']+versions[0]['span_nodes']}
    with fitz.open(x)as left,fitz.open(y)as right:
        if not len(left)or not len(right)or left.needs_pass or right.needs_pass:
            return dict(state='unreadable',links=plan['n'])
        checks=[]
        for doc,doi in zip([left,right],plan['doi']):
            intro=compact(''.join(doc[i].get_text()for i in range(min(len(doc),3)))).lower()
            checks.append([doi.lower() in intro,'version'+str(len(checks)+1) in intro])
        if not all(any(row)for row in checks):
            return dict(state='version_unverified',checks=checks,links=plan['n'])
        with clean(left)as c,clean(right)as d:
            A=Book(c)
            lim=footer(c)
            reject=Counter();flow=Counter()
            labels=[];seen=set()
            for key,text in sorted(mapping.items()):
                record=nodes[key]
                assert record['content']==text or compact(record['content'])==compact(text)
                if not unique(bodies[0],text):
                    reject['source_xml_ambiguous']+=1;continue
                hit=locate(A,text,lim)
                if isinstance(hit,str):
                    reject['source_'+hit]+=1;continue
                slot=(hit['page'],hit['begin'],len(hit['pts']))
                if slot in seen:reject['same_position']+=1;continue
                seen.add(slot)
                kind=nodes.get(record.get('src_ix'),record)['ntype']
                labels.append((slot,dict(source=hit['page'],before=hit['pts'],stratum=kind),text))
            labels.sort(key=lambda row:row[0])
            assert sum(reject.values())+len(labels)==plan['n']
            marks=[(it,[r.quad for r in boxes(A.text[it['source']],it['before'])])for _,it,_ in labels]
            assert all(m[1] for m in marks)
            before=old_copy(left,marks)if marks else None
            after=d.tobytes(garbage=3,deflate=True,no_new_id=True)
            del A
            with fitz.open(stream=after,filetype='pdf')as target:
                B=Book(target)
                end=footer(target)
                values=[]
                for _,it,text in labels:
                    hit=locate(B,text,end)if unique(bodies[1],text)else'changed_or_repeated'
                    if isinstance(hit,str):
                        flow[hit]+=1
                        values.append(dict(**it,kind='unknown',page=None,after=[],literal=False))
                    else:
                        flow['confirmed']+=1
                        values.append(dict(**it,kind='retained',page=hit['page'],after=hit['pts'],literal=True,witness=['xml','print']))
                del B
            state=dict(state='staged'if labels else'no_mark',checks=checks,links=plan['n'],drawn=len(labels),reject=dict(reject),target=dict(flow),
                pages=[len(c),len(d)],end=[lim,end])
            if labels and write:
                meta=dict(personal=False,group='paper',idx=label,reject=dict(reject),origin=[a['sha256'],b['sha256']])
                state['lock']=write_pair(label,meta,'reviews',before,after,values,flow)
            return state
def main(partial):
    plan=refs.register();links=refs.quotes()
    ds=read(DATA/'receipts.json')
    registered=DATA/'order.json'
    if not partial:assert len(ds)==134
    (DATA/'pairs').mkdir(exist_ok=True)
    catalog={}
    with refs.content()as z:
        for label,meta in plan.items():
            if partial and not all(label+'_'+v in ds for v in ['1','2']):continue
            stage=DATA/'stages';stage.mkdir(exist_ok=True)
            f=stage/(label+'.json')
            if f.is_file():
                row=read(f)
                if 'lock'in row:assert row['lock']==sha(DATA/'pairs'/label/'lock.json')
            else:
                try:row=build(meta,label,links[meta['id']],z,ds,not partial)
                except (fitz.FileDataError,fitz.EmptyFileError):
                    row=dict(state='unreadable',links=meta['n'])
                if not partial:refs.store(f,row)
            catalog[label]=row
            print(label,row['state'],row.get('drawn',0),row.get('target',{}).get('confirmed',0),flush=True)
            gc.collect();fitz.TOOLS.store_shrink(95)
    print('sources',len(catalog),Counter(t['state']for t in catalog.values()))
    print('links',sum(t['links']for t in catalog.values()),'drawn',sum(t.get('drawn',0)for t in catalog.values()),
          'reject',sum((Counter(x.get('reject',{}))for x in catalog.values()),Counter()),'targets',sum((Counter(x.get('target',{}))for x in catalog.values()),Counter()),flush=True)
    if not partial:
        assert len(catalog)==67
        refs.store(DATA/'inputs.json',dict(original=sha(registered),copies=sha(DATA/'receipts.json'),method=sha(Path(__file__)),
                  helpers={k:sha(refs.BASE/k)for k in ('gold.py','reader_marks.py','reference_set.py','reference_pull.py')},files=catalog))
if __name__=='__main__':main('--check'in sys.argv)
