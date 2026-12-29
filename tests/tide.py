"""Three fictional shore logs on raster pages. Used as an offline exercise.
Generate with PyMuPDF and Pillow, without external fonts, assets or scans.
"""
from pathlib import Path
import fitz,math,io,random,zipfile,hashlib,sys
from PIL import Image
base=Path('qa/tide')
base.mkdir(exist_ok=True,parents=True)
pages=[
 ('01','EAST REEF','东礁的白鹭','06:12','3.2','07','落潮时，白鹭沿东礁北面觅食。','两只幼鸟停在木桩旁边，未计入成鸟总数。','从固定木桩向海面数，记录成鸟数量。','补一张木桩照片','幼鸟另记','木桩方向','复核成鸟数'),
 ('02','SALT MARSH','盐沼的水线','10:45','1.8','12','栈桥下的水位比昨天低了半格。','北风把枯叶推到了观测线之外。','按上周插入的白色标尺读数。','要记下读数的时刻','不要算枯叶','标尺位置','回看水位'),
 ('03','WEST BAY','西湾的潮沟','16:30','2.4','05','细沙上出现了一条新潮沟。','旧标记仍在石阶边缘，未被海水冲走。','下一轮沿着新潮沟向上游走。','换潮后再来一次','石阶在西侧','注意方向','复核石阶数'),
]
def tone(h):
    return tuple(q/255 for q in bytes.fromhex(h))
ink=tone('192E3A');mute=tone('51666A');red=tone('B1492B');sea=tone('147471')
def picture(i,edit=False):
    idx,region,title,time,height,total,line1,line2,hint,*_=pages[i]
    if edit:total='18'
    w,h=498,664
    with fitz.open()as d:
        p=d.new_page(width=w,height=h)
        def fill(box,c):p.draw_rect(box,fill=c,color=None)
        def edge(a,b,color=mute,width=.55):p.draw_line(a,b,color=color,width=width)
        def t(x,y,z,size=10,color=ink,f='helv'):p.insert_text((x,y),z,fontname=f,fontsize=size,color=color)
        def zh(x,y,z,size=12,color=ink):t(x,y,z,size,color,'china-s')
        fill(p.rect,tone('FAF7EC'))
        t(38,48,'TIDE  /  FIELD NOTES',11,ink,'hebo')
        t(295,48,'COASTAL OBSERVATORY',8,sea,'hebo')
        t(438,48,idx,16,red,'tiro')
        edge((38,61),(460,61),ink,1.15)
        zh(38,110,title,29)
        t(39,134,region+'     /     12  OCT',10,red,'hebo')
        zh(331,99,'潮间带观察手记',13,sea)
        zh(331,124,'秋季巡查    第 '+idx+' 站',10,mute)
        # Original synthetic contour lines and transects, different at each site.
        fill((38,159,460,323),tone(('D8EAE5','E8E6CE','E4E5ED')[i]))
        for k in range(1,18):
            x=38+422*k/18
            edge((x,159),(x,323),tone('FCF9F3'),.6)
        for k in range(1,7):edge((38,159+23.4*k),(460,159+23.4*k),tone('FCF9F3'),.6)
        for k in range(15):
            path=[(38+3*j,211+3.9*k+(14+2*i)*math.sin(j/(15-3*i)+.14*k+.7*i)+9*math.sin(j/(7+i)+1.4*i)+13*math.sin(j/22.+.39*k))for j in range(141)]
            p.draw_polyline(path,color=sea if k%4 else ink,width=.53 if k%4 else 1.12)
        x,y=[(162,213),(283,244),(348,209)][i]
        p.draw_circle((x,y),8,color=tone('FFFEF8'),fill=red,width=2)
        edge((x,y+10),(x,302),red,1.1)
        t(x+7,309,'SITE  '+idx,8,red,'hebo')
        for j,(cap,val) in enumerate([('时间',time),('潮高  /  米',height),(['成鸟  /  只','观测点  /  个','石阶  /  级'][i],total)]):
            x=38+148*j
            zh(x,357,cap,10,mute)
            t(x,388,val,24,ink,'tiro')
        edge((38,402),(460,402),mute)
        zh(38,441,'现场',12,sea)
        zh(102,441,line1,13)
        zh(102,478,line2,13)
        edge((38,504),(460,504),mute)
        zh(38,538,'下次',12,red)
        zh(102,538,hint,13)
        edge((38,595),(460,595),mute)
        zh(38,619,'虚构的观察记录    用于练习批注迁移',10,mute)
        t(365,619,'PAPER / '+idx,10,red,'hebo')
        pm=p.get_pixmap(matrix=fitz.Matrix(2,2),alpha=False)
        pic=Image.frombytes('RGB',(pm.width,pm.height),pm.samples)
        noise=Image.frombytes('L',pic.size,random.Random(878+i).randbytes(pm.width*pm.height))
        pic=Image.blend(pic,Image.merge('RGB',(noise,noise,noise)),.033)
        buf=io.BytesIO()
        pic.save(buf,'JPEG',quality=94,subsampling=0)
        return buf.getvalue()
