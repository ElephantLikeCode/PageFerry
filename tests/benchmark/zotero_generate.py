"""Generated annotations use the unmodified document worker, not hand-built dictionaries."""
from pathlib import Path
import fitz,subprocess,sys,json,hashlib,os
base=Path(__file__).resolve().parent
def checksummed(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def blank(doc,marker):
    page=doc.new_page(width=612,height=792)
    page.insert_text((58,115),'Reading notes / '+marker,fontsize=23)
    page.insert_text((58,146),'This page was added after editing. Please compare the following sections.',fontsize=10)
def create(dest,start,pages):
    dest.mkdir(parents=True,exist_ok=True)
    labels=[]
    alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
    def ident(n):
        return ''.join(alphabet[(n//32**i)%32]for i in range(7,-1,-1))
    stems='Allotment Bridge Channel Dunes Estuary Farmland Grove Hillside Inlet Junction Knoll Lighthouse Moorland Narrows Observatory Prairie Quarry Reservoir Shelter Trail Underpass Valley Waterfall Yard'.split()
    with fitz.open()as doc:
        for p in range(pages):
            line=start+p
            a=stems[(line*5+1)%len(stems)];b=stems[(line*11+3)%len(stems)]
            page=doc.new_page(width=612,height=792)
            page.insert_text((54,70),'Field notebook  /  '+a+' '+str(line),fontsize=20,fontname='hebo')
            page.insert_text((54,99),f'Station {line*73}  |  {b}  |  Ground survey {line*19+17}',fontsize=12)
            for j in range(8):
                cand=stems[(line*7+j)%len(stems)]
                suffix=stems[(line+10*j)%len(stems)]
                word=f'{cand} series {line*41+j*13:04} at {suffix}'
                sentence=f'Line {j+1:02} from {a}.  {word}.  Level {line*3+j}.  Follow up near {b}.'
                y=140+j*39
                page.insert_text((54,y),sentence,fontsize=10)
                if j in [0,1,3,5]:
                    box,=page.search_for(word)
                    labels.append(('highlight' if j!=1 else'underline',dict(pageIndex=p,rects=[[box.x0,792-box.y1,box.x1,792-box.y0]])))
            page.draw_rect((54,462,552,598),color=(0.22,0.29,0.40),width=.8)
            page.insert_text((71,490),f'Observation plots for site {b} on transect {line}.',fontsize=10)
            for j in range(9):
                h=(j*line*71+137)%63
                page.draw_rect((80+j*31,577-h,99+j*31,577),width=.3,fill=(.49,.78,.67))
                page.insert_text((81+j*31,591),str(h),fontsize=7)
            page.insert_text((77,702),f'Download {line} and {a} worksheet for {b} in the station log.',fontsize=12)
            page.insert_text((490,740),'Record '+str(line),fontsize=11)
            labels.extend([('note',dict(pageIndex=p,rects=[[484,500,506,522]])),
                ('image',dict(pageIndex=p,rects=[[74,199,390,291]])),
                ('ink',dict(pageIndex=p,paths=[[406,231,426,205,456,249,475,251,506,260]],width=2)),
                ('text',dict(pageIndex=p,rects=[[64,115,288,153]],rotation=0,fontSize=12))])
        doc.save(dest/'base.pdf',no_new_id=True,deflate=True)
        for scenario in ['cover','inset','reverse','evidence']:
            with fitz.open()as target:
                blank(target,'Overview')
                order=list(range(pages))
                if scenario=='reverse':order=order[::-1]
                if scenario=='evidence':
                    order=[i for i in order if i%3!=0]+[i for i in order if i%3==1]
                for j,i in enumerate(order):
                    if scenario=='inset':
                        new=target.new_page(width=612,height=792)
                        new.show_pdf_page((fitz.Rect(45,63,555,723)),doc,i,keep_proportion=False)
                    else:target.insert_pdf(doc,from_page=i,to_page=i,links=False,annots=False)
                target.save(dest/(scenario+'.pdf'),no_new_id=True,deflate=True)
    entries=[]
    for ix,(kind,pos)in enumerate(labels):
        n=start*8+ix
        id_=ident(n+147271283237) if ix%8 else 'ALPHA'+''.join(chr(65+(n//26**p)%26) for p in range(2,-1,-1))
        authors=['林悦','Reader B','Zoë Alvarez','Mei 📌','', 'A. Chen','Jean-Pierre','Li (team)']
        author=authors[(ix+ix//8)%len(authors)]
        tags=[['method','待复核'],[],['Revisit','v1 → v2'],['é','读书会','🌿'],['Question'],['diagram'],['手绘'],[]][(ix+ix//8)%8]
        entries.append(dict(type=kind,id=id_,authorName=author,color=['#ffd400','#2ea8e5','#e56eee'][n%3],
            comment=f'Field observation {n}'if kind=='text'else f'Site {n} / '+['水位','check this value','évidence','📌 field'][ix%4],
            tags=tags,dateModified='2025-11-15T11:25:18.000Z',position=pos))
    assert len(set(k['id']for k in entries))==len(labels)
    (dest/'input.json').write_text(json.dumps(entries),encoding='utf8')
    subprocess.run(['node','--import','./local/round05/zotero-module/scripts/pdfjs-setup.js',base/'zotero_io.mjs','make',dest],check=True,timeout=150)
if __name__=='__main__':
    create(base/sys.argv[1],int(sys.argv[2]),int(sys.argv[3]))
