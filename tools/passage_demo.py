"""Original two-page example, independent of evaluation data.
Usage: python tools/passage_demo.py [NotoSansSC-VF.ttf]
Requires PyMuPDF + fonttools. OFL subset included in the PDFs.
"""
from pathlib import Path
import sys, io, math
import fitz
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
root=Path(__file__).resolve().parents[1]/'examples'
face=TTFont(sys.argv[1] if len(sys.argv)>1 else 'C:/Windows/Fonts/NotoSansSC-VF.ttf',recalcTimestamp=False)
subset0=subset.Subsetter()
subset0.populate(text=''.join(sorted(set(Path(__file__).read_text(encoding='utf8')+' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'))))
subset0.subset(face)
if 'fvar' in face: instantiateVariableFont(face,{'wght':475},inplace=True)
buf=io.BytesIO()
face.save(buf)
def color(value):return tuple(j/255 for j in bytes.fromhex(value))
ink=color('18344A');blue=color('285679');accent=color('A83A1D');sea=color('D1E6E2')
sand=color('FEFBF3');line=color('9AACA9');dark=color('202F33')
def text(p,x,y,s,size=15,c=ink):
    assert fitz.Font(fontbuffer=buf.getvalue()).text_length(s,fontsize=size)+x<523,s
    p.insert_text((x,y),s,fontname='BookSC',fontsize=size,color=c)
def rule(p,y,c=line,w=.65):
    p.draw_line((36,y),(490,y),color=c,width=w)
def sheet(doc,n):
    p=doc.new_page(width=526,height=508)
    p.insert_font(fontname='BookSC',fontbuffer=buf.getvalue())
    p.draw_rect(p.rect,fill=sand,color=None)
    text(p,36,34,'岩岸小志     /     第一辑',12,blue)
    text(p,359,34,'SHORELINE     0'+str(n),12,blue)
    rule(p,48,ink,1)
    return p
def chart(p):
    # An original line drawing of a tide pool, not a re-rendered PDF.
    p.draw_rect(fitz.Rect(36,129,490,300),color=None,fill=sea)
    for k in range(7):
        path=[(37+x*5,147+20*k+2.5*math.cos(.3*x-.5*k))for x in range(91)]
        p.draw_polyline(path,width=.7,color=color('B4D2CE'))
    def rock(x,y,r,c):
        points=[(x+r*math.cos(i*math.pi/22)*(1+.09*math.sin(.91*i)),y+.7*r*math.sin(i*math.pi/22)*(1+.16*math.cos(.7*i)))for i in range(44)]
        p.draw_polyline(points,color=ink,width=.9,fill=c,closePath=True)
    rock(121,217,76,color('EFE2BA'));rock(372,205,80,color('EFE2BA'))
    for x,y,r in ((90,202,14),(152,184,11),(111,244,12),(315,250,19),(368,177,26),(437,197,9),(442,250,14)):
        rock(x,y,r,color('75968E'))
    p.draw_circle((163,223),8,color=accent,fill=accent)
    p.draw_circle((353,216),8,color=accent,fill=accent)
    p.draw_line((163,223),(353,216),dashes='[3 3] 0',color=accent,width=1.1)
    text(p,194,204,'间隔三十米',13,ink)
    text(p,90,220,'甲池',14,ink)
    text(p,373,230,'乙池',14,ink)
def save(doc,name):
    doc.set_metadata({'title':'岩岸小志','author':'PageFerry'})
    doc.save(root/name,garbage=4,deflate=True,no_new_id=True)
    doc.close()
first='每次退潮后，在第一块礁石旁做一个不易被海水抹去的记号，'
before='等到下次退潮，测量水温和深度，填写观测记录并注明时间。'
after='等到下次退潮，测量水温和盐度，填写观测记录并注明时间。'
for rev in [False,True]:
    doc=fitz.open();p=sheet(doc,1)
    text(p,35,95,'留在石缝里的海',29)
    text(p,363,94,'潮间带观察手记',15,accent)
    chart(p)
    text(p,36,322,'图一    北岬两处潮池的位置。红点为观测点，图中距离为实地测量值。',12,blue)
    text(p,36,385,'记录潮池',19,ink)
    text(p,36,425,first,16,dark)
    if not rev:
        text(p,36,455,before,16,dark)
        p=doc.reload_page(p)
        quads=[p.search_for(s,quads=True)[0]for s in (first,before)]
        a=p.add_highlight_annot(quads)
        a.set_colors(stroke=(1,.83,.22))
        a.set_info(content='下次出发前，核对需要带哪几件测量工具。',title='林溪')
        a.set_opacity(.7);a.update()
    else:
        p=sheet(doc,2)
        text(p,36,99,'两处潮池的晨间记录',22)
        text(p,397,99,'补充表格',14,accent)
        for i,vals in enumerate([['观测点','时刻','水温','天气'],['甲池','07:10','21.3 °C','多云'],['乙池','07:25','20.8 °C','小雨']]):
            if not i:p.draw_rect(fitz.Rect(36,139,490,176),fill=sea,color=None)
            for x,v in zip((49,174,288,410),vals):text(p,x,164+43*i,v,14,dark)
            rule(p,176+43*i)
        text(p,36,325,after,16,dark)
        text(p,36,395,'随手记',18,ink)
        text(p,36,432,'表格里先抄了今晨的记录，盐度等下一次观测再补全。',15,dark)
    save(doc,'passage-'+('new'if rev else'old')+'.pdf')
