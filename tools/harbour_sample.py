"""Two fictional one-page reports for the ordinary file import route.
The charts and all annotation text are original and contain no user data.
"""
from pathlib import Path
import fitz,hashlib,re
ROOT=Path(__file__).resolve().parents[1]
INK=(.075,.118,.15)
TEAL=(.08,.35,.36)
SOFT=(.32,.37,.40)
GREY=(.65,.70,.69)
BROWN=(.62,.26,.11)
def make(fresh=False):
    doc=fitz.open()
    p=doc.new_page(width=550,height=732)
    def type_at(x,y,s,size=12,color=INK,font='china-s'):
        # Latin numerals in the CJK base font are full-width on many readers.
        # Use ordinary proportional digits, retaining the searchable text layer.
        if font=='china-s' and re.search('[0-9]',s):
            for part in re.findall('[0-9% ]+|[^0-9% ]+',s):
                ascii_run=part.isascii()
                face='helv' if ascii_run else font
                p.insert_text((x,y),part,fontsize=size,color=color,fontname=face)
                x+=fitz.get_text_length(part,fontname=face,fontsize=size)
        else:
            p.insert_text((x,y),s,fontsize=size,color=color,fontname=font)
    def rule(a,b,c,d,color=GREY,w=.4):
        p.draw_line((a,b),(c,d),color=color,width=w)
    def caption(x,y,text,size=9,color=TEAL):
        type_at(x,y,text,size,color,'hebo')
    def label(y,index,title):
        type_at(42,y,index,12,TEAL,'tibo')
        type_at(68,y,title,14,TEAL)
    wait='12'if fresh else'18'
    share='78'if fresh else'72'
    caption(42,39,'HARBOUR RECORDS    /    03',9)
    type_at(410,39,'修订稿' if fresh else'观测初稿',10,SOFT)
    caption(493,39,'01',10,SOFT)
    rule(42,50,508,50,INK,.9)
    type_at(41,95,'北岸渡口的晚高峰',26)
    type_at(43,119,'周五傍晚观测札记',12,SOFT)
    type_at(310,118,'North Quay  /  Field note',13,TEAL,'tiit')
    label(166,'01','从到站到登船')
    type_at(68,192,'傍晚的第一班船离岸后，栈桥上仍有旅客排队。')
    type_at(68,214,'晚高峰的平均候船时间为 '+wait+' 分钟，按到站时刻计算。')
    type_at(68,236,'每半小时取一次样，末班船不计入观测。')
    # Four bins, chosen so the arithmetic average agrees with the text.
    values=[10,14,16,8] if fresh else [14,22,24,12]
    caption(69,275,'FIG. 1',8)
    type_at(107,275,'各时段的平均等候时间（分钟）',10,SOFT)
    for n in [0,10,20]:
        y=393-3.5*n
        type_at(73 if n else 78,y+3,str(n),9,SOFT,'helv')
        rule(93,y,482,y)
    for i,v in enumerate(values):
        x=128+96*i
        y=393-3.5*v
        fill=TEAL if v<max(values)else BROWN
        p.draw_rect((x,y,x+39,392.5),color=None,fill=fill)
        type_at(x+13,y-5,str(v),10,INK,'hebo')
        type_at(x+8,410,['17:00','17:30','18:00','18:30'][i],9,SOFT,'helv')
    label(460,'02','纸质问卷')
    type_at(68,486,'工作人员在候船区发放问卷，每位乘客只领取一份。')
    type_at(68,508,'北岸的问卷回收率为 '+share+'%，统计在当晚结束。')
    label(557,'03','统计范围')
    type_at(68,583,'客流统计只包含步行登船的旅客。')
    type_at(68,605,'自行车和货物在另一张表中记录。')
    rule(42,672,508,672)
    type_at(42,693,'页渡校样练习，文中数据均为虚构。',9,SOFT)
    type_at(363,693,'PageFerry  /  Field series',10,SOFT,'tiit')
    if not fresh:
        for term,note in [('平均候船时间','引用 18 分钟，注明是晚高峰。'),
                          ('问卷回收率','图注中写 72%，只统计北岸。'),
                          ('步行登船的旅客','在方法部分交代统计口径。')]:
            boxes=p.search_for(term,quads=True)
            assert len(boxes)==1
            a=p.add_highlight_annot(boxes[0])
            a.set_info(title='林澄',content=note)
            a.set_colors(stroke=(1,.84,.27))
            a.set_opacity(.61)
            a.update()
    assert all(x[2]<535 for x in p.get_text('words'))
    data=doc.tobytes(deflate=True,garbage=4,no_new_id=True)
    doc.close()
    return data
if __name__=='__main__':
    for fresh,key in [(False,'old'),(True,'new')]:
        data=make(fresh)
        (ROOT/'examples'/('harbour-'+key+'.pdf')).write_bytes(data)
        print(key,hashlib.sha256(data).hexdigest(),len(data))
