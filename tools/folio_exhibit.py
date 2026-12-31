"""Install a named example in the existing sample selector.
The selected pair follows the normal PDF upload and parsing path.
"""
from pathlib import Path
import subprocess,json,hashlib,shutil,re,sys,base64
from folio_reference_guard import once
root=Path(__file__).resolve().parents[1]
def examples():
    code="""
import {chart}from './tools/folio-shore.mjs';
const cases=["old","same","negation","number","not-after","two-edits"];
const data=[];
for(const key of cases)data.push((await chart(key!=="old",key)).toString("base64"));
process.stdout.write(JSON.stringify(data));
"""
    raw=subprocess.check_output([shutil.which('node') or 'node','--input-type=module','--eval',code],cwd=root)
    vals=json.loads(raw)
    if len(set(vals))!=6:raise ValueError("Six distinct synthetic files required")
    for v in vals:
        data=base64.b64decode(v,validate=True)
        if not data.startswith(b'%PDF-')or len(data)>50000:raise ValueError("Wrong fixture")
    return json.dumps(vals,separators=(',',':'))
def assemble():
    raw=(root/'dist/PageFerry-Review.html').read_bytes()
    if hashlib.sha256(raw).hexdigest()!='32b6d5d519fb456afd309f98aed53bb8cc7882567014e89eb19ce454577c9e2c':
        raise ValueError("Build the reader first")
    js=once((root/'web/folio-shore.js').read_text('utf-8'),'__SHORE_FILES__',examples())
    if '</script'in js.lower():raise ValueError("Bad script marker")
    start='async function harbourExample(fromHome=false){'
    sample='["harbourExample","潮汐簿","断词能接起来，图中的测量地点还一样吗？"],'
    target='else if(id==="harbourExample")void harbourExample(true);'
    patches=[(start,js+'\n'+start),
             (sample,'["shoreExample","海岸记录","高亮没变，前一句却多了 not。这条笔记还适用吗？"],\n    '+sample),
             (target,'else if(id==="shoreExample")void shoreExample(true);\n      '+target)]
    report='id="studyIndex" href="evidence.html"'
    previous='<h3>引文校勘实验版</h3>'
    text84=('<h3>0.12.4　前后文与断词</h3>'
            '<p>在「更多示例」打开《海岸记录》。高亮旁多出一个 not，可能会改变你对这条笔记的判断。'
            '在符合条件的断词行，前后文有改动时会并排标出文字。↵ 只说明原稿在这里换行。</p>'
            '<p>只有主动勾选后才会自动迁移。对两版都保留连字符的长选区，额外检查版次、完整选区、紧邻文字、'
            '重复位置和版面。检查范围有限，仍请核对原页。导出的是副本。</p>'
            '<h3>0.12.2　点改动词回原页</h3><p>试读《潮汐簿》，点带下划线的词查看前后两页。'
            '长图注只给能确定的可见节选画线，预览不改变确认结果。</p>')
    patches.extend([(previous,text84+previous),
                    (report,'id="studyIndex" href="实测对照.html"')])
    badge='#sampleFlag{font-size:13px;color:var(--red);white-space:nowrap}'
    minimum='@media(min-width:520px){.working #sampleFlag:not([hidden]){display:block;font-size:12px;flex:none}}'
    patches.append((badge,badge+minimum))
    text=raw.decode()
    for a,b in patches:text=once(text,a,b)
    check=text
    for a,b in reversed(patches):check=once(check,b,a)
    if check.encode()!=raw:raise ValueError("Unexpected reader change")
    return text.encode()
if __name__=='__main__':
    name=sys.argv[1] if len(sys.argv)==2 else "PageFerry-FieldGuide"
    if not re.fullmatch('[A-Za-z0-9-]{1,50}',name):raise ValueError("Check filename")
    file=root/'dist'/(name+'.html')
    if file.is_symlink()or file.parent.is_symlink():raise ValueError("Clean output required")
    data=assemble()
    if not file.exists():file.open('xb').write(data)
    if file.read_bytes()!=data:raise ValueError("Use another name")
    print(file.name,hashlib.sha256(data).hexdigest())
