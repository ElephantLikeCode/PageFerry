"""Original field exercise. Regeneration only: PyMuPDF, fonttools and Noto Sans SC.
Usage: python tools/desk.py [path-to-NotoSansSC-VF.ttf]
"""
from pathlib import Path
import io, json, sys, fitz
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont

out=Path(__file__).resolve().parents[1]/"examples"
data=json.loads((out/"desk.json").read_text(encoding="utf8"))
font=TTFont(sys.argv[1] if len(sys.argv)>1 else "C:/Windows/Fonts/NotoSansSC-VF.ttf",recalcTimestamp=False)
chars=set(Path(__file__).read_text(encoding="utf8")+json.dumps(data,ensure_ascii=False))
sub=subset.Subsetter()
sub.populate(text="".join(sorted(chars))+" 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,?!-:")
sub.subset(font)
if "fvar" in font:instantiateVariableFont(font,{"wght":450},inplace=True)
buf=io.BytesIO()
font.save(buf)
raw=buf.getvalue()
face=fitz.Font(fontbuffer=raw)
def rgb(s):
    return tuple(n/255 for n in bytes.fromhex(s))
sea=rgb("2448A1")
red=rgb("A6422A")
ink=rgb("15203C")
mid=rgb("525D6F")
paper=rgb("FFFFFE")
ochre=rgb("FFBE56")
def put(p,x,y,s,size=13,color=ink):
    size=min(size,495/face.text_length(s,1))
    p.insert_text((x,y),s,fontsize=size,fontname="DeskSans",color=color)
def block(p,x,y,tint):
    p.draw_rect((x,y,x+25,y+26),color=None,fill=tint)
    p.draw_circle((x+23,y+24),9,color=ink,width=1.5)
    p.draw_polyline([(x+5,y+18),(x+13,y+10),(x+18,y+16),(x+33,y+1)],color=ink,width=1.7)
def section(doc,index,new,duplicate):
    topic,q,z=data[index]
    zh=index>=6
    p=doc.new_page(width=600,height=675)
    p.insert_font(fontname="DeskSans",fontbuffer=raw)
    p.draw_rect(p.rect,color=None,fill=paper)
    p.draw_line((50,81),(550,81),color=ink,width=.75)
    block(p,51,32,ochre)
    put(p,99,52,"风铃街   /   BELL LANE     ·     社区服务指南",12,sea)
    edition="修订版" if new else "初版"
    put(p,507,52,edition,11,mid)
    title=("临时服务点" if zh else "Visiting service point") if duplicate else ("常设服务点" if zh else "Permanent service point")
    color=red if duplicate else sea
    put(p,50,138,title,25)
    put(p,50,174,topic,15,color)
    left=("您可以在东厅的临时服务窗口咨询有关“"+topic+"”的安排。" if zh else "The visiting team handles "+topic+" in the east hall.")
    right=("如需重新办理“"+topic+"”，请联系移动服务车的工作人员。" if zh else "To repeat a request for "+topic+", ask at the mobile office.")
    if not duplicate:
        left=("有关“"+topic+"”的业务，请前往西厅咖啡店旁的常设窗口。" if zh else "The desk handling "+topic+" is inside the west foyer by the cafeteria.")
        right=("如需对“"+topic+"”发起申诉，请填写文件夹中的复核表格。" if zh else "To appeal a decision about "+topic+", use the notice form in your folder.")
    put(p,50,228,left)
    p.draw_line((50,267),(550,267),color=mid,width=.5)
    p.draw_line((50,430),(550,430),color=mid,width=.5)
    # Folio ornament. The current passage is an unboxed part of the text.
    for x in [498,510,522]:
        p.draw_line((x,298),(x+9,290),color=color,width=1.1)
    modified = new and not duplicate
    label=("人工受理" if zh else "At a serviced counter") if modified else ("到店办理" if zh else "Walk-in customers")
    tail=("可到咨询台查看各项服务说明。" if zh else "Visit the help centre for further details.") if modified else ("请在前台查看纸质说明。" if zh else "Check the printed terms at the front desk.")
    put(p,76,304,label,14,color)
    put(p,76,354,z if modified else q,16)
    put(p,76,398,tail,12,mid)
    put(p,50,486,right)
    p.draw_line((50,579),(550,579),color=mid,width=.6)
    put(p,50,614,"页渡   /   训练样本。地名、机构和规则均为虚构。",10,mid)
    put(p,507,614,f"{doc.page_count:02d}",12,color)
    if not new:
        quads=p.search_for(q,quads=True)
        assert len(quads)==1,(q,p.get_text())
        a=getattr(p,["add_highlight_annot","add_underline_annot","add_squiggly_annot","add_strikeout_annot"][index%4])(quads)
        a.set_info(title="闻溪",content=("请核对常设服务点的规定。" if zh else "Check the rule for the permanent desk."),subject=topic)
        a.set_colors(stroke=ochre if index%4==0 else red if index%4==3 else sea)
        a.set_opacity(.8)
        a.update()
def produce(new):
    doc=fitz.open()
    if new:
        for start in [6,0]:
            for offset in [2,5,1,3,0,4]:
                i=start+offset
                for duplicate in [bool(i%2),not bool(i%2)]:section(doc,i,True,duplicate)
    else:
        for i in range(12):section(doc,i,False,False)
    name="desk-new.pdf" if new else "desk-old.pdf"
    (out/name).write_bytes(doc.tobytes(garbage=4,deflate=True,no_new_id=True))
    print(name,doc.page_count,"pages")
    doc.close()
if __name__=="__main__":
    produce(False)
    produce(True)
