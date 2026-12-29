"""Small exploratory arm with a split target. Include both pages (and any
excess locations). A half-right location never counts as an exact one."""
from grade import *

def score(d,tool,sig,doc):
    output=DATA/'outputs'/tool/d.name
    run=read(output/'run.json')
    assert sig==run['input_sha256']
    assert all(sha(output/file)==h for file,h in run['out'].items())
    assert read(d/'lock.json')['gold']==sha(d/'truth.json')
    (k,truth),=read(d/'truth.json').items()
    page,second=truth['page'],truth['tail']['page']
    wanted={(page,i,j)for i,j in truth['after']}|{(second,i,j)for i,j in truth['tail']['pts']}
    seen={}
    def record(method,boxes,tag,notes=None):
        pts=[]
        pages=[]
        for p,bb in boxes:
            pages.append(p)
            if p not in seen:seen[p]=lines(doc[p])
            pts.extend((p,i,j)for i,j in points_in(seen[p],bb))
        coords=set(pts)
        overlap=len(wanted&coords)
        f=2*overlap/max(1,len(wanted)+len(coords))
        good=coords==wanted and len(pages)==2 and len(pts)==len(coords)
        result='exact'if good else 'failed'if not run['ok']else'defer' if not boxes else 'blank' if not pts else 'miss' if not overlap else 'partial'
        return dict(id=d.name+'/'+k,method=method,result=result,tag=tag,f=round(f,4),start=page in pages,end=second in pages,
            missing=len(wanted-coords),extra=len(coords-wanted),n=len(pages),notes=notes)
    tags={}
    if not run['ok']:return [record(t,[],'failed')for t in outputs(tool) if not t.endswith('_top')or not t.startswith('pf')]
    if tool in ('margin','margin11','zotero','pdfanno'):
        pr=read(output/'positions.json')
        def rects_for(pos):
            if not pos:return []
            if tool=='pdfanno':
                return [(pos['page_index'],[fitz.Quad([q[i:i+2]for i in range(0,8,2)]).rect for q in pos['quads']])]
            page=pos['pageIndex']
            return [(index,[fitz.Rect(b)*doc[index].transformation_matrix for b in pos[key]])
                for index,key in ((page,'rects'),(page+1,'nextPageRects'))if pos.get(key)]
        if tool=='pdfanno':
            node,=pr['results']
            a=rects_for(node.get('new_anchor'))
            return [record(tool,a,node['status']),record(tool+'_plain',[] if node.get('review_required',True) else a,node['status'])]
        node,=pr
        positions=node.get('positions')or[None]
        return [record(tool,rects_for(node.get('recommended')),node['status']),record(tool+'_top',rects_for(positions[0]),node['status'])]
    tag='export'
    if tool=='gamma':tag=read(output/'flags.json')[0]['status']
    if tool.startswith('pf'):tag=read(output/'positions.json')[0]['status']
    rows=[]
    for meth in outputs(tool):
        if meth.endswith('_top'):continue
        pdf=output/('suggested.pdf' if meth.endswith('_all')else 'raw.pdf')
        boxes=[]
        notes=[]
        if pdf.is_file() and (meth!='gamma_plain'or tag=='plain'):
            with fitz.open(pdf)as after:
                assert len(doc)==len(after)
                for j,p in enumerate(after):
                    for a in p.annots():
                        note=a.info['content']
                        if meth=='maforn_plain' and note.startswith('[FUZZY'):continue
                        assert a.type[1]=='Highlight'
                        boxes.append((j,rects(a)))
                        notes.append(note==k)
        rows.append(record(meth,boxes,tag,sum(notes)))
    return rows
if __name__=='__main__':
    split=sys.argv[1]if len(sys.argv)>1 else 'qacross'
    engines=sys.argv[2].split(',')if len(sys.argv)>2 else ('pf052','pf053','gamma','cloner','fixed','maforn','margin','margin11','zotero','pdfanno')
    info=[]
    for d,fs,sig in available(split):
        with fitz.open(fs[1])as doc:
            for t in engines:
                for row in score(d,t,sig,doc):
                    print(d.name,row['method'],row['result'],row['f'],row['start'],row['end'])
                    info.append(row)
    for name in sorted(set(r['method']for r in info)):
        v=[r for r in info if r['method']==name]
        print('overall',name,dict(Counter(x['result']for x in v)),round(mean(x['f']for x in v),3))
    dump(DATA/(split+'-'+'-'.join(engines)+'.json'if len(sys.argv)>2 else split+'-summary.json'),info)
