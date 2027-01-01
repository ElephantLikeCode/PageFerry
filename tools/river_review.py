"""A Chinese exercise with public reviews, an author letter and two bylines. Entirely fictional."""
import hashlib,fitz
from pathlib import Path
EXAMPLES=Path(__file__).resolve().parents[1]/'examples'
TITLE=(.06,.18,.20)
TEAL=(.04,.33,.32)
GREY=(.31,.38,.39)
MARKS={
 '分开报告工作日和周末的候船时间':('林川','我负责拆开表格，等你补上周末数据。'),
 '请在方法中说明排队开始的时刻':('孟雨','加在观测流程图前面。'),
 '雨天乘客是否还会在露天栈桥排队':('林川','第二轮访谈里有说明。'),
 '把末班渡船的数据在附表中单列':('孟雨','已核对附表里的站点顺序。')}
def draw(fresh,variant='normal'):
    doc=fitz.open()
    def text(s,x,y,size=14,ink=TITLE):
        assert x+len(s)*size<=551
        p.insert_text((x,y),s,fontname='china-s',fontsize=size,color=ink)
    def sheet(name,n):
        nonlocal p
        p=doc.new_page(width=595,height=790)
        p.draw_line((54,60),(539,60),color=TITLE,width=.7)
        p.draw_line((54,716),(539,716),color=TITLE,width=.5)
        text('江岸手记　　交通观察与方法',54,44,11,TEAL)
        text('第二稿'if fresh else '初稿',492,44,11,GREY)
        text(name,52,111,26)
        text('页渡合校练习　　文章、评审意见和署名均为虚构',54,740,10,GREY)
        text('第'+str(n)+'页',492,740,10,TEAL)
    def reviews(in_reply):
        for i in range(2):
            idx=3-i if fresh and variant=='different'else i+1
            if fresh and variant=='renumber':idx+=5
            if in_reply and variant=='mismatch':idx+=3
            if not in_reply and fresh and variant=='repeat':idx=1
            y=174+i*240
            label='审稿人 '+str(idx)+' 意见'
            if variant=='example':label='示例：'+label
            text(label,54,y,17,TEAL)
            lines=(['建议分开报告工作日和周末的候船时间。','两类乘客使用的入口不同，最好进一步区分。','另外，请在方法中说明排队开始的时刻。']
              if i==0 else['雨天乘客是否还会在露天栈桥排队？','最后一班渡船的等候时间可能受换乘影响。','建议把末班渡船的数据在附表中单列。'])
            for j,line in enumerate(lines):text(line,74,y+39+28*j)
            if in_reply:
                text(['已拆分表格，并补充进站和检票的时间定义。','已补充雨天的观察结果，末班数据见附表。'][i],74,y+146,14,TEAL)
            p.draw_line((55,y+182),(534,y+182),color=(.77,.79,.76),width=.5)
    p=None
    sheet('公开评审意见',1)
    reviews(False)
    if fresh:
        sheet('作者回复'if variant!='fake'else'作者回复的写法举例',2)
        reviews(True)
    else:
        for term,(by,note)in MARKS.items():
            hits=p.search_for(term,quads=True)
            assert len(hits)==1
            a=p.add_highlight_annot(hits[0]);a.set_info(title=by,content=note)
            a.set_colors(stroke=(1,.83,.25)if by=='林川'else(.49,.84,.95))
            a.set_opacity(.65);a.update()
    data=doc.tobytes(garbage=4,deflate=True,no_new_id=True)
    doc.close()
    return data
if __name__=='__main__':
    for name in ('old','new'):
        data=draw(name=='new')
        (EXAMPLES/('river-'+name+'.pdf')).write_bytes(data)
        print(name,hashlib.sha256(data).hexdigest(),len(data))
