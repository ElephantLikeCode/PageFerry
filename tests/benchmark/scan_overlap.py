"""Secondary page and bounding-box scores. No claim of exact character overlap.
The strict scan ledger remains unchanged. Target means the definite page.
"""
from run import *
from pathlib import Path
from collections import defaultdict
import csv,math
def rectangle(points):
    if not points or len(points)%8 or not all(math.isfinite(v)for v in points):return fitz.Rect()
    return fitz.Rect(min(points[::2]),min(points[1::2]),max(points[::2]),max(points[1::2]))
def area(b):return max(0,b.width)*max(0,b.height)
def iou(a,b):
    x,y=rectangle(a),rectangle(b)
    # Do not convert to a native float32 Rect for intersection.
    # A coincident endpoint rounded outwards could make IoU exceed one.
    w=max(0.,min(x.x1,y.x1)-max(x.x0,y.x0))
    h=max(0.,min(x.y1,y.y1)-max(x.y0,y.y0))
    sx=max(0.,x.x1-x.x0)*max(0.,x.y1-x.y0)
    sy=max(0.,y.x1-y.x0)*max(0.,y.y1-y.y0)
    core=w*h
    both=sx+sy-core
    return min(1.,core/both) if both>0 else 0
def run_overlap():
    # Same primary identifiers as scan_score.rows. Only unique IDs with
    # a single output object can earn page and loose-bounds credit.
    spec=read(DATA/'before.json')
    folder=DATA/'ledger'
    proof=read(folder/'verified.json')
    assert proof['complete']and proof['plan']==sha(DATA/'before.json')
    assert proof['rows']==sha(folder/'results.csv')
    assert proof['tables']==sha(folder/'tables.json')
    assert proof['runs']==sha(folder/'runs.json')
    table=read(folder/'tables.json')
    runs=read(folder/'runs.json')
    grouped=defaultdict(dict)
    with (folder/'results.csv').open(encoding='utf8',newline='')as io:
        for item in csv.DictReader(io):
            pair,code=item['id'].split('/')
            grouped[item['method'],pair][code]=item
    assert sum(len(v)for v in grouped.values())==proof['n']
    tallies={};values=[]
    for group in spec['groups']:
        tallies[group]={}
        for tool in spec['methods']:
            stat=Counter()
            for d,_,_ in available(group):
                entries=grouped[tool,d.name]
                truth=read(d/'truth.json')
                assert set(truth)==set(entries)
                assert sha(d/'truth.json')==read(d/'lock.json')['goal']
                f=DATA/'outputs'/tool/d.name
                case=read(f/'run.json')
                assert sha(f/'run.json')==runs[group][tool][d.name]['record']
                decoded=defaultdict(list)
                path=f/'raw.pdf'
                if path.is_file():
                    assert sha(path)==case['out']['raw.pdf']
                    with fitz.open(path)as doc:
                        for page in doc:
                            for mark in page.annots():
                                ids=set(re.findall(r'case-[0-9]{4}',mark.info.get('content','')))
                                if len(ids)!=1:continue
                                pts=[float(x)for pt in mark.vertices for x in pt]if mark.type[1]=='Highlight'and mark.vertices else[]
                                decoded[next(iter(ids))].append((page.number,pts))
                for k,item in entries.items():
                    hits=decoded[k];answer=truth[k]
                    assert len(hits)==int(item['copies'])
                    if answer['page']is None:continue
                    loc=len(hits)==1 and hits[0][0]==answer['page']
                    ratio=iou(answer.get('coords',answer['rect']),hits[0][1])if loc else 0.0
                    good=int(item['exact'])
                    if good:assert loc and ratio>=.90
                    stat.update(n=1,page=int(loc),area=int(ratio>=.50),exact=good)
                    values.append([group,tool,item['id'],int(loc),round(ratio,7),int(ratio>=.50),good])
            assert stat['exact']==table[group][tool]['exact']and stat['n']==table[group][tool]['positive']
            tallies[group][tool]=dict(stat)
            print(group,tool,*[stat[k]for k in ['n','page','area','exact']],flush=True)
    with (folder/'area.csv').open('w',encoding='utf8',newline='')as io:
        out=csv.writer(io,lineterminator='\n')
        out.writerow(['group','method','id','page','box_iou','area50','exact'])
        out.writerows(values)
    save(folder/'area.json',dict(proof=sha(folder/'verified.json'),source=sha(Path(__file__)),rows=sha(folder/'area.csv'),n=len(values),tables=tallies))
if __name__=='__main__':run_overlap()
