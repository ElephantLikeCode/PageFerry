"""A cross-page proposal has no single line coordinate. Leave it unclear.
Keep the original lab register and all prediction fingerprints unmodified.
"""
import world_sight as v
from pathlib import Path
import sys
old_boxes=v.boxes
def onepage(text,pts):
    if pts==[[1000000,0]]:
        return []
    return old_boxes(text,pts)
v.boxes=onepage
if __name__=='__main__':
    cfg=v.study()
    token,shared,order,rows=cfg
    print('pinned',token,len(shared),len(order),flush=True)
    if sys.argv[1]=='stage':
        v.gather(*cfg)
        extra=[]
        for f in sorted((v.home/'coords').glob('*.json')):
            for k,loc in v.read(f)['regions'].items():
                if loc and loc[1]==[[1000000,0]]:extra.append(k)
        v.pin(v.home/'cross.json',dict(plan=token,adapter=v.sha(Path(__file__)),unavailable=extra))
        print('two pages',len(extra),flush=True)
        v.render(*cfg)
    if sys.argv[1]=='judge':v.judge(cfg,''.join(sys.argv[2:]))
