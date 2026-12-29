"""Read manual two-highlight choices separately from a single position.
The frozen extractor counted recommended and single-position transfers.
The optional split has its own parts. It is never recommended by this tool.
"""
from run import *
from zotero_engine import position_data
from grade import lines, points_in
from margin_source import stream,parse_old
def rerun(m,folder,files,sig,before):
    script='zotero_engine.mjs'if m=='margin11'else'proposals.mjs'
    src=(Path(__file__).parent/script).read_text(encoding='utf8')
    old='positions:p.candidates.map(c=>c.position)'
    assert src.count(old)==1
    copy=folder/script
    copy.write_text(src.replace(old,old+',parts:p.candidates.map(c=>c.split?.parts.map(s=>s.position)??null)'),encoding='utf8')
    saved=folder/'parts.json'
    if m=='margin11':
        data=position_data(files[0],sig)
        command=['node','--experimental-strip-types',copy,LAB/'src',*files,'-',saved]
    else:
        data={'input_sha256':sig}
        for name,f in zip(['old','new'],files):
            with fitz.open(f)as doc:
                pages=[stream(p)for p in doc]
                data[name]=pages
                if name=='old':data['annotations']=[z for p,pg in zip(doc,pages)for z in parse_old(p,pg)]
        command=['node','--experimental-strip-types',copy,LAB/'src/margin/src/analysis.ts']
    out=subprocess.run(command,capture_output=True,input=json.dumps(data,ensure_ascii=True).encode('utf8'),timeout=360)
    if out.returncode:raise SystemExit(out.stderr.decode('utf8',errors='replace')[-400:])
    if m=='margin':save(saved,json.loads(out.stdout.decode('utf8')))
    row,=read(saved)
    positions=row.pop('parts')
    assert row==before and positions[0] and len(positions[0])==2
    assert [sha(f)for f in files]==sig
    return positions[0]
def compare(g):
    rev={}
    for d,files,sigs in available(g):
        for m in ('margin','margin11'):
            out=DATA/'outputs'/m/d.name
            rec=read(out/'run.json')
            assert rec['input_sha256']==sigs and rec['ok']
            assert sha(out/'positions.json')==rec['out']['positions.json']
            orig,=read(out/'positions.json')
            if 'confirm the two highlights' not in orig.get('reason',''):continue
            assert orig['recommended']is None and orig['positions']==[None]
            dest=DATA/'manual-split'/d.name/m
            dest.mkdir(parents=True,exist_ok=True)
            parts=rerun(m,dest,files,sigs,orig)
            assert sha(d/'truth.json')==read(d/'lock.json')['gold']
            (key,truth),=read(d/'truth.json').items()
            assert key==orig['key']
            expected={(truth['page'],i,j)for i,j in truth['after']}|{(truth['tail']['page'],i,j)for i,j in truth['tail']['pts']}
            found=[]
            with fitz.open(files[1])as doc:
                for part in parts:
                    assert not part.get('nextPageRects')
                    p=part['pageIndex']; page=doc[p]
                    boxes=[fitz.Rect(x)*page.transformation_matrix for x in part['rects']]
                    found.extend((p,i,j)for i,j in points_in(lines(page),boxes))
            pts=set(found)
            rev[m+'/'+d.name]=dict(exact=pts==expected and len(pts)==len(found),missing=len(expected-pts),extra=len(pts-expected),f=round(2*len(pts&expected)/(len(pts)+len(expected)),4))
    print(g,rev,flush=True)
    return rev
if __name__=='__main__':
    save(DATA/'split-options.json',{s:compare(s)for s in ('qacross','crosspaper','confirmcross')})