def write_notes(p,i):
    row=pages[i]
    def add(m,c):
        m.set_info(content=c,title='潮间带调查组')
        m.update()
    for y,label,n in [(441,row[9],len(row[6])-1),(478,row[10],len(row[7])-1)]:
        add(p.add_highlight_annot(fitz.Rect(102,y-12,102+13*n,y+2)),label)
    def stroke(path,title):
        a=p.add_ink_annot(path)
        a.set_colors(stroke=tone('1241BA'));a.set_border(width=1.62);add(a,title)
    x,y=[(162,213),(283,244),(348,209)][i]
    stroke([[(x+46,y-29),(x+33,y-25),(x+27,y-22),(x+19,y-17),(x+12,y-11)],[(x+13,y-21),(x+11,y-10),(x+21,y-11),(x+25,y-12)]],row[11])
    stroke([[(346+25*math.cos(t*.13)+math.sin(.43*t),379+15*math.sin(.13*t)-1.5*math.cos(t*.13))for t in range(4,59)],
            [(378,377),(383,381),(385,383),(391,375),(400,366)]],row[12])
def build():
    blob=[picture(i)for i in range(3)]
    for part,order in [('book',[0,1,2]),('small',[-1,2,0,1]),('change',[-1,2,0,1]),('twin',[2,0,1]),('loose',[2,0,1])]:
        with fitz.open()as doc:
            for i in order:
                p=doc.new_page(width=498,height=664)
                if i<0:
                    p.insert_text((60,224),'潮间带观察手记',fontname='china-s',fontsize=30,color=ink)
                    p.insert_text((61,259),'站点记录汇编     秋季巡查',fontname='china-s',fontsize=14,color=sea)
                    p.insert_text((61,306),'FIELD NOTES    /    03    01    02',fontsize=12,color=red)
                    continue
                p.insert_image(p.rect,stream=picture(i,True)if part=='change'and i==1 else blob[i])
                if part=='book':write_notes(p,i)
            if part not in ('book','loose'):
                doc.rewrite_images(quality=72)
                if part=='twin':
                    p=doc.new_page(width=498,height=664)
                    p.insert_image(p.rect,stream=blob[1])
            data=doc.tobytes(garbage=3,deflate=True,no_new_id=True)
            (base/(part+'.pdf')).write_bytes(data)
            print(part,len(doc),len(data))
            if part=='book':doc[0].get_pixmap(matrix=fitz.Matrix(1.2,1.2)).save(base/'preview.png')
def forms(pg):
    ans={}
    for a in pg.annots():
        shape=a.vertices if a.type[1]=='Ink'else [a.vertices]
        ans[a.info['content']]=(a.info['title'],a.type[1],[[('%.3f'%x,'%.3f'%y)for x,y in arr]for arr in shape],tuple(round(c,4)for c in a.colors['stroke']))
    return ans
def check():
    with fitz.open(base/'book.pdf')as old:
        assert sum(len(forms(p))for p in old)==12
        for tag,order in [('small',[-1,2,0,1]),('change',[-1,2,0,-1]),('twin',[2,0,-1,-1]),('loose',[2,0,1])]:
            with fitz.open(base/(tag+'.pdf'))as target,fitz.open(base/(tag+'-out.pdf'))as moved:
                assert len(moved)==len(target)==len(order)
                for k,n in enumerate(order):
                    actual=forms(moved[k])
                    expected=forms(old[n])if n>=0 else {}
                    assert actual==expected,(tag,k,actual.keys(),expected.keys())
                    assert moved[k].get_pixmap(annots=False).samples==target[k].get_pixmap(annots=False).samples
                    if tag=='loose':assert moved[k].get_pixmap().samples==old[n].get_pixmap().samples
                print('checked',tag,sum(len(forms(p))for p in moved))
    to=Path('dist/Scanned-Notes.zip')
    note="""潮间带观察手记

这是一份虚构的三页观察手册。图像、数字和 12 条批注都为练习而作。
用桌面版 Chrome 或 Edge 打开页渡离线版，左边放 01，右边任选一份新版。
选择自动迁移，开始后再导出。打开副本看看手写箭头、圈线、高亮和批注内容。请保留原文件。
同一页两个手写标记合并为一项核对。旧文件共有 9 项，对应 12 条独立的 PDF 批注。

02  多了封面，三页调整了顺序，图像还经过压缩。12 条都应跟着站点移动。
03  第二站的观测点从 12 改为 18。新文件第 4 页应留白，只迁另外两站的 8 条。
04  第二站有两份，一份原图，一份压缩过。两份都不应自动加笔记，另外两站仍有 8 条。
05  只重新排列，图像像素不变。拿它和 01 比对高亮与笔迹的外观。

这几例展示的是对特定压缩方式的核实，纸质材料重新拍照、歪斜和其他图像重编码可能无法迁移。"""
    with zipfile.ZipFile(to,'w',compression=zipfile.ZIP_DEFLATED)as z:
        def push(k,data):
            info=zipfile.ZipInfo(k,(2026,12,27,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(info,data)
        for k,name in [('book','01 潮间带手记（有批注）'),('small','02 加封面换序压缩'),('change','03 一处数字有改动'),('twin','04 原图和压缩页并存'),('loose','05 仅换页')]:
            push(name+'.pdf',(base/(k+'.pdf')).read_bytes())
        push('怎么试.txt',note.replace('\n','\r\n').encode('utf-8-sig'))
    with zipfile.ZipFile(to)as z:assert z.testzip()is None and len(z.namelist())==6
    print(to.stat().st_size,hashlib.sha256(to.read_bytes()).hexdigest())
if __name__=='__main__':check()if '--check'in sys.argv else build()
