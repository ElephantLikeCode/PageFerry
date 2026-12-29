"""Independent station/section readback for the handover example."""
import collections
import re
import sys
from pathlib import Path
import fitz
def pages(doc):
    return [p.get_text("text").splitlines()for p in doc]
def station(lines):
    m=re.match(r"Station (\d+) / instrument handover",lines[0])
    return int(m[1])if m else None
def selected(page,note):
    boxes=[]
    for i in range(0,len(note.vertices),4):
        boxes.append(fitz.Quad(note.vertices[i:i+4]).rect)
    text=[]
    for block in page.get_text("rawdict")["blocks"]:
        for line in block.get("lines",[]):
            for span in line["spans"]:
                for ch in span["chars"]:
                    x,y,u,v=ch["bbox"]
                    if any(fitz.Point((x+u)/2,(y+v)/2)in rect for rect in boxes):text.append(ch["c"])
    return "".join(text).strip()
def report(p,output):
    old=fitz.open(p/"examples/inbox-old.pdf")
    new=fitz.open(p/"examples/inbox-new.pdf")
    saved=fitz.open(output)
    early,later=pages(old),pages(new)
    assert len(early)==45 and len(later)==46 and later==pages(saved)
    def index(k):
        entries={}
        for n,lines in enumerate(k):
            if station(lines) is None:continue
            z=station(lines)
            number=None
            for i,item in enumerate(lines):
                header=re.fullmatch(r"([1-8])\. [A-Za-z]+",item)
                if header:number=header[1];start=i
                m=re.match(r"Record (\d+)-(\d+) belongs to the shift supervisor\.",item)
                if m and int(m[1])==z and m[2]==number:
                    sentence=" ".join(row.strip()for row in lines[start+1:i])
                    entries.setdefault((z,int(m[2])),[]).append((n,lines[start],sentence))
                    number=None
        return entries
    src=index(early);dest=index(later)
    notes={}
    for page in old:
        for item in page.annots():
            name=item.info["content"]
            n=int(name.split("-")[1])-1
            key=(n//8+100,n%8+1)
            assert int(name[5:])==n+1 and name not in notes
            assert page.number==key[0]-100 and len(src[key])==1
            text=selected(page,item)
            assert text and src[key][0][2].count(text)==1
            notes[name]=(key,text)
    assert len(notes)==360 and len(src)==360
    total=collections.Counter()
    done=set()
    for page in saved:
        for item in page.annots():
            name=item.info["content"]
            assert item.type[1]=="Highlight"
            assert name in notes and name not in done
            done.add(name)
            key,want=notes[name]
            locations=dest.get(key,[])
            got=selected(page,item)
            status="exact"
            if len(locations)!=1:status="ambiguous"
            elif locations[0][0]!=page.number:status="page"
            elif locations[0][1:]!=src[key][0][1:]:status="edited"
            elif got!=want or " ".join(page.get_text().split()).count(want)!=1:status="bounds"
            if status!="exact"and total[status]<3:
                print(status,name,key,page.number,want,got,locations)
            total[status]+=1
    for mark,(key,text) in notes.items():
        if mark in done:continue
        choices=dest.get(key,[])
        total["missing"if not choices else"duplicate"if len(choices)>1 else"change"if choices[0][1:]!=src[key][0][1:]else"held"]+=1
    print(Path(output).name,len(done),dict(total),flush=True)
    saved.close();new.close();old.close()
    return total
if __name__=="__main__":
    if not sys.argv[1:]:raise SystemExit("Give one or more output PDFs from the automatic handover demo.")
    for file in sys.argv[1:]:
        result=report(Path.cwd(),file)
        assert result==dict(exact=310,held=8,change=10,duplicate=16,missing=16),result
