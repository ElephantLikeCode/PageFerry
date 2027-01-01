"""Offline overlay on the reproducible proof-1 reader. Fail closed on any version drift."""
from pathlib import Path
import argparse,base64,hashlib,json,re,subprocess

TOOLS=Path(__file__).resolve().parent
ROOT=TOOLS.parent
PARENT='be125e0206426c332495db9cd42c96b4cfbf46ee5c2a8bb5d639a5c7d037d6da'

def source(path):
    return (TOOLS/path).read_text(encoding='utf-8').rstrip()

def library(package,names):
    bridge=ROOT/f'_build/js/release/build/bridge/{package}/{package}.js'
    body,exports=bridge.read_text(encoding='utf-8').strip().rsplit('\nexport ',1)
    pairs=re.findall(r'([\w$]+) as ([A-Za-z]\w+)',exports)
    if sorted(name for sym,name in pairs)!=sorted(names) or re.search(r'^(?:import|export)\s',body,re.M):
        raise ValueError('Invalid standalone MoonBit bridge')
    members=','.join(name+':'+sym for sym,name in pairs)
    return 'const {'+','.join(names)+'}=(()=>{\n'+body+'\nreturn {'+members+'};\n})();\n'

def build(parent):
    baseline=parent.read_bytes()
    if hashlib.sha256(baseline).hexdigest()!=PARENT:
        raise ValueError('Please first rebuild the unmodified proof-1 reader')
    page=baseline.decode('utf-8')
    changes=[]
    def patch(here,new):
        nonlocal page
        if page.count(here)!=1:raise ValueError((here[:120],page.count(here)))
        at=page.index(here)
        changes.append((at,here,new))
        page=page[:at]+new+page[at+len(here):]
    def before(key,text):patch(key,text+key)
    def after(key,text):patch(key,key+text)
    def change(part,key,text):
        pos=page.index(part)
        other=page.index(key,pos)
        prefix=page[pos:other]
        patch(prefix+key,prefix+text)

    payload=library('bounds',['quoteEnclosure','citationSlot','citationEdge'])+source('enclose.js')+'\n'+source('note-claims.js')+'\n'
    patch('content="proof-1"', 'content="proof-2"')
    patch('href="proof/report.html"', 'href="proof/compare.html"')
    before('<h3>校样版　用自己的论文核对</h3>',
           '<h3>引用核对试用版</h3><p>从首页的“核对笔记”试读北岸渡口，也可以选自己的两份 PDF。校样会单列笔记引用的数值与新稿不同之处。点“试填新值”先预览，保存后才会改副本。记录旧值的笔记可原样保留。比较符号、单位和数字指的是同一回事吗？请回到原句确认。</p>'
           '<p>检查范围包括能明确对应的常用单位、百分数及部分 n 和 p 值。多项同时变化、标记跨页、疑似重复等情况可能没有提示。切换位置后请重新检查。对版本可查的论文，勾选自动迁移后也会核验标记两边的文字和写入位置。</p>')
    patch('(passage?passageRisk(row):riskyContact(row))', '(passage==="enclosure"?enclosureRisk(row):passage?passageRisk(row):riskyContact(row))')
    for scope in ('book','project'):
        p='liveContact('+scope+',r)||livePassage('+scope+',r)'
        after(p,'||liveEnclosure('+scope+',r)')
    before('await checkPublications(project,ctl.signal);','await checkEnclosures(project,ctl.signal);')
    after('function readingTitle(r,reason){','\n  if(r.byRule&&enclosureChecks.has(r))return "原文和两侧的段落都能对应";')
    after('function readingHint(r,reason,signals) {','\n  if(r.byRule&&enclosureChecks.has(r))return "已核对论文编号和版本。高亮两侧各有一段只出现一次的文字，原标记与新位置都经过回读。";')

    before('    active=0;mode="all";dirty=false;log=[];resetReviewView();','    if(!isDemo)warnCitations(project);\n')
    patch('filter(r=>!publicationAlerts.has(r));','filter(r=>!publicationAlerts.has(r)&&!noteCitations.has(r)&&!citationBlocked.has(r));')
    after('function readingTitle(r,reason){','\n  if(liveCitation(r)&&!publicationAlerts.has(r))return "笔记中的数值与新稿不同";')
    after('function readingHint(r,reason,signals) {','\n  const link=liveCitation(r);if(link&&!publicationAlerts.has(r))return "笔记写着 "+link.tag.print+"，新稿此处是 "+link.fresh.print+"。写入前请核对引用。";')
    # A linked note is withheld in automatic, bulk and restore flows. The
    # edit below is one ordinary undoable operation, with duplicate checking.
    payload+=source('note-panel.js')+'\n'
    before('<button type="button" id="slipsDemo"',
           '<button type="button" id="citationDemo" title="高亮位置没变，笔记里的 18 分钟还适用吗？">核对笔记</button>\n      ')
    pair=[]
    for side,digest in [('old','2dbc93619adc06da970c184feb7c0b85bfa59def266b3e752f6a4dc64c8461fa'),
                        ('new','afa648471573335948f8030733eecec1820877438b172de8056e392625e38f88')]:
        sample=(ROOT/'examples'/('harbour-'+side+'.pdf')).read_bytes()
        if hashlib.sha256(sample).hexdigest()!=digest:raise ValueError('Sample digest mismatch')
        pair.append(base64.b64encode(sample).decode('ascii'))
    payload+="""
async function citationDemo(fromHome=false){
  if((fromHome!==true&&location.hash!=="#citations")||project||abort||readingOnly||
      files.A||files.B||$("demo").disabled||exporting)return;
  $("demo").disabled=$("citationDemo").disabled=true;
  try{
    const [old,now]="""+json.dumps(pair)+""".map((s,i)=>new File([from64(s)],
      i?"北岸渡口 · 修订稿.pdf":"北岸渡口 · 观测初稿.pdf",{type:"application/pdf"}));
    await begin(old,now,false);
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("citationDemo").disabled=false}
}
document.getElementById("citationDemo").addEventListener("click",()=>citationDemo(true));
if(location.hash==="#citations")window.addEventListener("load",citationDemo,{once:true});
window.addEventListener("hashchange",citationDemo);
"""
    extra=source('note-panel.css')
    if re.search(r'</style',extra,re.I):raise ValueError('Unsafe style sheet')
    before('</head>','<style>\n'+extra+'\n</style>\n')
    patch('function approve(row,index=row.chosen,advance=true){',
          'function approve(row,index=row.chosen,advance=true,proposedNote=row.body){')
    change('function approve(row,','    r.action="keep";','    r.body=proposedNote;r.action="keep";')
    change('function approve(row,','r.body===row.body);','r.body===proposedNote);')
    # The sheet markup lives inside a JS string. Retain its serialization.
    shell=source('proof-sheet.html')
    intro='<p id="proofNotice" hidden></p>'
    risk='<button id="proofRisks" type="button" hidden></button>'
    if shell.count(intro)!=1:raise ValueError('Wrong sheet')
    patch(json.dumps(shell,ensure_ascii=False),json.dumps(shell.replace(intro,intro+'\n    '+risk),ensure_ascii=False))
    change('function sheetGroups(rows){','if(prev?.length===1&&',
           'if(prev?.length===1&&!noteCitations.has(first)&&!noteCitations.has(r)&&')
    change('function makePersonalSheet(session){','    const words=proofWords(session,r,span,extent);',
           '''    const fact=liveCitation(r,session);
    const words=proofWords(session,r,span,extent);''')
    before('    heading.id="leafHead"+r.index;', '''    if(fact&&!publicationAlerts.has(r)&&!contactDisputes.has(r)&&
       !["duplicate","review_context","reused","heading_change"].includes(reason)){
      title=r.choices.length>1?"候选原句与笔记的数值不同":"笔记和新稿的数值不同";
    }
''')
    change('function makePersonalSheet(session){','    let line=words.change;',
        '''    if(fact)section.append(citationComp(r,fact));
    let line=fact?"":words.change;''')
    change('function makePersonalSheet(session){','else if(!line&&quotes&&words.after', 'else if(!fact&&!line&&quotes&&words.after')
    change('function makePersonalSheet(session){','else if(!line&&r.status!=="same"&&!r.byRule&&quotes', 'else if(!fact&&!line&&r.status!=="same"&&!r.byRule&&quotes')
    before('    if(!r.readerHold&&!r.readerLocked&&!r.strokes&&r.status!=="unsupported")\n      links.append',
       '''    if(carry&&canReviseCitation(session,r,fact)){
      const tryIt=control("试填新值…",()=>editCitation(session,r,fact),"citeRevise");
      tryIt.title="预览替换笔记中的 "+fact.tag.print+"，确认后才选入副本";links.append(tryIt);
    }
''')
    before('    const batch=visibleBatch();\n    q("proofBatch")', '''    const unusual=citationEntries(session),toRead=unusual.filter(item=>!item.r.action).length;
    const risks=q("proofRisks");risks.hidden=!unusual.length;
    risks.textContent=unusual.length?(toRead?"核对笔记中的数值 · "+toRead+" 条待定":"查看核对记录 · "+unusual.length+" 条")+" →":"";
    risks.onclick=()=>openCitations(session,jump);
    const carried=unusual.filter(item=>item.linked&&item.r.action==="keep").length;
    if(carried)counter.textContent+=" 其中 "+carried+" 条笔记仍有数值差异。";
''')
    if re.search(r'</script',payload,re.I):raise ValueError('Inline closing tag')
    before('function carryReady(){',payload)
    verify=page
    for at,sourceText,replacement in reversed(changes):
        if not verify.startswith(replacement,at):raise ValueError('Broken reversible placement')
        verify=verify[:at]+sourceText+verify[at+len(replacement):]
    if verify.encode('utf-8')!=baseline:raise ValueError('Unexpected change to base')
    scripts=re.findall(r'<script type="module">(.*?)</script>',page,re.S)
    if len(scripts)!=1:raise ValueError('Expected a single inline module')
    subprocess.run(['node','--check','--input-type=module'],input=scripts[0].encode(),check=True)
    return page.encode()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',type=Path,default=ROOT/'dist/index.html')
    parser.add_argument('--output',type=Path,default=ROOT/'dist/PageFerry.html')
    args=parser.parse_args()
    if args.base.resolve()==args.output.resolve():raise ValueError('Keep the base reader intact')
    result=build(args.base)
    args.output.parent.mkdir(exist_ok=True,parents=True)
    args.output.write_bytes(result)
    print(hashlib.sha256(result).hexdigest(),len(result),args.output.name)
