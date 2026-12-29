"""Generate two original, in-app field sheets. They are not benchmark cases.
Usage: python tools/ink_demo.py [NotoSansSC-VF.ttf]. Requires PyMuPDF and fonttools.
"""
from pathlib import Path
import sys, math, io
import fitz
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
out=Path(__file__).resolve().parents[1]/'examples'
font=TTFont(sys.argv[1] if len(sys.argv)>1 else 'C:/Windows/Fonts/NotoSansSC-VF.ttf',recalcTimestamp=False)
sub=subset.Subsetter()
sub.populate(text=''.join(sorted(set(Path(__file__).read_text(encoding='utf8')+' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'))))
sub.subset(font)
if 'fvar' in font:instantiateVariableFont(font,{'wght':515},inplace=True)
buf=io.BytesIO()
font.save(buf)
raw=buf.getvalue()
def tint(s):return tuple(x/255 for x in bytes.fromhex(s))
white=tint('FFFEF8');t=tint('142F33');green=tint('27684F');grey=tint('516D66')
sun=tint('FFC142');mist=tint('DCEAD9');rule=tint('C0D1C2');pale=tint('EFF3E8')
red=tint('DB3A24');blue=tint('2154BF')
def write(p,x,y,s,size=15,c=t):
    p.insert_text((x,y),s,fontname='FieldSC',fontsize=size,color=c)
def line(p,x,y,u,v,c=rule,w=1):
    p.draw_line((x,y),(u,v),color=c,width=w)
def flight(p,x,y,r):
    for sign in (1,-1):
        p.draw_bezier((x,y),(x+sign*r*.17,y-r*.3),(x+sign*r*.54,y-r*.42),(x+sign*r,y-r*.25),color=t,width=r*.1,lineCap=1)
def panel(doc,title,label):
    p=doc.new_page(width=570,height=422)
    p.insert_font(fontname="FieldSC",fontbuffer=raw)
    p.draw_rect(p.rect,color=None,fill=white)
    write(p,35,36,'野外观察簿   /   东湾河口',13,green)
    write(p,400,36,'FIELD  NOTES     '+label,12,green)
    line(p,35,49,535,49,t,1.15)
    write(p,34,95,title,30)
    return p
base=fitz.open()
p=panel(base,'白鹭在什么时候回来？','01')
# A small original chart. Later markings are annotations, not a screenshot.
p.draw_circle((468,93),27,color=None,fill=sun)
flight(p,467,95,38);flight(p,507,72,16)
write(p,35,121,'河口北岸     /     06 月 12 日     /     多云转晴',13,grey)
for j,h in enumerate([0,4,8,12]):
    y=330-12*h;line(p,63,y,527,y,t if not j else rule,1 if not j else .6)
    write(p,35,y+4,str(h),11,grey)
for j,h in enumerate((3,5,6,11,8,4)):
    x=85+76*j
    p.draw_rect((x,330-12*h,x+41,330),color=None,fill=green if h==11 else mist)
    write(p,x+14,320-12*h,str(h),14,t)
    write(p,x-1,352,str(14+j)+' 时',12,grey)
line(p,35,371,535,371)
write(p,35,397,'每小时定点记录一次，不重复计入从岸边飞回的个体。',14)
p=panel(base,'潮水退去之后','02')
write(p,35,125,'记录方法     /     两个观察点',14,grey)
for j,(tag,body) in enumerate([
    ('01','清晨从木栈道出发，在潮线外停留十分钟，记下正在水边觅食的白鹭。'),
    ('02','等潮水退去，再沿芦苇丛回到河湾，复查原来的位置。'),
    ('03','回程时经过南侧沙洲，只记录第一次看到的个体，避免重复计数。'),
    ('04','如果两处记录的时间相同，先核对风向，再补充飞行方向和数量。')]):
    y=177+58*j;line(p,35,y-31,535,y-31)
    write(p,35,y,tag,13,green);write(p,76,y,body,14)
