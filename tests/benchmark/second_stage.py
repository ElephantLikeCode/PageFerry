"""Paired paper controls. Never use the input file as a write target."""
from copy_grade import *
import traceback,statistics
from pathlib import Path
import json,os,math,sys,re,hashlib
lib=here/'library'
def pin(path,v):
    path.parent.mkdir(parents=True,exist_ok=True)
    assert path.resolve().is_relative_to(lib.resolve())and path.resolve()==path and not path.is_symlink()
    value=v if isinstance(v,bytes)else(json.dumps(v,ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n').encode()
    if not path.exists():
        with path.open('xb')as f:f.write(value)
    assert sha(value)==signature(path)
    return sha(value)
def index():
    rows=read(lib/'received.json')
    assert rows['sample']==signature(lib/'selected.json')=='edaf62ceb0f00ce10d3cc4feced8d1ea2f5781cd568a7bd5a196ace24e5d5e5f'
    return rows['entries']
def inspect(k,item):
    if not item.get('sha256'):return dict(status=item['reason'])
    path=lib/'raw'/k/'read.pdf'
    assert not path.is_symlink()and signature(path)==item['sha256']
    data=dict(status='unread')
    try:
        with fitz.open(path)as doc:
            data.update(pages=len(doc))
            if doc.needs_pass or len(doc)==0 or len(doc)>220 or doc.is_repaired:
                return dict(data,status='size_locked_repaired')
            if doc.embfile_count() or doc.is_form_pdf or doc.get_sigflags()>0:return dict(data,status='interactive')
            for i in range(1,doc.xref_length()):
                if not doc.xref_is_stream(i):
                    v=doc.xref_object(i,compressed=True)
                    if re.search(r'/(?:JavaScript|RichMedia|Launch|EmbeddedFile|SubmitForm|FileAttachment|Sound|Movie|3D|DocTimeStamp|XFA|Sig|ByteRange)\b',v):
                        return dict(data,status='active')
            if any(max(p.rect.width,p.rect.height)>2700 or min(p.rect.width,p.rect.height)<12 for p in doc):
                return dict(data,status='outside')
            marks=scan(doc)
            data.update(n=len(marks),marked=len(set(t['page']for t in marks)),types=group(marks))
            if not marks:return dict(data,status='no_native')
            if len(marks)>2200:return dict(data,status='too_many')
            if len(set(t['xref']for t in marks))!=len(marks)or any(not t['pts']for t in marks):return dict(data,status='geometry_unavailable')
            if len(match(marks,marks,'strict',0))!=len(marks):return dict(data,status='unresolved_reply_tree')
            data['status']='ok'
    except (RuntimeError,ValueError,TypeError,IndexError,OverflowError,RecursionError)as ex:
        data.update(status=type(ex).__name__)
    return data
def inset(old,new):
    # Matrix is centered. It applies equally to normalized bottom-left
    # rectangles and unrotated top-left pen vertices.
    a=old.rect
    w,h=a.width,a.height
    if old.rotation!=0 or max(abs(v-z)for v,z in zip(a,old.mediabox))>.001 or max(abs(v-z)for v,z in zip(a,old.cropbox))>.001:
        raise ValueError('sourceGeometry')
    pg=new.new_page(width=w,height=h)
    if not old.get_contents():return
    rect=fitz.Rect(w/16,h/16,15*w/16,15*h/16)
    pg.show_pdf_page(rect,old.parent,old.number,keep_proportion=False)
def check_fit(old,new):
    import re
    a=old.rect;w,h=a.width,a.height
    assert max(abs(f-g)for f,g in zip(a,new.rect))<.001
    if not old.get_contents():
        assert not new.get_contents()
        return 0
    obj=[q for q in new.get_xobjects()if q[2]==0]
    assert len(obj)==1
    ix=obj[0][0]
    entries=new.parent.xref_get_key(ix,'Matrix')
    assert entries[0]=='array'
    mat=[float(x)for x in re.findall(r'[-+]?(?:\d+(?:\.\d*)?|\.\d+)',entries[1])]
    assert len(mat)==6 and max(abs(f-g)for f,g in zip(mat,[.875,0,0,.875,w/16,h/16]))<.001
    # Verify line-free raw glyph order and coordinates from the finished file.
    def items(p):
        text=p.get_text('rawdict',flags=fitz.TEXT_PRESERVE_LIGATURES|fitz.TEXT_PRESERVE_WHITESPACE|fitz.TEXT_INHIBIT_SPACES)
        for b in text['blocks']:
            for line in b.get('lines',[]):
                for s in line['spans']:
                    for ch in s['chars']:
                        if ch['c'].strip():yield ch['c'],*ch['origin']
    x=list(items(old));y=list(items(new))
    if len(x)!=len(y):return -1
    for (p,l,u),(q,r,d) in zip(x,y):
        if p!=q or abs(r-.875*l-w/16)>.15 or abs(d-.875*u-h/16)>.15:return -1
    return len(x)
def build(k,mode):
    src=lib/'raw'/k/'read.pdf'
    final=lib/'controls'/k/(mode+'.pdf')
    first=signature(src)
    with fitz.open(src)as old:
        a=scan(old)
        marked=sorted(set(x['page']for x in a))
        changes={p:i%3 for i,p in enumerate(marked)}
        seq=[]
        for i in range(len(old)):
            c=changes.get(i,0)if mode=='mixed'else 0
            seq.extend([i]*[1,0,2][c])
        if mode=='mixed':
            seq.sort(key=lambda p:sha(('public readers / '+k+' / '+str(p)).encode()))
        if mode!='inset':seq.insert(0,None)
        counts=Counter(seq)
        def count(n):return group(x for x in a if counts[x['page']]==n)
        with fitz.open()as new:
            for p in seq:
                if p is None:
                    page=new.new_page()
                    page.insert_text((48,92),'Reading copy',fontsize=20)
                elif mode=='inset':inset(old[p],new)
                else:new.insert_pdf(old,from_page=p,to_page=p,links=False,annots=False,widgets=False,final=1)
            payload=new.tobytes(garbage=2,deflate=True,no_new_id=True)
        verified=[];summary=[]
        with fitz.open(stream=payload,filetype='pdf')as tgt:
            assert len(tgt)==len(seq)==len({p.xref for p in tgt})and not scan(tgt)
            with stripped(old)as clean:
                for j,p in enumerate(seq):
                    if p==None:continue
                    if mode=='inset':
                        n=check_fit(clean[p],tgt[j])
                        if n<0:summary.append(p)
                        else:verified.append(n)
                    else:
                        verify_source(clean[p],tgt[j]);assert pixels(clean[p])==pixels(tgt[j])
        pin(final,payload)
        assert signature(src)==first
        return dict(status='ok',inputs=[first,signature(final)],n=len(a),seq=seq,keep=count(1),drop=count(0),double=count(2),
            glyphs=sum(verified),verified=len(verified),orderChanged=summary)
def main(step):
    assert step in ('inspect','targets')
    records={};totals=Counter();conditions=Counter()
    for k,v in sorted(index().items()):
        d=lib/'controls'/k
        if step=='inspect':
            data=inspect(k,v)
            pin(d/'seen.json',data)
            records[k]=data
            totals.update(data.get('types',{}));conditions[data['status']]+=1
        else:
            data=read(d/'seen.json')
            if data['status']!='ok':continue
            info={}
            for mode in ('cover','mixed','inset'):
                receipt=d/(mode+'.json')
                if not receipt.is_file():
                    try:q=build(k,mode)
                    except (AssertionError,RuntimeError,ValueError,TypeError,OverflowError)as e:
                        frame=traceback.extract_tb(e.__traceback__)[-1]
                        q=dict(status=type(e).__name__,at=frame.lineno)
                    pin(receipt,q)
                info[mode]=read(receipt)
                conditions[mode+'/'+info[mode]['status']]+=1
            records[k]=info
        print(k,data['status'],data.get('pages',0),data.get('n',0),flush=True)
        gc.collect();fitz.TOOLS.store_shrink(88)
    pin(lib/(step+'.json'),dict(parent=signature(lib/'received.json'),code=signature(Path(__file__)),rows=records))
    print(step,dict(conditions),dict(totals),signature(lib/(step+'.json')),flush=True)
if __name__=='__main__':main(sys.argv[1])
