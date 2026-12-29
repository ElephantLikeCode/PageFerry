"""Matched follow-up on the previous panel plus four new controlled arms."""
from zotero_input import *
from print_generate import create
fresh=base/'print-holdout'
new=fresh/'inputs'
def build_new():
    if not(new/'old.pdf').exists():create(new,739,12)
    assert checksummed(stage/'old.pdf')!=checksummed(new/'old.pdf')
    command([new/'old.pdf'])
    assert checksummed(new/'old.pdf.z.json')==checksummed(new/'old-import.json')
    jobs={}
    for key in ('cover','reverse','inset','evidence'):
        x,y=new/'old.pdf',new/(key+'.pdf')
        z=load(new/'old.pdf.z.json')
        with fitz.open(x)as d,fitz.open(y)as b:
            assert len(z['raw'])==len(z['items'])==96==sum(1 for page in d for mark in page.annots()or[])
            assert not any(p.first_annot for p in b)
        jobs[key]=dict(inputs=[checksummed(x),checksummed(y)],source=x.name,target=y.name,n=96,
           imported=96,original=96,family='synthetic',auto=32 if key=='evidence'else 96,reader=checksummed(new/'old.pdf.z.json'))
    print('input manifest',pin(fresh/'inputs.json',dict(files={},arms=jobs,generator=checksummed(base/'print_generate.py'),io=checksummed(base/'zotero_io.mjs'))),flush=True)
if __name__=='__main__':build_new()
