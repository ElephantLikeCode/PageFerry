"""Publicly authored training workbook. No material from external PDFs."""
from run import *
import zipfile,io
assert DATA.name=='branches'
src=DATA/'example/ReadingRoom.zip'
out=Path('dist/ReadingRoom-plus.zip')
with zipfile.ZipFile(src)as z:
    docs={k:z.read(k)for k in z.namelist()}
    assert len(docs)==5
title='怎么试.txt'
text=docs.pop(title).decode('utf-8-sig').replace('\r\n','\n')
text=text.replace('四个 PDF','五个 PDF').replace('这套练习为','''05  只改了名称，再换页
这套演示里，同一间阅览室换了称呼。36 间阅览室的登记编号和条款保持一致。
打开「按名称核对」。每个名称对应一组 7 条批注。只有当同一对象的笔记仍然适用时，才勾选那一组。
可以先只勾一组试试，保留后点「撤销」。练习里名称的对应关系已知，实际使用中不能从改名本身推断身份。
未勾选的仍留在待办。「查看笔记」可以读原评论。这一步属于人工确认。

这套练习为''')
key=DATA/'pairs/mblabel/new.pdf'
assert read(DATA/'pairs/mblabel/lock.json')['input_sha256'][1]==sha(key)
docs['05 名称变更.pdf']=key.read_bytes()
docs[title]=text.replace('\n','\r\n').encode('utf-8-sig')
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED)as z:
    for k,v in docs.items():
        entry=zipfile.ZipInfo(k,(2026,12,27,0,0,0))
        entry.compress_type=zipfile.ZIP_DEFLATED
        z.writestr(entry,v)
with zipfile.ZipFile(out)as z:
    assert z.testzip()is None
    assert len(z.namelist())==6
    for k in z.namelist():
        if k.endswith('.pdf'):
            with fitz.open(stream=z.read(k),filetype='pdf')as doc:
                print(k,len(doc),sum(len(list(p.annots()))for p in doc))
print(out.stat().st_size,sha(out))
