"""Re-read the demonstration with an independent PDF engine."""
import fitz
from pathlib import Path
from shuffle import lines,under
for key in ['desk','phone']:
    with fitz.open("examples/passage-new.pdf")as ref, fitz.open(Path('qa/passage')/(key+'.pdf'))as copy:
        assert len(copy)==len(ref)==2
        for p,r in zip(copy,ref):
            assert p.get_text()==r.get_text()
            mark,=list(p.annots())
            assert mark.type[1]=='Highlight'
            assert mark.info['title']=='林溪'
            assert mark.info['content']==('下次出发前，核对需要带哪几件测量工具。'if p.number==0 else '')
            xs=lines(p)
            selected=under(xs,[fitz.Quad(mark.vertices[i:i+4]).rect for i in range(0,len(mark.vertices),4)])
            text=''.join(xs[i][1][j][0] for i,j in selected)
            assert text==('每次退潮后，在第一块礁石旁做一个不易被海水抹去的记号，'if not p.number else '等到下次退潮，测量水温和盐度，填写观测记录并注明时间。'),text
    print(key,'two exact ranges, one note, original text unchanged')
