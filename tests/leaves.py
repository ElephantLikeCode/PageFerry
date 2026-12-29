"""Design controls for insertions. They are regression cases, not an unseen score."""
from pathlib import Path
import fitz,json
base=Path("qa/leaves")
base.mkdir(exist_ok=True,parents=True)
src=list(range(8))
target=[0,1,90,91,92,2,3,4,5,6,7]
variants="good missing repeated plaincopy extrahead nohead displaced renumbered swapped caption clipped vector stamp moved unchanged amended section gap".split()
def leaf(doc,n,zh,mode):
    p=doc.new_page(width=536,height=722)
    num=p.number+1
    def show(x,y,s,size=11):
        p.insert_text((x,y),s,fontsize=size,fontname="china-s" if zh else"helv")
    actual=num+3 if mode=="renumbered"and n==4 else num
    header=(f"植物园笔记  第 {actual} 页" if zh else f"Survey workbook    Page {actual}")
    if n==4 and mode=="caption":header="园艺手记  第 %s 页"%actual if zh else f"Street index   Page {actual}"
    if mode=="section":header="植物园笔记  章节 %s"%actual if zh else f"Survey workbook   Chapter {actual}"
    if mode=="plaincopy"and num==len(target)+1:header="资料副本" if zh else "Supplement"
    if mode=="extrahead"and num==len(target)+1:show(32,21,"附录" if zh else "Attachment")
    if mode!="nohead"or num!=len(target)+1:show(32,42,header,14)
    for i in range(7):
        s=("在第%d座温室记录植物叶片的大小与当前温度，请在离开前确认门窗关闭。"%n if zh else
          "Greenhouse %d. Note the shade and the state of the soil before you leave."%n)
        if i==2:s="轻轻翻开叶片" if zh else "Gently turn the leaf over"
        if i==5 and mode=="amended"and n==4:s+="已修改" if zh else ". Revised."
        show(40+(18 if mode=="moved" and n==4 else 0),119+i*37,s)
    if mode=="clipped"and n==4:p.set_cropbox(fitz.Rect(0,7,536,722))
    if mode=="vector"and n==4:p.draw_line((100,169),(199,169),width=.5)
    if mode=="stamp"and n==4:p.add_stamp_annot(fitz.Rect(87,475,209,532))
    if mode!='old':return
    key="轻轻翻开叶片" if zh else "Gently turn the leaf over"
    highlight=p.add_highlight_annot(p.search_for(key))
    highlight.set_info(title="Field notes",content=f"Visit {n}")
    highlight.update()
    uid=["Book-1","Entry-7","Ref-11","Ref-11","Folio-5","user2@example.org","T/409","z-77"][n]
    doc.xref_set_key(highlight.xref,"NM",fitz.get_pdf_str(uid))
    if n==7:
        a=p.add_text_annot((258,210),"Follow up")
        a.set_irt_xref(highlight.xref)
        doc.xref_set_key(a.xref,"NM",fitz.get_pdf_str("reply-329"))
def make(mode,zh=False):
    order=src[:] if mode in ("old","unchanged") else target[:]
    if mode=="missing":order.remove(6)
    if mode in ("repeated","plaincopy","nohead","extrahead"):order.append(4)
    if mode=="swapped":order[8],order[9]=order[9],order[8]
    if mode=="displaced":order.insert(0,order.pop(-1))
    if mode=="gap":order=[0,1,2,3,90,4,91,5,6,7]
    with fitz.open()as doc:
        for n in order:leaf(doc,n,zh,mode)
        if mode=="good":
            p=doc[2]
            a=p.add_text_annot((45,78),"Target")
            doc.xref_set_key(a.xref,"NM",fitz.get_pdf_str("Entry-7"))
        doc.save(base/(("zh-" if zh else"")+mode+".pdf"),deflate=True,garbage=3)
if __name__=="__main__":
    for zh in (False,True):
        for name in ["old"]+variants:make(name,zh)
    (base/"plan.json").write_text(json.dumps(dict(order=target,variants=variants)))
