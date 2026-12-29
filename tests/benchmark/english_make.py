"""Build a standalone optional English line-end experiment. Public input
files are only data for the browser. No TeX interpreter or dictionary
download is needed. Keep every copyright notice in the patterns file.
"""
from bind40_make import step,h,pins,seal
from pathlib import Path
import hashlib,sys,json
D=Path(__file__).resolve().parent
data='hyph-en-us.txt'
def insert(original,js):
    assert '</script' not in js.lower()
    text=original.decode('utf8')
    slot='async function matchBooks(a,b,progress,signal) {'
    text=step(text,slot,js+'\n'+slot)
    tag='''    row.index=i;
    row.chosen=0;
    row.action="";'''
    text=step(text,tag,'''    if(row.status==="changed"&&await verifyEnglishBreak(a,row,b)){
      row.reason="english_word";row.status="same";row.risks=[];
      row.choices[0].exact=true;row.choices[0].evidence="english_word";
    }
'''+tag)
    text=step(text,'fact.equivalent=row.reason==="soft_break"', 'fact.equivalent=row.reason==="english_word"||row.reason==="soft_break"')
    text=step(text,'  printed_break:"断词','''  english_word:"差别在行尾断词。已核对连续拼法、相邻文字、断词位置和两行的排版。请留意英文复合词。",
  printed_break:"断词''')
    text=step(text,'<title>页渡 PageFerry · PDF 批注迁移</title>','<title>页渡 · 英文断词实验版</title>')
    text=step(text,'<b>页渡</b><span>PageFerry</span>','<b>页渡</b><span>断词实验版</span>')
    return text.encode('utf8')
def prepare():
    raw=(D/data).read_bytes()
    assert h(raw)=='f4ffcd96c5cbc886bdad23f95dcae8edc3cd3620eae62f7946eceda97c4e68f8'
    rule=(D/'english_rule.js').read_text('utf8')
    role='function roleBoundary'+(D/'bind40_bridge.js').read_text('utf8').split('function roleBoundary')[1]
    js=step(rule,'@@TEX@@',json.dumps(raw.decode('ascii')))+'\n'+role
    return js
def build(before,qa,dest):
    script=prepare()
    info=dict(code={t:h((D/t).read_bytes())for t in ['english_rule.js','english_make.py','bind40_bridge.js','bind40_make.py',data]},
        staged={},base=pins,lang='en-US',source='https://github.com/hyphenation/tex-hyphen/blob/5684c0f51c0b81133db2efbe60a408b4155a3ff5/hyph-utf8/tex/generic/hyph-utf8/patterns/tex/hyph-en-us.tex')
    assert not dest.is_symlink()
    for k,f,folder in [('qa',qa,'qa/test.html'),('original',before,'dist/PageFerry.html')]:
        q=dest/folder
        assert q.resolve().is_relative_to(dest.resolve()) and not q.is_symlink()
        q.parent.mkdir(exist_ok=True,parents=True)
        x=f.read_bytes()
        assert h(x)==pins[k]
        data_=insert(x,script)
        seal(q,data_)
        info['staged'][k]=h(data_)
    body=(json.dumps(info,sort_keys=True,separators=(',',':'))+'\n').encode('utf8')
    seal(dest/'experiment.json',body)
    print(h(body),info['staged'])
if __name__=='__main__':build(*map(Path,sys.argv[1:]))
