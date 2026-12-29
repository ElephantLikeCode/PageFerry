"""Classify selected text with the source only. Retain no words or glyphs."""
from guide_cn_fetch import *
from acl_stage import flat_at,lines,fitz,Counter
from pathlib import Path

def run():
    initial=base/'combined.json'
    assert sha(initial)=='dec377c77902d6bf58fa98e00b468f58f12bdd7c1cddec12d5d6d54120c269d0'
    mapping={}
    for tag,v in sorted(read(initial)['books'].items()):
        if v['status']!='ok':continue
        d=base/'pairs'/tag
        assert sha(d/'truth.json')==v['truth'] and sha(d/'old.pdf')==v['input'][0]
        labels=read(d/'truth.json')
        with fitz.open(d/'old.pdf') as a:
            pages=[lines(p)for p in a]
        for i,k in labels.items():
            region=pages[k['source']]
            token=''.join(region[y][1][x][0]for y,x in k['before'])
            script=bool(re.search('[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\U00020000-\U0002fa1f\U00030000-\U000323af]',token))
            if k['stratum']=='han':assert script
            mapping[tag+'/'+i]=int(script)
    assert len(mapping)==2175
    print(Counter(mapping.values()),pin(base/'comparison/han.json',dict(code=sha(Path(__file__)),source=sha(initial),hasHan=mapping)))
if __name__=='__main__':run()
