"""Deterministic test of annotations on scaled pages. No downloaded files."""
import hashlib,sys,json
from pathlib import Path
from collections import Counter
import fitz
D=Path(__file__).resolve().parent
W,H=416,560
def subjects():
    for k in ['ink','pin','highlight','paper']:
        for m in ['cover','inset','offset']:
            yield k,m,'regular'
    for k in ['ink','pin','paper']:
        for m in ['changed','figure','gone','move','twice','source-twice','hidden','obscure','sentence','touch','raster','mask']:
            yield k,m,'reject'
    for k in ['ink','pin','highlight','paper']:
        for m in ['group','quarter','existing','locked','small','tall','blank-top','no-touch','near','reply','view','priority']:
            yield k,m,'inspect'

def digest(data):return hashlib.sha256(data).hexdigest()
def put(p,v):
    raw=v if isinstance(v,bytes)else(json.dumps(v,sort_keys=True,ensure_ascii=True,separators=(',',':'))+'\n').encode()
    assert not p.is_symlink()
    if p.exists():assert p.read_bytes()==raw,p.name
    else:
        with p.open('xb')as f:f.write(raw)
    return digest(raw)
def read(p):return json.loads(p.read_bytes())
def raw(doc):return doc.tobytes(garbage=3,deflate=True,no_new_id=True)
def sheet(d):return d.new_page(width=W,height=H)
def draw(d,m,o=False):
    p=sheet(d);label='West'if m=='sentence'else'East'
    lines=[
        'Marsh station 37  /  '+label+' branch  /  winter  /  2018-2024',
        'Beneath the shallow channel, a gate separates the water',
        'from the lower platform. The marks below refer to the',
        'measured heights at the first and the last observation.',
        'Circles record the position of the sluice. Triangles',
        'denote a temporary bypass. A dashed line is a late reading.']
    for i,t in enumerate(lines):
        p.insert_text((36,42+16*i),t,fontname='helv',fontsize=10,color=(.1,.12,.15))
    if m=='group':d.xref_set_key(p.xref,'Group','<</Type/Group/S/Transparency/CS/DeviceRGB/I true>>')
    # The drawing has no selectable text.
    x=88 if m!='move'else 213
    if m!='gone':
        if m=='figure':p.draw_polyline([(x-20,200),(x+20,200),(x,167),(x-20,200)],color=(.1,.5,.4),width=2)
        else:p.draw_circle((x,186),17,color=(.1,.5,.4),width=2,fill=(.82,.87,.9))
    if m=='raster' or o:
        pix=fitz.Pixmap(fitz.csRGB,fitz.IRect(0,0,48,32),0)
        pix.clear_with(180)
        if m=='raster':pix.set_rect(fitz.IRect(8,5,40,30),(230,160,90))
        p.insert_image(fitz.Rect(70,173,106,197),pixmap=pix)
    if m=='changed':p.draw_line((68,166),(109,208),width=3,color=(1,0,0))
    if m=='touch':p.draw_rect((95,178,95.8,179),color=None,fill=(0,0,0))
    for i in range(5):
        p.draw_line((48,246+29*i),(349-i*7,246+29*i),color=(.09,.11,.13),width=.7)
    p.insert_text((36,474),'Compare these readings with the diagram in Appendix II.',fontname='helv',fontsize=11)
    if m=='near':p.insert_text((36,501),'A similar profile.',fontsize=9)
    if m=='mask':p.draw_rect((55,150,120,218),color=None,fill=(1,1,1))
    return p

def mark(p,k,m):
    kind={'ink':'Ink','pin':'Text','highlight':'Highlight','paper':'Highlight'}[k]
    if k=='ink':
        a=p.add_ink_annot([[(56,166),(71,178),(104,200),(116,179)],[(92,210),(115,189)]])
        a.set_border(width=1.3)
        a.set_colors(stroke=(.73,.07,.16))
    elif k=='pin':a=p.add_text_annot((79,177),'')
    elif k=='paper':a=p.add_highlight_annot(fitz.Rect(69,171,107,197))
    else:a=p.add_highlight_annot([p.search_for(t,quads=True)[0]for t in ('channel, a gate separates the water','from the lower platform.')])
    a.set_info(title='Field test',content='Control '+kind)
    a.update()
    if m=='hidden':a.set_flags(2|4)
    if m=='locked':a.set_flags(4|128|512)
    if m=='reply':
        r=p.add_text_annot((205,204),'Reply to original')
        r.set_info(title='Second reader')
        r.set_irt_xref(a.xref)
        r.update()
    return a
def layout(m):
    k,x,y=.875,26,35
    if m=='offset':k,x,y=.75,21,90
    if m=='small':k,x,y=.45,120,85
    return k,x,y
