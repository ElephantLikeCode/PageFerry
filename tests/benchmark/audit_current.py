"""Re-open the same output files against a supplementary key. No reruns.
The original labels, output hashes, and method records stay unchanged."""
from reader_audit import seal
from hypo_score import decode
from grade import *
from ledger_full import metric,dump_details
from tempfile import TemporaryDirectory
import shutil,gc
default='pf058 pf059 gamma cloner fixed align exactmap maforn margin margin11 zotero pdfanno'.split()
def score(names,partial=False):
    from discussion import paths
    saved=sha(paths('reader-audit.json'))
    answer=seal()
    assert sha(paths('reader-audit.json'))==saved
    destination=DATA/'audit-ledger'
    destination.mkdir(exist_ok=True)
    chosen=defaultdict(list);locks={};issues={}
    for d,files,sigs in available('reviews'):
        refs=read(d/'truth.json')
        assert sha(d/'truth.json')==read(d/'lock.json')['gold']
        assert all(refs[k]['kind']=='unknown'for k in answer[d.name])
        assert d.name in answer
        selected=answer[d.name]
        refs.update(selected)
        with fitz.open(files[1])as dest,TemporaryDirectory(dir=destination)as tmp:
            # Stage a new grading key with the same source file; grade_one
            # reads the immutable original destination and output files.
            w=Path(tmp)/d.name
            w.mkdir()
            shutil.copyfile(files[0],w/'old.pdf')
            assert sha(w/'old.pdf')==sigs[0]
            dump(w/'truth.json',refs)
            meta=read(d/'lock.json')
            meta.update(first=meta['gold'],gold=sha(w/'truth.json'))
            dump(w/'lock.json',meta)
            cache={}
            # Only score the immutable coordinates. No relocation is rerun.
            source=DATA/'selector'/(d.name+'.json')
            plan=read(DATA/'selector/final/records.json')
            assert sha(source)==plan[d.name]
            locks['selector/'+d.name]=sha(source)
            fixture=read(source)
            assert fixture['inputs']==sigs
            for x in fixture['items']:
                k=x['id']
                if k not in selected:continue
                t=x['method'];ref=selected[k]
                found=x.get('result')
                loc=decode(dest,cache,found['index'],x.get('quad'))if found else None
                flag=x['dropped']
                row=evaluate(t,ref,loc,flag,body=False,failed=flag=='error')
                yes=ref['page']is not None;exact=row['result']=='exact'
                row.update(id=d.name+'/'+k,pair=d.name,kind=ref['kind'],kind2=ref['stratum'],positive=yes,evidence='selector',
                           readback=False,placed=bool(loc),mismatch=yes and bool(loc)and not exact,exact=exact,no_geom=bool(found and not loc))
                if row['no_geom']:row['result']='no_geometry'
                if ref['kind']=='audit_open':
                    row['truth']='unverified'
                    if row['result']=='unsafe':row['result']='placed_unknown'
                chosen[t].append(row)
            for label in names:
                f=DATA/'outputs'/label/d.name/'run.json'
                if not f.exists():
                    if partial:continue
                    raise ValueError(label+'/'+d.name)
                locks[label+'/'+d.name]=sha(f)
                run=read(f)
                if label.startswith('pf')and run.get('ok'):
                    code={'pf058':'release-test.html','pf059':'test59.html','pf062':'test62.html','pf063':'test63.html','pf065':'test65.html','pf066':'test66.html','pf068':'test68.html'}[label]
                    assert run.get('qa')==sha(DATA/code)
                data=grade_one(w,label,dest,cache)
                if any(data['issues'].values()):issues[label+'/'+d.name]=data['issues']
                geom={}
                if label=='pdfanno'and run.get('ok'):
                    for x in read(f.parent/'positions.json')['results']:
                        k=annotation_key(x['old_anchor'].get('note')or'')
                        value=x.get('new_anchor')
                        if not value or k not in selected:continue
                        rr=selected[k];p=rr['page']
                        if p is not None and p not in cache:cache[p]=lines(dest[p])
                        same_=(p is not None and p==value.get('page_index')and compact(value.get('matched_text')or'')==compact(at(cache[p],rr['after'])))
                        geom[k]=dict(no_geom=not bool(value.get('quads')),page_text=same_)
                for z in data['rows']:
                    k=z['id'].split('/')[1]
                    if k not in selected:continue
                    if z['pred']and label=='pdfanno':z.update(geom[k])
                    z.update(exact=z['result']=='exact',placed=bool(z['pred'])and not z.get('no_geom',False),
                             kind2=selected[k]['stratum'],evidence='context')
                    z['mismatch']=z['positive']and z['placed']and not z['exact']
                    if z['kind']=='audit_open':
                        z['truth']='unverified'
                        if z['result']=='unsafe':z['result']='placed_unknown'
                    if z['placed']and z['positive']:assert z['exact']==(z['truth']==z['pred'])
                    chosen[z['method']].append(z)
        print('graded',d.name,len(selected),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    counts={};sets=[]
    for name,rows in chosen.items():
        if partial and len(rows)!=166:continue
        assert len(rows)==len(set(t['id']for t in rows))==166
        pos=metric([z for z in rows if z['positive']])
        same=metric([z for z in rows if z['kind']=='audit_same'])
        revised=metric([z for z in rows if z['kind']=='audit_revised'])
        assert same['n']==31 and revised['n']==78
        def extra(kind):
            f=[z for z in rows if z['kind']=='audit_'+kind]
            return dict(total=len(f),placed=sum(x['placed']for x in f),fail=sum(x['result']=='failed'for x in f),noGeom=sum(x.get('no_geom',False)for x in f))
        counts[name]=dict(scored=pos,same=same,revised=revised,removed=extra('removed'),unknown=extra('open'))
        sets.append(('audit',name,rows))
        print(name,*(s[k]for s in (same,revised)for k in ('exact','miss','fail','meanF')),extra('removed')['placed'],extra('open')['placed'],flush=True)
    sub=destination/('preview'if partial else'complete')
    sub.mkdir(exist_ok=True)
    dump(sub/'tables.json',counts)
    dump(sub/'verified.json',dict(source=saved,run=locks,checks=issues))
    dump_details(sub/'results.csv',sets)
if __name__=='__main__':score(sys.argv[1].split(',')if len(sys.argv)>1 and not sys.argv[1].startswith('--')else default,'--partial'in sys.argv)