line(p,35,371,535,371)
write(p,35,397,'两处河岸之间是芦苇浅滩。请在原地观察，不进入滩涂。',13,grey)
p=panel(base,'巡查记录','  /  /')
write(p,35,125,'一处一页，先标地点，再记数量。',14,grey)
for j,s in enumerate(('北岸','南岸','时间','数量')):
    x=36+127*j
    write(p,x,144 if j>1 else 178,s,12 if j>1 else 16,grey if j>1 else t)
    line(p,x,198,x+104,198,green)
for k in range(6):line(p,35,239+k*29,535,239+k*29)
p=panel(base,'沿河的一天','00')
p.draw_circle((406,217),97,color=None,fill=sun)
for x,y,r in ((263,182,56),(411,155,32),(370,247,78)):flight(p,x,y,r)
for i in range(6):
    x=41+19*i;y=316+i*12
    p.draw_bezier((x,y),(240,y+20),(305,y-25),(524-i*9,y-21),color=green,width=2,lineCap=1)
write(p,35,143,'河口观鸟   /   记录表增订版',17,grey)
# Keep the already subset font to cover CJK consistently offline.
def copy(pages):
    d=fitz.open()
    for i,n in enumerate(pages):
        d.insert_pdf(base,from_page=n,to_page=n,final=i==len(pages)-1)
    return d
old=copy([0,1,2]);new=copy([3,1,0,2,2])
def save(doc,fn):
    doc.set_metadata({'title':'野外观察簿','author':'PageFerry'})
    doc.save(out/fn,garbage=4,deflate=True,no_new_id=True)
def ink(p,paths,col=red,w=3,body=''):
    m=p.add_ink_annot(paths)
    m.set_colors(stroke=col);m.set_border(width=w)
    m.set_info(title='观察员',content=body)
    m.update()
def loop(x,y,rx,ry):
    return [(x+rx*math.cos(a)+.8*math.sin(4*a),y+ry*math.sin(a)+.7*math.sin(5*a)-.10*rx*math.cos(a))
      for i in range(68)for a in [i*.099-1.7]]
p=old[0]
ink(p,[loop(332,181,25,19)],body='今天的最高点')
ink(p,[[(357,178),(370,170),(391,166),(418,165),(446,168)],[(436,161),(446,168),(435,174)]],w=2.8)
ink(p,[[(451,176),(455,154),(462,170),(471,154),(472,176)],[(477,176),(485,153),(493,176)],[(480,167),(490,167)],[(497,154),(513,175)],[(512,153),(498,176)]],w=2.7)
ink(p,[[(309,358),(326,356),(339,357),(352,355)]],blue,3.2)
ink(p,[[(371,339),(378,347),(395,330)]],blue,3.4)
ink(p,[[(40+i*3,403+1.4*math.sin(i*.6))for i in range(40)]],blue,2.1)
p=old[1]
q=[p.search_for(s,quads=True)[0]for s in ('木栈道','南侧沙洲')]
m=p.add_highlight_annot(q);m.set_info(title='观察员',content='只标两处地点，保留中间的空白。');m.update()
m=p.add_rect_annot(fitz.Rect(67,212,428,244));m.set_colors(stroke=blue);m.set_border(width=1.8);m.set_info(content='复查的位置');m.update()
p=old[2]
ink(p,[loop(51,172,26,20)],red,2.6,'北岸记录。新版第 4 页留给北岸，第 5 页留给南岸。')
ink(p,[[(300,160),(308,154),(305,184)],[(318,155),(335,155),(324,184)],[(343,161),(343,162)],[(343,175),(343,176)],loop(358,170,7,14),loop(377,170,7,14)],blue,2.5)
ink(p,[[(430,162),(439,155),(435,182)],[(445,161),(453,155),(450,182)]],blue,2.9)
ink(p,[[(477,163),(486,173),(505,150)]],red,3.1)
save(old,'ink-old.pdf')
save(new,'ink-new.pdf')
print('Example only:',sum(1 for p in old for _ in p.annots()),'objects;',len(new),'target pages')
