"""Native test suite for Zotero. Staging contains the working PDFs only.
The distributable manifest has fixture hashes and counts; no comments."""
from zotero_samples import files,get,fp
from zotero_generate import *
from pathlib import Path
import collections
root=base/'zotero-study'
stage=root/'inputs'
def pin(path,data):
    x=json.dumps(data,ensure_ascii=True,sort_keys=True,separators=(',',':')).encode()
    path.parent.mkdir(exist_ok=True,parents=True)
    if path.is_file():assert path.read_bytes()==x,path.name
    else:
        with path.open('xb')as f:f.write(x)
    return fp(x)
def load(p):return json.loads(p.read_bytes())
def command(files):
    subprocess.run(['node','--max-old-space-size=2440','--import','./local/round05/zotero-module/scripts/pdfjs-setup.js',base/'zotero_io.mjs','check',*files],timeout=420,check=True)
def derived():
    old=stage/'old.pdf'
    with fitz.open(old)as doc:
        for page in doc:
            for i,ann in enumerate(page.annots()or[]):
                assert ann.info['id'].startswith('Zotero-')
                which=(page.number+i)%4
                if which==0:doc.xref_set_key(ann.xref,'T',fitz.get_pdf_str('Public alias'))
                if which==1:doc.xref_set_key(ann.xref,'Zotero:AuthorName','null')
                if which==2:
                    doc.xref_set_key(ann.xref,'T',fitz.get_pdf_str('Public alias'))
                    doc.xref_set_key(ann.xref,'Zotero:AuthorName',fitz.get_pdf_str(''))
                if which==3:
                    doc.xref_set_key(ann.xref,'Zotero:Tags',fitz.get_pdf_str(json.dumps(['<svg onload=alert(1)>','高亮 / check','Field ✓'])))
        doc.save(stage/'dual.pdf',no_new_id=True,garbage=2,deflate=True)
def build():
    if not(stage/'old.pdf').exists():create(stage,541,12)
    if not (stage/'dual.pdf').exists():derived()
    entries={};inventory={}
    def join(label,x,y,count):
        entries[label]=dict(inputs=[checksummed(x),checksummed(y)],source=x.name,target=y.name,n=count)
    for i,e in enumerate(files):
        f=get(i,e,False);assert f and not f.is_symlink()
        with fitz.open(f)as doc:
            marks=collections.Counter(mark.type[1]for page in doc for mark in page.annots()or[])
            inventory[f.stem]=dict(pdf=checksummed(f),pages=len(doc),counts=marks)
            if not marks:continue
            assert not any(p.rotation for p in doc)
            x=stage/(f.stem+'-old.pdf');y=stage/(f.stem+'-cover.pdf')
            if not x.exists():x.write_bytes(f.read_bytes())
            assert checksummed(x)==checksummed(f)
            if not y.exists():
                with fitz.open()as out:
                    blank(out,'External')
                    out.insert_pdf(doc,annots=False)
                    out.save(y,no_new_id=True,garbage=2,deflate=True)
            join(f.stem,x,y,sum(marks.values()))
    assert set(entries)=={'z00','z04','z05','z06'}
    for key in ('cover','reverse','inset','evidence','dual'):
        x=stage/('dual.pdf'if key=='dual'else'old.pdf')
        y=stage/(('cover'if key=='dual'else key)+'.pdf')
        join(key,x,y,96)
    for label,r in sorted(entries.items()):
        x,y=[stage/r[q]for q in ('source','target')]
        with fitz.open(x)as d,fitz.open(y)as b:
            assert sum(1 for page in d for mark in page.annots()or[])==r['n']
            assert not any(p.first_annot for p in b)
        r['family']='external'if label.startswith('z')else 'synthetic'
        r['auto']=r['n'] if label!='evidence' else 32
    command(sorted(set(stage/r['source'] for r in entries.values())))
    for r in entries.values():
        f=stage/(r['source']+'.z.json')
        r['reader']=checksummed(f)
        data=load(f)
        r['imported']=len(data['items']);r['original']=len(data['raw'])
        if r['family']=='synthetic':assert r['original']==r['imported']==r['n']
    print('input manifest',pin(root/'inputs.json',dict(files=inventory,arms=entries,generator=checksummed(base/'zotero_generate.py'),io=checksummed(base/'zotero_io.mjs'))),flush=True)
if __name__=='__main__':build()
