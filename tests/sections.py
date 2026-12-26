"""A document of paired departments with identical nearby boilerplate.
The oracle is the department that owns the mark, even if its paragraph
is edited. Each printable page has two distinct, explicitly named owners.
There is no answer key in the annotation text. No source PDF is imported.
"""
from pathlib import Path
from collections import Counter
from hashlib import sha256
import json, random, re, sys
import fitz
from shuffle import lines, under
from compare_outputs import read_pdf

groups = ['single','twins','rewrite','deleted']
east = ['Glasgow', 'Bristol', 'London', 'Perth', 'Lima', 'Kobe', 'Vienna', 'Dublin',
        'Bern', 'Oslo', 'Singapore', 'Prague', 'Lisbon', 'Kyoto', 'Hanoi', 'Lyon']
west = ['南京','大连','成都','武汉','深圳','广州','海口','厦门','佛山','南昌','郑州','太原','西安','长沙','泉州','杭州']
def generate(dest, seed=37884):
    rnd = random.Random(seed)
    dest.mkdir(exist_ok=True, parents=True)
    a,b = fitz.open(),fitz.open()
    records,truth={},{}
    order=list(range(32))
    rnd.shuffle(order)
    ids=iter(rnd.sample(range(1000,9980),32))
    for i in order:
        zh=i>=16
        group=groups[(i%16)//4]
        label=(west if zh else east)[i%16]
        n=13+i
        # The alternative is a different service, not another copy of the
        # original work. Both branches have the same surrounding boilerplate.
        if zh:
            roles=[label+'分部的维修人员',label+'分部的采购人员']
            policy=f'请在第{n}号柜台领取工作证。'
            revised=f'请在第{n+22}号柜台领取工作证。'
            alternate='工作证会通过内部邮件寄出。'
            title='入职指南'
            intro='这份指南说明了首次到访本部门时应当完成的手续。'
            prior='收到报到通知后请带好身份证件，按以下要求办理。'
            post='如果有任何疑问，请在工作日向接待人员咨询。'
            tail='第一次到访时请提前预约，工作时间以现场安排为准。'
        else:
            roles=[label+' technical staff',label+' purchasing staff']
            policy=f'Collect your badge from counter {n}.'
            revised=f'Collect your badge from counter {n+22}.'
            alternate='Badges will be delivered by internal mail.'
            title='Orientation handbook'
            intro='This guide describes the steps required on your first visit to this department.'
            prior='Once notified, bring your identification and follow the instructions below.'
            post='If you have any questions, please speak with our staff on a weekday.'
            tail='Arrange your first visit in advance and check the opening hours at reception.'
        key=f'case-{next(ids):04d}'
        records[i]=(key,group,zh,roles,policy,revised,alternate,title,intro,prior,post,tail,rnd.randrange(2))
        truth[key]={'group':group,'page':None,'after':[]}
    for new,book in [(False,a),(True,b)]:
        if new:rnd.shuffle(order)
        for i in order:
            key,group,zh,roles,q,rev,other,title,intro,pre,post,tail,seq=records[i]
            pg=book.new_page(width=592,height=727)
            font="china-s" if zh else "helv"
            def put(y,t,size=12):
                pg.insert_text((50,y),t,fontname=font,fontsize=size)
            put(43,title,18)
            if new:seq^=(i%4)%2
            span=None
            for k in [0,1]:
                role=(k+seq)%2
                y=105+k*298
                put(y,roles[role],16)
                put(y+40,intro)
                put(y+65,pre)
                if role==0:
                    msg=rev if new and group=='rewrite' else '' if new and group=='deleted' else q
                else:
                    msg=q if group=='twins' or new and group!='single' else other
                if msg:
                    put(y+113,msg,13)
                    if role==0:
                        span=fitz.Rect(46,y+88,560,y+128)
                put(y+164,post)
                put(y+189,tail)
            if not span:continue
            line=rev if new and group=='rewrite' else q
            boxes=pg.search_for(line,clip=span)
            assert len(boxes)==1,(line,boxes)
            raw=lines(pg);coords=under(raw,boxes)
            assert ''.join(raw[x][1][j][0] for x,j in coords)==re.sub(r"\s","",line)
            if new:
                truth[key].update(page=pg.number,after=coords)
            else:
                truth[key].update(source=pg.number,before=coords)
                note=pg.add_highlight_annot(boxes)
                note.set_info(title="Reviewer",content=key)
                note.update()
    for name,book in [('old',a),('new',b)]:
        book.save(dest/(name+'.pdf'),garbage=4,deflate=True,no_new_id=True)
        book.close()
    orig=read_pdf(dest/'old.pdf',truth)
    assert len(orig)==32
    assert all(orig[k]==(v['source'],v['before']) for k,v in truth.items())
    (dest/'truth.json').write_text(json.dumps(truth),encoding='utf-8')
    digests=[sha256((dest/(name+'.pdf')).read_bytes()).hexdigest() for name in ['old','new']]
    (dest/'inputs.json').write_text(json.dumps({'input':digests}),encoding='utf-8')
    print('Section fixture',seed,len(truth),digests)
def compare(dest,pdf,flags=None):
    answer=json.loads((dest/'truth.json').read_text(encoding="utf-8"))
    saved=read_pdf(pdf,answer) if pdf and pdf.exists() else {}
    total={g:Counter() for g in groups}
    for k,v in answer.items():
        value=saved.get(k)
        label='held' if value is None else 'misplaced' if v['page'] is None else 'page' if value[0]!=v['page'] else 'exact' if value[1]==v['after'] else 'range'
        if flags:label+='_'+flags.get(k,'unknown')
        total[v['group']][label]+=1
    return total
if __name__=='__main__':
    folder=Path(sys.argv[1])
    if len(sys.argv)==2:generate(folder)
    elif sys.argv[2:]==["--verify"]:
        batch=compare(folder,folder/"batch.pdf")
        after=compare(folder,folder/"each.pdf")
        for name in groups:
            assert set(batch[name]) <= {"exact","held"},(name,batch[name])
            if name in ("rewrite","deleted"):assert batch[name]=={"held":8}
            assert after[name]==({"held":8} if name=="deleted" else {"exact":8}),(name,after[name])
        assert batch["single"]=={"exact":8}
        print('Department owners on the same page:',batch,after)
    else:
        for output in sys.argv[2:]:
            print(Path(output).name,compare(folder,Path(output)))
