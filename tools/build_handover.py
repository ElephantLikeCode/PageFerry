"""Link an offline handover sheet to PDF readback and the native examples."""
from build_quote import source,library,ROOT
from insert_sections import sections
import argparse,hashlib,re,subprocess
from pathlib import Path

PARENT="85976cee2c9eef709140888353e1cd6582b05990e09fc46660998046a30770e0"

def build(parent):
    base=parent.read_bytes()
    if hashlib.sha256(base).hexdigest()!=PARENT:raise ValueError("Rebuild the locked review edition first")
    page=base.decode()
    changes=[]
    def patch(a,b):
        nonlocal page
        if page.count(a)!=1:raise ValueError((a[:66],page.count(a)))
        i=page.index(a);changes.append((i,a,b))
        page=page[:i]+b+page[i+len(a):]
    def before(a,b):patch(a,b+a)
    def after(a,b):patch(a,a+b)
    def replace_region(start,end,repl):
        if page.count(start)!=1:raise ValueError(start)
        i=page.index(start);j=page.index(end,i)
        patch(page[i:j],repl)
    style=source('handover.css')
    program=sections(patch,before)+library('handover',['handoverStart','handoverAdd','handoverSeal','handoverCount'])+source("handover.js")+"\n"
    if re.search(r'</style',style,re.I)or re.search(r'</script',program,re.I):raise ValueError("Unexpected closure")
    patch('content="proof-2"','content="proof-3"')
    before('</head>','<style>\n'+style+'\n</style>\n')
    before('async function verifyCopy(bytes,b,check){',program)
    # Only collect fields of annotations which passed the ordinary readback check.
    # Do not alter savedMarkMatches, covered glyphs, placement or PDF serialization.
    after('    const audit=citation.exportAudit(doc.numPages);',
          '\n    const bylineRead=check.length<=200000?new Array(check.length):null;')
    before('          const row=check[index].sourceRow;', '''          if(bylineRead){
            bylineRead[index]={by:readText(note.titleObj),body:readText(note.contentsObj),page:p,kind:note.subtype};
          }
''')
    after('    if(marks.size)proofReceipts.set(bytes,marks);','\n    if(bylineRead)handoverCopies.set(bytes,bylineRead);')
    before('    modal("副本已生成",', '''    let sheet;
    try{sheet=handoverSheet(project,bytes,objects)}catch{sheet=null}
    const showReceipt=()=>{
''')
    after('    listen("again",download);listen("afterReport",exportReport);','''
    if(sheet)attachHandover(sheet,showReceipt);
    };
    showReceipt();''')
    patch("只影响这条批注的文字，原件与已有回复保留。","只改副本。修改后保留原署名，请勿当作原话引用。")
    patch("试填只替换这处引用。请核对单位和原意，保存后仍可撤销。","请核对单位和原意。改写后仍保留原署名，保存后可撤销。")
    before('<h3>审稿原文与转引</h3>', '<h3>多人合校与署名</h3><p>在首页试读“三人合校”。下载 PDF 后，点“按署名核对”查看副本中的笔记、改写及尚未迁移的条目。可以另存一份只含组号、页码和结果的交接单。选中“附上署名”会把名字写入交接单。PDF 的署名一直保留。仅当写入记录与回读结果能逐项对上时提供交接单，不核实真实身份。</p>')
    patch("在校样上选出要保留的高亮和笔记，另存一份新稿。","在本机找回高亮，核对笔记里的数字，再另存一份新稿。")
    replace_region('<figure class="specimen studyFig">','  </figure>', '''<figure class="specimen studyFig">
    <figcaption><span>北岸渡口　·　校样示例</span><span>黄色是高亮范围</span></figcaption>
    <div class="variant">
      <span>旧稿<small>第 1 页</small></span>
      <blockquote>晚高峰的<u>平均候船时间</u>为 <span class="timeAmount"><del>18</del> 分钟…</span></blockquote>
    </div>
    <div class="variant revised">
      <span>新稿<small>第 1 页</small></span>
      <blockquote>晚高峰的<u>平均候船时间</u>为 <span class="timeAmount"><ins>12</ins> 分钟…</span></blockquote>
    </div>
    <div class="studyMarginal"><span>旧稿笔记</span><q>引用 18 分钟，注明是晚高峰。</q></div>
    <div class="specimenEnd"><span>还要沿用笔记里的 18 分钟吗？</span><button type="button" id="leadNotes">试核对笔记<span aria-hidden="true">→</span></button></div>
''')
    after('id="citationDemo" title="高亮位置没变，笔记里的 18 分钟还适用吗？">核对笔记</button>',
          '\n      <button type="button" id="teamNotes" title="三人合校后，核对署名和改写">三人合校</button>')
    patch('      <button type="button" id="panelsDemo"', '''      <button type="button" id="moreSamples" aria-haspopup="dialog">更多示例<span aria-hidden="true">…</span></button>
    </div>
    <div hidden inert>
      <button type="button" id="paperDemo">潮位观测</button>
      <button type="button" id="panelsDemo"''')
    patch('找原话</button>\n      <button type="button" id="moreSamples" aria-haspopup="dialog">更多示例<span aria-hidden="true">…</span></button>', '找原话</button>')
    before('    ["pageExample","同页多选",','''    ["paperDemo","潮位观测","用两条批注练习保留原笔记或仅留在旧稿。"],
    ["panelsDemo","重复图注","两张图的文字相同，先找对栈桥。"],
    ["formulaDemo","短公式","符号相同，测量地点可能不同。"],
    ["replyDemo","找原话","作者回复中又出现了审稿原文。"],
''')
    before('document.getElementById("citationDemo").addEventListener("click",', '''document.getElementById("leadNotes").addEventListener("click",()=>{
  if(files.A||files.B){toast("你已经选了文件，先完成这次核对。");return}
  void citationDemo(true);
});
document.getElementById("teamNotes").addEventListener("click",()=>practiceReviews(true));
''')
    patch('<h3>先试两条批注</h3><p>点“试迁移 2 条批注”。', '<h3>先试两条批注</h3><p>在“更多示例”里点“潮位观测”。')
    reverse=page
    for i,a,b in reversed(changes):
        if not reverse.startswith(b,i):raise ValueError('Patch collision')
        reverse=reverse[:i]+a+reverse[i+len(b):]
    if reverse.encode()!=base:raise ValueError('Unexpected change')
    modules=re.findall(r'<script type="module">(.*?)</script>',page,re.S)
    if len(modules)!=1:raise ValueError("Module count")
    subprocess.run(['node','--check','--input-type=module'],input=modules[0].encode(),check=True)
    return page.encode()

if __name__=='__main__':
    opts=argparse.ArgumentParser(description=__doc__)
    opts.add_argument('--base',type=Path,default=ROOT/'dist/PageFerry-Proof.html')
    opts.add_argument('--output',type=Path,default=ROOT/'dist/PageFerry-Review.html')
    args=opts.parse_args()
    if not __debug__ or args.output.resolve()==args.base.resolve():raise ValueError("Use standard Python assertions and separate files")
    page=build(args.base)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_bytes(page)
    print(hashlib.sha256(page).hexdigest(),len(page),args.output.name)
