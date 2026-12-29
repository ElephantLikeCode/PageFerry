"""Independent visible-layer study. No native annotations required. Public input only."""
from posted import *
def freeze():
    people=register()
    assert sha((base/'plan.json').read_bytes())=='70315f572f15aa9915b11fbbf8a11d7d6e33993a21eb1f0156dbbdb776b9d93e'
    pilot={}
    for p in people:
        if int(p['id'][-2:])<4:
            k=p['id']
            obs=read(dest/k/'annotated.json')
            assert obs['marks']=={}
            pilot[k]=sha((dest/k/'annotated.json').read_bytes())
    fixed(base/'second.json',dict(plan=sha((r/'underlay.txt').read_bytes()),pilot=pilot,code=sha(Path(__file__).read_bytes()),
       source=sha((base/'plan.json').read_bytes()),script=sha((r/'posted.py').read_bytes())))
    print('second',sha((base/'second.json').read_bytes()),flush=True)
    return people
def version(x):
    k=x['id'];meta=dest/k/'annotated.json'
    if not meta.is_file():return
    obs=read(meta)
    if 'parse'in obs or not obs.get('sha256'):return
    with fitz.open(dest/k/'annotated.pdf')as d:
        text=''.join(d[0].get_text().split())
        keys=sorted(set(re.findall(r'arXiv:(\d{4}\.\d{4,5}v[1-9][0-9]?)\b',text,re.I)))
        cid=x['arxiv'].split('v')[0]
        matches=[k for k in keys if k.split('v')[0]==cid]
        if len(matches)==1:return matches[0]
        return x['arxiv']
def run(which,args):
    people=freeze()
    assert which in ['lock','base','more','alt']
    if which=='lock':return
    if which in ['base','more']:
        chosen=[p for p in people if (int(p['id'][-2:])<4)==(which=='base')]
        if which=='more':
            for p in chosen:
                fetch(p,'annotated')
        for p in chosen:
            candidate=version(p)
            if not candidate:continue
            target=dict(p,arxiv=candidate)
            print(p['id'],'reference',candidate,flush=True)
            fetch(target,'cited')
    if which=='alt':
        for p in people:
            if p['id']not in args:continue
            old=dest/p['id']/'cited.json'
            assert old.is_file()and (read(old).get('error')or read(old).get('parse'))
            fetch(dict(p,arxiv=version(p)),'current')
if __name__=='__main__':run(sys.argv[1],sys.argv[2:])
