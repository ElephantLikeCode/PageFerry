"""An explicit publication date in a recurring heading and near misses."""
from pathlib import Path
import json,sys
import fitz
path=Path("qa/revisions")
path.mkdir(exist_ok=True,parents=True)
cases=['original','later','renumbered','department','horizontal','ordinary','alone','day','mixed','version','side','double','partial','context','changed','trim','leap','earlier','notleap','decade','longlabel','newword','case']
def create(key):
    doc=fitz.open()
    is_prev=key=='original'
    num='9801.16384'if key!='renumbered'else'9801.16385'
    cat='cs.DL'if key!='department'else'cs.IT'
    k='1'if is_prev else'2'
    title='A PREPRINT - '
    date='March 17, 2024'if is_prev else'April 23, 2024'
    date={'leap':'Feb 29, 2024','earlier':'November 27, 2023','notleap':'Feb 29, 2023',
          'decade':'Feb 24, 2039','longlabel':'May 17, 2024, amended for non-members'}.get(key,date)
    heading=title+date
    notes=0
    for j in range(7):
        p=doc.new_page(width=560,height=720)
        def line(y,s):p.insert_text((54,y),s,fontname="helv",fontsize=10,color=(0.09,.12,.14))
        if j==0:
            line(56,"A survey of paper catalogues in coastal archives")
            line(74,"An artificial exercise in layout, created for the test suite.")
            line(92,"No claim is made about the existence of these documents.")
            msg=f"arXiv:{num}v{k} [{cat}] 19 Mar 2024"
            if key!='ordinary':
                if key=='horizontal':line(176,msg)
                else:p.insert_text((163 if key=='side'else 14,442),msg,fontname='helv',fontsize=11,rotate=90)
            if key=='double':p.insert_text((25,442),msg,fontname='helv',fontsize=11,rotate=90)
            continue
        tag=heading
        if key=='alone'and j!=2:tag='Notes for the committee'
        if key=='partial'and j>3:tag='Report by the author'
        if key=='day':tag=title+"February 30, 2024"
        if key=='mixed'and j==4:tag=title+"July 12, 2024"
        if key=='version':tag="A PREPRINT - revised for visitors - "+date
        if key=='trim':tag="B PREPRINT - "+date
        line(46,tag)
        line(84,f"Section {j}. The yellow cards were filed during the winter of the first survey at bay {j}.")
        line(102,("The investigators"if key=='newword'else"The researchers")+f" inspected shelf number {j*79} under steady light and recorded its inventory.")
        line(120,("Restricted"if key=="context"else"ACCESSIBLE"if key=="case"else"Accessible")+f" cabinet {j*144} holds one complete set of paper cards.")
        q=f"Every intact slip on shelf {j*79} bears the name of the place where it was collected."
        line(138,q.replace("intact","copied")if key=='changed'else q)
        line(156,f"The first notebook for the {j*7} illustrations distinguishes these marks from binder notes.")
        line(174,"The second gives the title, year and exact position of each catalogue record.")
        line(192,"These fields were checked against two earlier indexes at the same institution.")
        line(210,"Appendix sheets are included for the sole purpose of checking this arrangement.")
        if is_prev:
            rect=p.search_for(q)[0]
            a=p.add_highlight_annot(rect)
            a.set_info(content="Remember shelf "+str(j),title="Reader")
            a.update();notes+=1
    doc.save(path/(key+'.pdf'),deflate=True,garbage=3)
    doc.close()
def grade():
    for k in ['later','leap','earlier']:
        file=path/(k+'-out.pdf')
        with fitz.open(file)as after,fitz.open(path/(file.name.replace('-out','')))as before:
            assert len(after)==len(before)
            assert sum(1 for p in after for _ in p.annots())==6
            for a,b in zip(after,before):
                assert a.read_contents()==b.read_contents()
                for x in a.annots():
                    t='Remember shelf '+str(a.number)
                    assert x.info['content']==t and x.info['title']=='Reader'
                    assert x.type[1]=='Highlight'
                    assert f"shelf {a.number*79}" in a.get_text(clip=x.rect)
    print("Exported text, coordinates, page identities, types and unchanged content programs checked")
if __name__=='__main__':
    if len(sys.argv)>1:grade()
    else:
        for k in cases:create(k)
        (path/'jobs.json').write_text(json.dumps(cases[1:]))