def generate(k,m):
    with fitz.open()as a,fitz.open()as base,fitz.open()as b:
        if m=='source-twice':draw(a,'standard')
        page=draw(a,'group'if m=='group'else'standard',m=='raster')
        mark(page,k,m)
        sheet(b).insert_text((63,48),'Revised diagrams, issue 2',fontsize=14)
        n=0 if m=='obscure'else 2 if m in ['twice','near']else 1
        for j in range(n):
            mode=m if m!='near'or j==1 else'standard'
            draw(base,mode)
        for i in range(n):
            if m=='cover':b.insert_pdf(base,from_page=i,to_page=i)
            else:
                q=sheet(b);f,x,y=layout(m)
                q.show_pdf_page((fitz.Rect(x,y,x+f*W,y+f*H+(20 if m=='tall'else 0))),base,i,keep_proportion=m!='tall')
            q=b[-1]
            if m=='quarter':q.set_rotation(90)
            if m=='existing':
                note=q.add_text_annot((171,340),'Already here')
                note.set_info(title='Existing reader');note.update()
            if m=='view':q.set_cropbox(fitz.Rect(20,90,390,475))
            if m=='priority':b.xref_set_key(q.xref,'AA','<< >>')
            if m=='no-touch':q.draw_rect((33,32,36,37),fill=(.5,.6,.1))
            if m=='blank-top':q.draw_rect((79,179,105,205),color=None,fill=(1,1,1))
        return raw(a),raw(b)
def jobs(out):
    folder=out/'input'
    folder.mkdir(parents=True,exist_ok=True)
    records={}
    for kind,mode,group in subjects():
        name=kind+'-'+mode
        left,right=generate(kind,mode)
        pairs=[put(folder/(name+'-'+tag+'.pdf'),data)for tag,data in [('before',left),('target',right)]]
        records[name]=dict(kind=kind,change=mode,group=group,source=pairs)
    code=['physical_controls.py','physical_controls.mjs','physical.md']
    tag=put(out/'conditions.json',dict(pairs=records,scripts={k:digest((D/k).read_bytes())for k in code},
        image=dict(base='2f10c71660a7b17fc52650dc92df78cb9b7c2ef76f60a4535833bce2f074ebcc',
        form='75be9182e97f32cacc52537fbce39ac2c28bbc1d2cd27f1c7eed5d4cd68466c5')))
    print(len(records),tag)

def flags(d):
    return [digest(p.get_pixmap(matrix=fitz.Matrix(1.375,1.375),annots=False).samples)for p in d]
def rows(d):
    result=[]
    for i,p in enumerate(d):
        for a in p.annots():
            result.append(dict(page=i,kind=a.type[1],name=a.info['title'],message=a.info['content'],
                box=list(a.rect),pts=a.vertices,reply=bool(a.irt_xref)))
    return result
def judge(src,tgt,path,mode,kind,group):
    with fitz.open(src)as a,fitz.open(tgt)as b,fitz.open(path)as d:
        first=rows(a)[0]
        same=flags(b)==flags(d)
        existed=rows(b)
        allrows=rows(d)
        now=[r for r in allrows if r not in existed]
        old=[r for r in existed if r in allrows]
        result=dict(repair=d.is_repaired,layers=same,old=len(old)==len(existed),new=len(now),
            fromPage=all(r['page']==1 for r in now),body=len(now)==1 and
             all(first[z]==now[0][z]for z in ['kind','name','message','reply']))
        if group!='regular'or len(now)!=1:return result
        f,x,y=layout(mode)if mode!='cover'else(1,0,0)
        second=now[0]
        def flat(a):
            if kind=='pin':return a['box']
            if kind=='ink':return [v for run in a['pts']for dot in run for v in dot]
            return [v for pt in a['pts']for v in pt]
        if second['kind']==first['kind']:
            s,t=flat(first),flat(second)
            if s and len(s)==len(t):
                residual=[v*f+[x,y][i%2]-t[i]for i,v in enumerate(s)]
                e=max(map(abs,residual))
                result.update(delta=round(e,6))
                if kind=='pin':
                    result.update(center=round(max(abs(residual[i]+residual[i+2])/2 for i in range(2)),6))
        return result
def score(out):
    main=read(out/'conditions.json')
    signed={}
    for build in ('base','form'):
        record=out/(build+'.json')
        proof=read(record)
        assert proof['image']==main['image'][build]
        assert proof['conditions']==digest((out/'conditions.json').read_bytes())
        assert set(proof['rows'])==set(main['pairs'])
        cells={}
        for key,control in main['pairs'].items():
            inputs=[out/'input'/(key+'-'+k+'.pdf') for k in ('before','target')]
            assert [digest(p.read_bytes())for p in inputs]==control['source']
            v=proof['rows'][key]
            saved=out/build/(key+'.pdf')
            assert saved.is_file()==bool(v['pdf'])
            s={**v}
            if saved.is_file():
                assert digest(saved.read_bytes())==v['pdf']
                s['check']=judge(*inputs,saved,control['change'],control['kind'],control['group'])
            cells[key]=s
        signed[build]=dict(proof=digest(record.read_bytes()),rows=cells)
        print(build,Counter((r['group'],bool(cells[k]['pdf']))for k,r in main['pairs'].items()))
        for key,z in cells.items():
            if (z.get('error')or(main['pairs'][key]['group']=='reject'and z['pdf'])):
                print('inspect',key,z.get('error'),z['bits'])
    print(put(out/'checked.json',dict(conditions=digest((out/'conditions.json').read_bytes()),outputs=signed)))
if __name__=='__main__':
    mode,folder=sys.argv[1:]
    assert mode in ('jobs','score')
    globals()[mode](Path(folder))
