"""Mixed inbox: quick human review cannot silently accept the wrong target.
PDFs and expected locations are authored together. The app sees no labels.
"""
import fitz,json,math,re,random,sys
from pathlib import Path
folder=Path("qa/proofreading")
folder.mkdir(exist_ok=True,parents=True)
rooms=["海棠","向阳","石桥","溪口","丹霞","银杏","紫藤","榕树","青柏","金桂","合欢","梧桐","白杉","翠竹","丁香","樟树","茶花","秋枫","春晓","清风","落霞","芳草","芙蓉","皓月","云杉","鸣沙","海棠湾","望江","荷塘","兰亭","梅岭","云溪","柠檬","青竹","凤尾","柳堤"]
def details(i):
    row=rooms[i%len(rooms)]
    n=str(13+i)
    return [
        ("归还图书",f"在{row}室借出的图书，请于",n+"天内归还",str(18+i)+"天内归还","。归还时请出示读者证。"),
        ("使用阅览桌",f"无人使用时，{row}室的访客","可以保留座位","不可以保留座位","。请带走自己的私人物品。"),
        ("预约时段",f"每周末，{row}室的闭馆检查从","下午五点开始","下午五点开始","。请在铃声响起前归还借用的坐垫。"),
        ("临时证件",f"申请{row}室的临时阅览证需要提交","学生证原件","有效的身份证明","。工作人员核对后会退还原件。"),
        ("档案期限",f"记录{row}室进出人数的原始表格要","保留三十天","保留三十天","，整理后交给馆务组归档。"),
        ("图册借阅",f"到{row}室借阅大幅地图时，最多可领取",str(i+3)+"张图册",str(i+4)+"张图册","。工作人员会同时登记编号。"),
        ("展陈预约",f"计划参观{row}室的流动展览，请提前","到前台预约",None,"，管理员将统一安排时段。")
    ]
def add(doc,i,before):
    pg=doc.new_page(width=602,height=840)
    def put(x,y,txt,fs=11.3):
        pg.insert_text((x,y),txt,fontsize=fs,fontname="china-s")
    put(42,53,"分馆阅览须知　　"+rooms[i]+"室",18)
    put(42,81,"本页规定限于指定阅览室。开放时间如有调整，请查看读者服务台的通知。")
    choices={}
    for k,(title,left,old,new,right)in enumerate(details(i)):
        base=112+k*93
        txt=old if before else new
        if txt is None:continue
        put(42,base+10,str(k+1)+"　"+title,13)
        put(42,base+35,left+txt+right,10.4)
        put(42,base+56,rooms[i]+"分馆登记编号　"+str(100*(i+1)+k+1)+"　请在阅览室入口核对。",10)
        hit=pg.search_for(txt)
        assert len(hit)==1,(k,txt,len(hit))
        box=hit[0]
        key=f"note-{7*i+k+1:03d}"
        if before:
            mark=pg.add_highlight_annot(box)
            note=key+["  到期前提醒","  和上次的规定有变化吗？","  周末也一样","  核实证件种类","  跟管理员确认","  能多借一张吗？","  预约地址"][k]
            if i==0:note+=" <u>原样保留</u>"
            mark.set_info(title="阅览室测试",content=note)
            mark.update()
        choices[key]=dict(page=pg.number,box=list(box),slot=k)
    return choices
def build():
    old,new=fitz.open(),fitz.open()
    expected={}
    seq=list(range(len(rooms)))
    random.Random(44051).shuffle(seq)
    intro=new.new_page(width=602,height=840)
    intro.insert_text((40,150),"分馆阅览须知　　修订本",fontname="china-s",fontsize=17)
    for i in range(len(rooms)):
        for key in add(old,i,True):expected[key]=None
    for i in seq:expected.update(add(new,i,False))
    for doc,name in [(old,"old"),(new,"new")]:
        (folder/(name+".pdf")).write_bytes(doc.tobytes(garbage=3,deflate=True,no_new_id=True))
    (folder/"key.json").write_text(json.dumps(expected),encoding="utf-8")
    print(len(rooms),len(expected),sum(v is not None for v in expected.values()))
def area(b):return max(0,b.width)*max(0,b.height)
def check():
    expect=json.loads((folder/"key.json").read_bytes())
    with fitz.open(folder/"reviewed.pdf")as reviewed:
        table={}
        for p in reviewed:
            for a in p.annots():
                key=a.info["content"].split()[0]
                assert a.info['title']=='阅览室测试'and key not in table
                coords=a.vertices;x,y=zip(*coords)
                box=fitz.Rect(min(x),min(y),max(x),max(y))
                assert expect[key] is not None,(key,p.number)
                assert p.number==expect[key]['page'],(key,p.number,expect[key]['page'])
                wanted=fitz.Rect(expect[key]['box'])
                overlap=area(wanted&box)
                iou=overlap/(area(wanted)+area(box)-overlap)
                table[key]=round(iou,4)
        print('exported',len(table),'minimum IoU',min(table.values()),'above .85',sum(v>=.85 for v in table.values()))
        assert min(table.values())>.8
        record=json.loads((folder/'reviewed.json').read_bytes())
        print('state',list(record.keys()))
if __name__=='__main__':check()if 'check'in sys.argv else build()
