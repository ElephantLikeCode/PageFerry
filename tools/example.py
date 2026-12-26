"""Generate the fictional bilingual field guide used in the offline demo.

python tools/example.py [path/to/NotoSansSC-VF.ttf]
Requires PyMuPDF and fonttools. The subset is embedded only in the examples.
The source font is Noto Sans SC under the SIL Open Font License 1.1.
"""
import sys, io, os, math
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
import fitz

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"examples"
OUT.mkdir(parents=True,exist_ok=True)
FONT=Path(sys.argv[1]) if len(sys.argv)>1 else Path("C:/Windows/Fonts/NotoSansSC-VF.ttf")
def font_data():
    face=TTFont(FONT,recalcTimestamp=False)
    sub=subset.Subsetter()
    sub.populate(text="".join(sorted(set(Path(__file__).read_text(encoding="utf-8"))))+
                 " abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:()/-+")
    sub.subset(face)
    if "fvar" in face:
        instantiateVariableFont(face,{"wght":460},inplace=True)
    out=io.BytesIO()
    face.save(out)
    return out.getvalue()
FACE=font_data()
def color(h):
    return tuple(v/255 for v in bytes.fromhex(h))
INK=color("16213A");SEA=color("2546AC");MIST=color("525E74")
PALE=color("EFF2FA");GOLD=color("FFCB54");PAPER=color("FFFFFE")
MARKS={
 "记录潮水退去的时间":("highlight","出发之前先校准手表。","小禾","问过向导了，现场有时钟。"),
 "请在出发前两天提交名单。":("underline","这里还按上次的时间准备吗？","林曦",""),
 "一组只带一台望远镜":("highlight","可以和隔壁小组拼用。","林曦",""),
 "不要翻动石块":("strikeout","建议改成正面提示。","小禾",""),
 "记录纸放在旧木箱内。":("squiggly","这个箱子上周已经搬走了。","阿乔",""),
 "可在前台领取备用电池。":("highlight","这是给谁的？","阿乔",""),
}
def text(page,x,y,s,size=14,ink=INK):
    page.insert_text((x,y),s,fontsize=size,fontname="NotoDemo",fontfile=None,color=ink)
def section(page,y,label,lines):
    page.draw_line((55,y-8),(63,y-8),width=1.4,color=SEA)
    page.draw_line((55,y-4),(63,y-4),width=1.4,color=SEA)
    page.draw_line((162,y-5),(505,y-5),width=.4,color=MIST)
    text(page,71,y,label,15,SEA)
    for n,s in enumerate(lines):
        text(page,55,y+32+n*24,s,14)
def wave(page,x,y,scale):
    for i in range(3):
        pts=[(x+t*scale,y+i*6*scale+math.sin(t/5)*3*scale) for t in range(90)]
        page.draw_polyline(pts,color=SEA,width=1.35)
def base(doc,name,number,edition,title):
    p=doc.new_page(width=560,height=720)
    p.insert_font(fontname="NotoDemo",fontbuffer=FACE)
    p.draw_rect(p.rect,color=None,fill=PAPER)
    p.draw_line((55,151),(505,151),width=1.0,color=SEA)
    p.draw_circle((448,60),22,fill=color("ED5237"),color=None)
    wave(p,406,70,.97)
    text(p,55,44,"潮汐岛   /   岸边自然学校     ·     FIELD NOTES",11,SEA)
    text(p,53,101,title,27)
    text(p,55,129,name,12,MIST)
    p.draw_line((55,650),(505,650),width=.6,color=MIST)
    text(p,55,676,"潮汐岛观察手册     /     "+edition+"     ·     页渡演示文档，内容虚构",10,MIST)
    text(p,485,676,"%02d"%number,11,SEA)
    return p
def make(new):
    doc=fitz.open()
    edition="修订版" if new else "初版"
    if new:
        p=base(doc,"阅读本期更新",1,edition,"沿着潮线出发")
        section(p,212,"本次调整",["行前准备移到了第二页，更新了不同小组的报名安排。","请在开始记录前和同伴分好工。"])
        section(p,361,"手册索引",["第二页    观察之前","第三页    来到海边"])
        section(p,524,"版本说明",["演示用文档含一条新版已有的批注，导出后应继续保留。"])
        ann=p.add_highlight_annot(p.search_for("本次调整"))
        ann.set_info(content="我是新版已有的批注。",title="编辑");ann.update()
    p=base(doc,"01   /   出发前的分工",2 if new else 1,edition,"观察之前")
    section(p,202,"约好集合时间",["和同伴在北岸木栈道入口见面，带上纸笔和饮用水。","先记录潮水退去的时间，再记下风向和云量。","回程要预留足够的整理时间。"])
    if new:
        section(p,359,"校外小组报名",["请在出发前两天提交名单。","名单交给活动中心的值班老师。"])
        section(p,477,"本校学生报名",["请在出发前五天提交名单。","请通过教务系统确认报名进度。"])
    else:
        section(p,359,"校内小组报名",["请在出发前两天提交名单。","名单交给活动中心的值班老师。"])
        section(p,477,"校外访客报名",["请联系活动中心老师确认名额。","集合安排会由接待人员单独通知。"])
    text(p,55,599,"轻装上路，一组只带一台望远镜，轮流观察就好。",14)
    p=base(doc,"02   /   认真观察，轻轻离开",3 if new else 2,edition,"来到海边")
    section(p,200,"在潮池旁",["沿着标记好的小路行走，把观察到的颜色画在纸上。","请不要翻动石块，也不要把小动物带离海岸。","回程前清点工具，带走随身物品。"])
    section(p,348,"归还工具",["把记录夹放回架子上，工具交给轮值同学。"]+([] if new else ["记录纸放在旧木箱内。"])+["离开之前再检查一下自己的背包。"])
    section(p,496,"设备借还",["可在前台领取备用电池。","用完以后请把空电池放进回收盒。"])
    if new:
        section(p,595,"设备借还",["可在前台领取备用电池。"])
    if not new:
        for page in doc:
            for quote,(kind,comment,who,reply) in MARKS.items():
                hits=page.search_for(quote,quads=True)
                if not hits:continue
                assert len(hits)==1
                a=getattr(page,"add_"+kind+"_annot")(hits)
                a.set_info(content=comment,title=who,subject="校对")
                a.set_colors(stroke=GOLD if kind=="highlight" else color("DA5939") if kind=="strikeout" else SEA)
                a.set_opacity(.83);a.update()
                if reply:
                    b=page.add_text_annot((497,229),reply)
                    b.set_info(title="阿乔");b.set_irt_xref(a.xref);b.update()
    data=doc.tobytes(garbage=4,deflate=True,no_new_id=True)
    doc.close()
    path=OUT/("after.pdf" if new else "before.pdf")
    path.write_bytes(data)
    with fitz.open(path) as check:
        anns=[a.type[1] for p in check for a in p.annots()]
        print(path.name,len(data),check.page_count,anns)
        assert len(anns)==(1 if new else 7)
if __name__=="__main__":
    make(False);make(True)
