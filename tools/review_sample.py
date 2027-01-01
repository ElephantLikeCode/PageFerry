"""A fictional manuscript, two public reviews and quoted reviewer text. All artwork and text are original."""
from pathlib import Path
import fitz,hashlib
EXAMPLES=Path(__file__).resolve().parents[1]/'examples'
INK=(.08,.16,.19);TEAL=(.05,.32,.33);GRAY=(.32,.38,.38);RUST=(.57,.23,.12)
MARKS={
 'evening waiting time':('周苓','图注里写 18 min，标明是晚高峰。',(1,.84,.31)),
 'passengers on foot':('G. Ong','Specify the denominator.',(.48,.85,.80)),
 'weekday and weekend services':('徐叶','周六单独列一行，不要并入周五。',(.53,.8,.97)),
 'ticket validation':('周苓','查一下方法段起算点的定义。',(1,.84,.31)),
 'a late bus connection':('G. Ong','Address this in the discussion.',(.48,.85,.80)),
 'the last departure':('徐叶','这条留在审稿原文上。',(.53,.8,.97))}
def draw(fresh):
    d=fitz.open()
    n=0
    def txt(s,x,y,size=13,face='tiro',color=INK):
        assert x+fitz.get_text_length(s,fontname=face,fontsize=size)<565,s
        p.insert_text((x,y),s,fontsize=size,fontname=face,color=color)
    def line(y):p.draw_line((52,y),(534,y),color=(.67,.7,.71),width=.65)
    def page(label):
        nonlocal n
        n+=1
        pg=d.new_page(width=589,height=776)
        pg.insert_text((52,42),'QUAY     /     FIELD NOTES     +     03',fontname='hebo',fontsize=9,color=TEAL)
        pg.insert_text((401,42),label,fontname='helv',fontsize=9,color=GRAY)
        pg.insert_text((520,42),str(n).zfill(2),fontname='hebo',fontsize=10,color=INK)
        pg.draw_line((52,58),(534,58),color=INK,width=.8)
        pg.draw_line((52,710),(534,710),color=(.67,.7,.71),width=.65)
        pg.insert_text((52,730),'PageFerry    /    Fictional paper and peer review for a local exercise.',fontsize=10,fontname='tiit',color=GRAY)
        return pg
    def paragraph(lines,y,face='tiro'):
        for i,s in enumerate(lines):txt(s,68,y+i*22,14,face)
    def reviews(inside):
        off=55 if inside else 0
        for i,(a,b)in enumerate([
          ('weekday and weekend services','ticket validation'),
          ('a late bus connection','the last departure')]):
            y=175+i*222+off
            txt('Reviewer #'+str(i+1)+' (Public Review):',68,y,15,'tibo',TEAL if not inside else GRAY)
            body=(['Please report weekday and weekend services separately.',
                   'I cannot tell whether the clock starts at ticket validation or at boarding.',
                   'The second definition would exclude most of the time spent at the quay.']
                  if not i else
                  ['The weather is described carefully. Could a late bus connection',
                   'explain the queue before the third crossing? I would also separate',
                   'the last departure from the main analysis.'])
            paragraph(body,y+33)
            if inside:
                txt('Reply',68,y+120,11,'hebo',RUST)
                txt('We added a table and clarified the start of each observation.' if not i else
                    'We now mark bus arrivals and report the final crossing separately.',105,y+120,13,'tiit')
            line(y+158)
    p=page('Revision B' if fresh else'Initial draft')
    txt('Evenings at North Quay',52,115,31)
    txt('Field methods   /   Crossing time and the queue',53,145,15,'tiit',TEAL)
    txt('01     Observation',53,222,15,'tibo',TEAL)
    paragraph(['The mean evening waiting time was '+('12'if fresh else'18')+' min, measured from arrival.',
               'Observers recorded the number of passengers on foot at the gate.',
               'We excluded people with bicycles from this count.'],257)
    txt('02     Sampling',53,409,15,'tibo',TEAL)
    paragraph(['Each observation covered four consecutive crossings. The regional',
               'bus arrived shortly before the third crossing on each field day.',
               'Heavy rain interrupted one of the Friday observations.'],444)
    p=page('Public review')
    txt('Peer review',52,113,29)
    reviews(False)
    if fresh:
        p=page('Response letter')
        txt('Author response:',52,113,28,'tibo')
        paragraph(['We have revised our methods. The original comments are quoted below.'],153)
        reviews(True)
    else:
        for term,(name,note,color)in MARKS.items():
            regions=[(pg.number,rect) for pg in d for rect in pg.search_for(term,quads=True)]
            assert len(regions)==1
            k,q=regions[0];pg=d[k];a=pg.add_highlight_annot(q)
            a.set_info(title=name,content=note)
            a.set_colors(stroke=color);a.set_opacity(.63);a.update()
    data=d.tobytes(garbage=4,deflate=True,no_new_id=True);d.close()
    return data
if __name__=='__main__':
    for v in ('old','new'):
        out=EXAMPLES/('reviewers-'+v+'.pdf');data=draw(v=='new')
        out.write_bytes(data)
        print(v,hashlib.sha256(data).hexdigest(),len(data))
