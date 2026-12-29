"""Check dense and sparse classic xrefs and compressed input documents."""
from pathlib import Path
import fitz
import re
import sys

base=Path('qa/xref')
base.mkdir(exist_ok=True,parents=True)
quote="Conservation work continues in the new archive."
def generate():
    doc=fitz.open()
    p=doc.new_page(width=540,height=440)
    p.insert_text((30,70),"An unambiguous heading for this reference",fontsize=12)
    p.insert_text((30,95),quote,fontsize=14)
    p.insert_text((30,120),"All twelve glass plates are visible in the adjoining gallery.",fontsize=12)
    p.insert_text((30,150),"The words xref and startxref are just text here.",fontsize=10)
    doc.set_metadata({"title":"Index check","subject":"trailer startxref 0 %%EOF"})
    doc.save(base/'regular.pdf')
    a=p.add_highlight_annot(p.search_for(quote)[0])
    a.set_info(title="Test editor",content="Review the gallery notes")
    a.update()
    doc.save(base/'marked.pdf')
    doc.close()
    # Real object streams create holes in a full rewrite.
    with fitz.open(base/'regular.pdf')as pdf:
        pdf.save(base/'compressed.pdf',use_objstms=1,deflate=True)
    data=(base/'regular.pdf').read_bytes()
    start=int(data.rsplit(b'startxref',1)[1].strip().splitlines()[0])
    tab,tail=data[start:].split(b'trailer',1)
    lines=tab.splitlines()
    n=int(lines[1].split()[1])
    assert len(lines)>=n+2
    def entries(count):
        return b'0000000000 65535 f \n'*count
    for jump,name in [(27,'gap'),(3059,'far')]:
        extra=b'%d 3 obj\n<< /Type /Test /Probe (preserved) >>\nendobj\n'%jump
        header=data[:start]+extra
        table=b'xref\n0 %d\n'%(jump+1)
        table+=b''.join(r+b'\n'if len(r)==19 else r+b' \n'for r in lines[2:n+2])
        assert all(len(row)==19 for row in table.splitlines()[2:])
        table+=entries(jump-n)+b'%010d 00003 n \n'%start
        partly=re.sub(rb'/Size\s+\d+',b'/Size %d /Test %d 3 R'%(jump+1,jump),tail,count=1)
        out=header+table+b'trailer'+re.sub(rb'startxref\s+\d+',b'startxref\n%d'%len(header),partly)
        (base/(name+'.pdf')).write_bytes(out)

def check_table(raw):
    pos=int(raw.rsplit(b'startxref',1)[1].strip().splitlines()[0])
    assert raw[pos:pos+7]==b'xref\n0 '
    text,tail=raw[pos:].split(b'\ntrailer\n',1)
    data=text.splitlines()
    n=int(re.search(rb'/Size\s+(\d+)',tail)[1])
    assert int(data[1].split()[1])==n==len(data)-2
    missing=0
    for j,row in enumerate(data[2:]):
        assert re.fullmatch(rb'\d{10} \d{5} [nf] ',row)
        if row[17:18]==b'f':
            assert row==b'0000000000 65535 f '
            missing+=1
        else:
            i=int(row[:10]);g=int(row[11:16])
            assert raw.startswith(b'%d %d obj\n'%(j,g),i)
    return n,missing-1
def check():
    for kind in ('regular','gap','far','compressed'):
        new=base/(kind+'-out.pdf')
        raw=new.read_bytes()
        n,gaps=check_table(raw)
        if kind=='regular':assert not gaps
        if kind in ['gap','far']:
            assert gaps>=(15 if kind=='gap'else 3000)
            assert b' 3 obj\n' in raw
        fitz.TOOLS.mupdf_warnings(reset=True)
        with fitz.open(new)as doc,fitz.open(base/'regular.pdf')as original:
            assert not doc.is_repaired
            assert len(doc)==len(original)==1 and doc.metadata['title']=='Index check'
            assert doc[0].read_contents()==original[0].read_contents()
            page=doc[0]
            a,=list(page.annots())
            assert a.info['content']=='Review the gallery notes'and a.info['title']=='Test editor'
            assert quote in page.get_text(clip=a.rect)
            assert not fitz.TOOLS.mupdf_warnings(reset=True)
            a.set_info(content='Revised after transfer');a.update()
            clean=doc.tobytes(garbage=1,deflate=True)
        with fitz.open(stream=clean,filetype='pdf')as doc:
            assert not doc.is_repaired
            page=doc[0]
            assert next(page.annots()).info['content']=='Revised after transfer'
        assert not fitz.TOOLS.mupdf_warnings(reset=True)
        print(kind,n,gaps,'free entries checked, edited and reopened')
if __name__=='__main__':
    if 'check'in sys.argv:check()
    else:generate()
