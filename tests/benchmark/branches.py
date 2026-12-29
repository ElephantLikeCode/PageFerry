"""Five authored controls for repeated fields. Answers come from the labels
and the drawing order, not from the programs under test.
"""
from run import *
from gold import lines,points_in,rects,at
from collections import defaultdict
import random,io,zipfile,shutil
sys.path.insert(0,str(Path('tests').resolve()))
import proofreading as maker
group='branches'
conditions=('revision','stationary','order','rename','gaps')
groups=dict(zip(conditions,('mbchanges','mbstill','mbsort','mblabel','mbmissing')))
assert DATA.name==group
def once(path,value):
    if type(value)is not bytes:value=json.dumps(value,separators=(',',':'),ensure_ascii=True,sort_keys=True).encode()
    if not path.exists():path.write_bytes(value)
    assert path.read_bytes()==value,path
def markkey(s):return 'case-%04d'%int(s.split('-')[-1])
def create(which):
    old=which=='old'
    demo=which=='example'
    original=which in ('old','example','stationary','order','gaps','rename')
    seq=list(range(len(maker.rooms)))
    if which not in ('old','example','stationary'):random.Random(44051).shuffle(seq)
    if which=='gaps':
        seq=[n for n in seq if n%4!=1]+[n for n in reversed(seq)if n%4==2]
    labels=defaultdict(list)
    with fitz.open()as doc:
        if which not in ('old','example','stationary'):
            p=doc.new_page(width=602,height=840)
            p.insert_text((40,150),"分馆阅览须知　　修订本",fontname="china-s",fontsize=17)
        for i in seq:
            room=maker.rooms[i]
            if which=='rename':maker.rooms[i]=maker.rooms[i]+'新馆'
            try:places=maker.add(doc,i,original)
            finally:maker.rooms[i]=room
            p=doc[-1];text=lines(p)
            for uid,expected in places.items():
                indices=points_in(text,[fitz.Rect(expected['box'])])
                assert indices and p.number==expected['page']
                slot=expected['slot']
                wanted=maker.details(i)[slot][2 if original else 3]
                assert at(text,indices)==wanted
                labels[markkey(uid)].append((p.number,indices))
            for m in list(p.annots()):
                if not(old or demo):
                    p.delete_annot(m);continue
                uid,msg=m.info['content'].split('  ',1)
                tag=markkey(uid)
                note=room+'室 · '+msg.split(' <u>')[0]if demo else tag
                m.set_info(title="读者"if demo else"Reader",content=note)
                m.update()
                doc.xref_set_key(m.xref,'NM',fitz.get_pdf_str('pf-'+tag))
        data=doc.tobytes(garbage=3,deflate=True,no_new_id=True)
    with fitz.open(stream=data,filetype='pdf')as check:
        count=0
        for pg in check:
            text=lines(pg)
            for a in pg.annots():
                k=a.info['id'][3:]
                assert labels[k]==[(pg.number,points_in(text,rects(a)))]
                count+=1
        assert count==(252 if old or demo else 0)
    return data,labels
def prepare():
    DATA.mkdir(exist_ok=True,parents=True)
    old,x=create('old')
    summary={}
    for mode in conditions:
        dest=DATA/'pairs'/groups[mode]
        dest.mkdir(exist_ok=True,parents=True)
        new,y=create(mode)
        truth={}
        for k,[(src,pts)]in x.items():
            targets=y.get(k,[])
            p,bb=targets[0]if targets else(None,[])
            unique=len(targets)==1
            slot=(int(k[-4:])-1)%7
            kind='double'if len(targets)>1 else 'drop'if not targets else 'revised'if mode=='revision'and slot not in (2,4)else 'retained'
            truth[k]=dict(before=pts,source=src,page=p if unique else None,after=bb,kind=kind,targets=[s for s,_ in targets],slot=slot)
        for file,data in [('old.pdf',old),('new.pdf',new),('truth.json',truth)]:once(dest/file,data)
        sig=[sha(dest/p)for p in ('old.pdf','new.pdf')]
        lock=dict(n=252,split=group,personal=False,group='controls',condition=mode,input_sha256=sig,gold=sha(dest/'truth.json'))
        once(dest/'lock.json',lock)
        summary[mode]=dict(lock=sha(dest/'lock.json'),inputs=sig,truth=lock['gold'],kinds=dict(Counter(w['kind']for w in truth.values())))
    once(DATA/'ready.json',dict(inputs=summary,maker=sha(Path(maker.__file__)),source=sha(Path(__file__))))
    print('prepared',len(summary),sha(DATA/'ready.json'))
def demo():
    out=DATA/'example'
    out.mkdir(exist_ok=True)
    old,x=create('example')
    once(out/'old.pdf',old)
    sample={'01 阅读笔记.pdf':old}
    for i,mode in enumerate(('revision','order','gaps'),2):
        raw=(DATA/'pairs'/groups[mode]/'new.pdf').read_bytes()
        sample[{2:'02 条文改写.pdf',3:'03 只换顺序.pdf',4:'04 删页与重复页.pdf'}[i]]=raw
        if i==2:once(out/'new.pdf',raw)
    sample['怎么试.txt']="""页渡练习册  ·  分馆阅览须知

四个 PDF 都是虚构的。每次用 01 作旧版，另选一份作新版。
在页渡勾选「自动迁移」，处理后还可以抽查、撤销、导出副本。
未作决定的笔记会留在旧文件里，不会偷偷写进新版。

02  换了顺序，还改了条文
36 间阅览室，每间 7 处高亮。先看看海棠室。
借期从 13 天变成 18 天，「可以保留座位」前多了一个「不」。
原先的「13 天」也可能出现在另一间阅览室，请同时核对分馆和句子。
点「多条对照」勾选仍然适用的笔记。点「其他位置」可以查看旧说法。
72 处原文保留，144 处改写，36 处展览预约已删除。
改写后的笔记是否还适用由你决定。

03  只有页序变化，另加了封面
252 条理论上全有对应位置。可试试程序怎样处理短句和重复文字。

04  同一页出现两次，也有页整页删除
126 条仍有唯一去处。63 条对应页被删，另 63 条各有两种去处。
对后两类，自动写入任意位置都算冒险。

这套练习为程序化生成的中文演示，无法代表普通论文的迁移比例。
""".replace('\n','\r\n').encode('utf-8-sig')
    zfile=out/'ReadingRoom.zip'
    with zipfile.ZipFile(zfile,'w',compression=zipfile.ZIP_DEFLATED)as bag:
        for k,content in sample.items():
            info=zipfile.ZipInfo(k,(2026,12,27,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            bag.writestr(info,content)
    with zipfile.ZipFile(zfile)as test:assert test.testzip()is None
    print('example',zfile.stat().st_size,sha(zfile))
if __name__=='__main__':
    prepare();demo()
