"""Generate all conditional-audience controls. No tool output or downloads."""
import sys,os
from reader_marks import old_copy,write_pair
from gold import *
assert DATA.name=='remit'
# (English subject, Chinese subject) Independent of annotation text and location
jobs=[
 ("receipt book","收据簿"),("floor plan","平面图"),("blue pencil","蓝色铅笔"),("water bottle","水壶"),
 ("name badge","名牌"),("train ticket","车票"),("paper clip","回形针"),("cabinet key","柜子钥匙"),
 ("glass bowl","玻璃碗"),("wooden tray","木托盘"),("red flag","红旗"),("canvas bag","帆布包"),
 ("display card","展示卡"),("desk lamp","台灯"),("folding chair","折叠椅"),("spare battery","备用电池"),
 ("paper sleeve","纸套"),("photo album","相册")]
labels=[
 ("stable","Day visitors","一日访客",1),("stable-id","Desk 32","三十二号服务台",1),
 ("stable-room","Second floor","二楼",1),("stable-time","Autumn session","秋季场次",1),
 ("stable-punct","Before noon:","中午以前：",1),("stable-lower","outside staff","外派人员",1),
 ("group","Visitors|Employees","访客|员工",0),("department","North division|East division","北区分部|东区分部",0),
 ("contract","Part time staff|Full time staff","兼职员工|全职员工",0),("lower","returning visitors|new visitors","再次到访的访客|首次到访的访客",0),
 ("role-id","Team seven|Team eight","第七小组|第八小组",0),("punct","Public access:|Invited guests:","公众开放：|受邀嘉宾：",0),
 ("new","|Library members","|图书馆会员",0),("gone","Local managers|","本地负责人|",0),
 ("period","Season 2023|Season 2024","二〇二三年度|二〇二四年度",0),("digits","302|303","三〇二室|三〇三室",0),
 ("revision","1.2 Meeting rooms|1.2 Exercise rooms","甲类会议室|甲类活动室",0),
 ("instruction","For people who arrive before eight|For people who arrive later","适用于八点以前到场的人员|适用于稍后到场的人员",0)]
assert len(labels)==len(jobs)==18
def make(old,lang,series,reflow):
    doc=fitz.open();notes=[];calibration={}
    # Do not give position-based methods a page-number shortcut on reflow
    order=list(range(18))
    if reflow and not old:order=[(j*5+7)%18 for j in order]
    for slot in order:
        page=doc.new_page(width=700,height=800)
        item=jobs[slot][lang]
        family=labels[slot]
        shifts=family[1+lang].split('|');label=(shifts[0]if old else shifts[-1])
        subject=family[0];block=family[3]
        y=61
        def line(s,z=11):
            nonlocal y
            face="china-s"if lang else ("tiro"if series else"helv")
            value=page.insert_text((55,y),s,fontname=face,fontsize=z)
            assert value==1 and y<775
            y+=20
        def words(sentence,limit):
            u=''
            for w in list(sentence) if lang else sentence.split():
                if len(u)+len(w)>limit:
                    line(u,12);u=''
                u+=(' 'if u and not lang else '')+w
            if u:line(u,12)
        line(('馆内物品流转记录'if not series else '工作坊出借记录') if lang else
          ('House inventory' if not series else 'Workshop checkout'),17)
        y+=8
        line(('当日交接结束后请把记录留在前台，方便下一班同事核对。' if lang else
             'The handover record stays with the office until the following meeting.'))
        y+=12
        line(('物品名称为'+item+'，由当班负责人依照以下指引安排。'if lang else
            'This entry concerns the '+item+'. Use the title below to decide who should act.'))
        line('本条适用范围'if lang else 'Who this applies to')
        y+=9
        if label:line(label,[11,13,16][(slot+series)%3]);y+=12
        if lang:
            context=('每天开始以前，值班组会在西侧办公室检查登记表是否齐全，同时检查用于寄存的包裹表面是否贴有旧标签，临近交班时再安排一位同事核实。'if not series else
              '领取处会提供专门的纸袋和一份可供填写的记录，使用人可事先请同事按照当天的清单核对序号，清点工作应当在开放前完成。')
            quote=('请将'+item+'交到靠近庭院的柜台。'if not series else '离开前务必把'+item+'放回架子的原位。')
            foot='如遇天气变化，请先在大厅内等待通知，负责人会在交接结束后说明下一次使用安排，并为所有需要帮助的来访者保留一份纸质记录。'
        else:
            context=('Each weekday the office staff review the printed ledger in the main hall and check whether any old labels are still attached to the packages. A second person checks again before the next appointment.'if not series else
            'There are separate envelopes and an inventory at the entrance. A colleague can assist with a preliminary review of the entries before the doors are opened for the next scheduled activity.')
            quote=('Please leave the '+item+' at the counter near the courtyard.'if not series else 'Return the '+item+' to the correct shelf before leaving.')
            foot='Please wait in the foyer if the weather changes. A coordinator will explain how the next activity works after the handover and keep a paper record for visitors who need assistance.'
        length=(27 if lang else 67)+(0 if old or not reflow else 12)
        words(context,length);line(quote,12);words(foot,length)
        y+=28
        line('当天交接记录完毕。' if lang else 'End of daily entry.')
        calibration[slot]=(page.number,compact(quote))
    blob=doc.tobytes(no_new_id=True,deflate=True,garbage=3);doc.close()
    with fitz.open(stream=blob,filetype="pdf")as check:
        assert len(check)==18 and not check.is_repaired
        for k,(num,q)in list(calibration.items()):
            p=check[num]
            text=lines(p)
            assert all(0<=g[1][0]<g[1][2]<=p.rect.width for _,l in text for g in l)
            pts=[[i,t]for i,ln in enumerate(text) if compact(''.join(y[0]for y in ln[1]))==q for t in range(len(ln[1]))]
            assert len(pts)>5 and len(set(i for i,j in pts))==1 and compact(at(text,pts))==q
            rec=boxes(text,pts)
            assert points_in(text,rec)==pts and under(text,rec)==pts
            calibration[k]=(num,q,pts,[fitz.Quad(b.tl,b.tr,b.bl,b.br) for b in rec])
    return blob,calibration
def generate():
    pairs.mkdir(exist_ok=True,parents=True)
    directory=DATA.parent;items={}
    for language in range(2):
        for series in range(2):
            source,p=make(True,language,series,False)
            digest_=None
            for change in range(2):
                target,t=make(False,language,series,change);marks=[]
                for i,(source_page,q,before,qs)in sorted(p.items()):
                    page,z,after,_=t[i];assert q==z
                    item=dict(source=source_page,page=page,before=[list(v)for v in before],after=[list(v)for v in after],
                             kind='stable' if labels[i][3]else'conditional',stratum=labels[i][0],witness=['layout','glyphs'],literal=True)
                    marks.append((item,qs))
                with fitz.open(stream=source,filetype='pdf')as orig:old=old_copy(orig,marks)
                assert not digest_ or digest_==digest(old)
                digest_=digest(old);name='rc%d%d%d'%(language,series,change)
                base=dict(group='controls',personal=False,language=['en','zh'][language],reflow=bool(change),
                   original=[digest(source),digest(target)],reject={})
                items[name]=write_pair(name,base,'hold',old,target,[x for x,_ in marks],{})
                print(name,items[name][:14],flush=True)
    snap=DATA/'before.json'
    result=dict(cases=items,generator=sha(Path(__file__)),scope=sha(directory/'remit.md'))
    if snap.exists():assert read(snap)==result
    else:dump(snap,result)
    print('fixed',sha(snap))
if __name__=='__main__':generate()
