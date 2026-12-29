"""Prepare public hold-out references. Never starts a tested tool."""
from reserve import *
def copy(name,contents):
    save_checked(d/name,contents.encode('utf8'))
def prepare():
    prep();inspect()
    (d/'pairs').mkdir(exist_ok=True)
    sizes=load(d/'open-review/attachments.json')
    assert len(sizes)==25
    inventory=(base/'native_inventory.py').read_text(encoding='utf8')
    copy('native_inventory.py',inventory.replace('assert len(data)==31','assert len(data)==25'))
    clean=(base/'clean_pairs.py').read_text(encoding='utf8')
    # No second copy of a previously invalid normalization. This new
    # sample always uses deletion of rich fields, never /RC null.
    left=clean.index('            unclean=DATA/')
    right=clean.index('            total.update(',left)
    copy('clean_pairs.py',clean[:left]+clean[right:])
    copy('native_pairs.py',(base/'native_pairs.py').read_text(encoding='utf8'))
    count=sum(1 for a in sizes.values()if (sum(a['objects'].values())+a['replies'])and not a.get('duplicate'))
    objects=sum(sum(a['objects'].values())+a['replies']for a in sizes.values()if not a.get('duplicate'))
    score=(base/'native_score.py').read_text(encoding='utf8')
    score=score.replace('and len(rows)==1172',f'and len(rows)=={objects}').replace('assert n==19',f'assert n=={count}')
    copy('native_score.py',score)
    source=(base/'clean_guided.mjs').read_text(encoding='utf8')
    copy('clean_guided.mjs',source.replace('{length:19}',f'{{length:{count}}}'))
    copy('by_page.js',(base/'by_page.js').read_text(encoding='utf8'))
    print('public files',count,objects)
def seal():
    work=d/'open-review'
    rows=load(work/'measures.json')
    cases=load(work/'clean-inputs.json')
    samples={}
    totals={}
    for path in sorted((d/'pairs').glob('*/lock.json')):
        meta=load(path)
        folder=path.parent
        assert not meta['personal']
        assert meta['input_sha256']==[digest((folder/f).read_bytes())for f in ['old.pdf','new.pdf']]
        if 'gold'in meta:assert meta['gold']==digest((folder/'truth.json').read_bytes())
        else:
            assert meta==cases[folder.name]
            assert meta['map']==digest((folder/'lookup.json').read_bytes())
        samples[folder.name]=digest(path.read_bytes())
        dest=totals.setdefault(meta['split'],{})
        for k,n in meta.get('control',meta['strata']).items():dest[k]=dest.get(k,0)+n
    assert len(samples)==sum(len(z['records'])for z in rows.values())+len(cases)
    files=['prospective.json','index.json','attachments.json','finals.json','measures.json','clean-inputs.json']
    rec=dict(data={p:digest((work/p).read_bytes())for p in files},locks=samples,totals=totals)
    before=work/'reserve-controls.json'
    if not before.exists():assert not list((d/'outputs').glob('*/*/run.json'))
    save_checked(before,json.dumps(rec,sort_keys=True,separators=(',',':')).encode('ascii'))
    print('seal',digest(before.read_bytes()),len(samples),totals)
if __name__=='__main__':
    prepare()
    if '--seal'in sys.argv:seal()
