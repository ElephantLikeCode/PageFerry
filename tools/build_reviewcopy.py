"""Explicit review choices on the same proof-2 engine. No change in the automatic path."""
from build_quote import source,library,ROOT
from pathlib import Path
import base64,hashlib,json,re,subprocess,argparse
PREVIOUS='ee534028ae8df281f5f4ade91e86b683b99a7dac8b6558b32696816705d91232'
def build(previous,extended=True):
    original=previous.read_bytes()
    assert hashlib.sha256(original).hexdigest()==PREVIOUS
    page=original.decode('utf8')
    changes=[]
    def patch(a,b):
        nonlocal page
        if page.count(a)!=1:raise ValueError((a[:82],page.count(a)))
        idx=page.index(a);changes.append((idx,a,b));page=page[:idx]+b+page[idx+len(a):]
    def before(a,b):patch(a,b+a)
    def after(a,b):patch(a,a+b)
    # All insertions involve presentation only, never comparison, preparation
    # of automatic actions, PDF serialization, or the file fingerprint.
    extra=source('reviewcopy.css')
    if re.search(r'</style',extra,re.I):raise ValueError('Unexpected CSS closure')
    before('</head>','<style>\n'+extra+'\n</style>\n')
    sheet='<button id="proofRisks" type="button" hidden></button>'
    action='<button id="reviewHome" type="button" aria-haspopup="dialog" hidden></button>'
    patch(json.dumps(sheet,ensure_ascii=False)[1:-1],json.dumps(sheet+'\n    '+action,ensure_ascii=False)[1:-1])
    before('    const unusual=citationEntries(session),', '''    const routed=pendingReviews(session),route=q("reviewHome");
    route.hidden=!routed.length;
    route.textContent=routed.length?"核对审稿原文 · "+routed.length+" 条待定 →":"";
    route.onclick=()=>reviewPanel(session);
''')
    patch('if(k!==r.chosen&&!proofExtent(session,r))return false;',
        'if(k!==r.chosen&&!proofExtent(session,r)&&!reviewPair(session,r))return false;')
    after('!noteCitations.has(first)&&!noteCitations.has(r)&&',
        '!reviewPair(project,first)&&!reviewPair(project,r)&&')
    before('    const fact=liveCitation(r,session);','    const ref=reviewPair(session,r);\n')
    before('    heading.id="leafHead"+r.index;', '''    if(ref&&!r.byRule)title=r.action==="keep"?
      (r.chosen===ref.home?"已选审稿原文":"已选作者回复中的引文"):r.action==="skip"?"这条仅留在旧稿":"同一句话，新稿里有两处";
''')
    patch('    let line=fact?"":words.change;', '''    let line=ref?"旧稿标在审稿人 #"+ref.owner+" 的评语中。新稿的作者回复也引用了这句话。":fact?"":words.change;''')
    patch('    if(!span){\n      line=r.status===', '    if(!span&&!ref){\n      line=r.status===')
    patch('else if(!fact&&!line&&quotes&&words.after','else if(!ref&&!fact&&!line&&quotes&&words.after')
    patch('else if(!fact&&!line&&r.status!=="same"','else if(!ref&&!fact&&!line&&r.status!=="same"')
    before('if(carry&&extent&&[extent.wide,extent.shorter].every(k=>allow(r,k)))', '''if(ref&&allow(r,ref.home)&&allow(r,ref.other)){
      choices.classList.add("reviewOptions");
      radio(choices,r,ref.home,"审稿原文 · 新稿 "+(ref.h.page+1)+" 页");
      radio(choices,r,ref.other,"作者转引 · 新稿 "+(ref.g.page+1)+" 页");
    }else ''')
    patch('    if(!carry&&r.status!=="unsupported"&&!r.readerHold)','    if(!ref&&!carry&&r.status!=="unsupported"&&!r.readerHold)')
    patch('    if(carry||r.readerHold||r.status==="unsupported")','    if(ref||carry||r.readerHold||r.status==="unsupported")')
    before('<h3>引用核对试用版</h3>', '<h3>审稿原文与转引</h3><p>新版里，同一句话可能既在审稿意见中，也在作者回复里。标题、编号和两处措辞吻合时，校样会列出两个页码供你选择。点“核对审稿原文”还可以一起选入多条，只按稿面编号对应，不推断审稿人身份。没有勾选的条目保持原状。</p>')
    if extended:
        payload=library('pairedvalues',['parallelSlot'])+source('parallel-frame.js')+'\n'
        if re.search(r'</script',payload,re.I):raise ValueError('Invalid extension')
        before('function citationFact(book,r,span,note){',payload)
        patch('    if(!advice)return;\n  }\n  const old=x.numbers[pos]', '''    if(!advice){
      const slot=additionalQuantity(memo,original,updated,x,y);
      if(slot<0)return;
      pos=after=slot;advice="parallel";
    }
  }
  const old=x.numbers[pos]''')
        patch(r'[nN][ \t]*=[ \t]*(?:[0-9]{1,3}',r'[nN][ \t]*(?:<=|>=|[=<>≤≥])[ \t]*(?:[0-9]{1,3}')
        before('f.advice==="adjacent"?"同一句还有其他改动', 'f.advice==="parallel"?"本句改了多个数字。这里只对照笔记提到的一项。":')
        patch('if(!f||f.advice||book!==project||r.type!=="Highlight"', 'if(!f||f.advice||/^[nN]\\s*[<>≤≥]/u.test(f.old.print)||/^[nN]\\s*[<>≤≥]/u.test(f.fresh.print)||book!==project||r.type!=="Highlight"')
    code=library('reviewcopy',['reviewDestination'])+source('reviewcopy.js')+'\n'
    before('    ["pageExample","同页多选",','    ["reviewerPractice","三人合校","三位读者，四条审稿原文，一处笔记里的数字变了。"],\n')
    before('      else if(id==="reviewExample")','      else if(id==="reviewerPractice")void practiceReviews(true);\n')
    demo=[]
    for name,stamp in [('old','2f0f981b9ea03991935a0aaa0abc7a0bb2c1ea9feb36e6234465c064e747ef66'),
                       ('new','3834cf5ffb8a789e077580a00c49a2cc94c99f91c978fce2954dbaf1c7c9d324')]:
        raw=(ROOT/'examples'/('reviewers-'+name+'.pdf')).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=stamp:raise ValueError('Unexpected sample')
        demo.append(base64.b64encode(raw).decode('ascii'))
    code+="""
async function practiceReviews(fromHome=false){
  if((fromHome!==true&&location.hash!=="#reviewers")||readingOnly||project||abort||files.A||files.B||$("demo").disabled||exporting)return;
  $("demo").disabled=true;
  try{
    const [old,now]="""+json.dumps(demo)+""".map((s,i)=>new File([from64(s)],
       i?"三人合校 · 新稿与回复.pdf":"三人合校 · 原稿.pdf",{type:"application/pdf"}));
    await begin(old,now,false);
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=false}
}
if(location.hash==="#reviewers")window.addEventListener("load",practiceReviews,{once:true});
window.addEventListener("hashchange",practiceReviews);
"""
    if re.search(r'</script',code,re.I):raise ValueError('Unexpected code closure')
    before('function makePersonalSheet(session){',code)
    reverse=page
    for i,a,b in reversed(changes):
        if not reverse.startswith(b,i):raise ValueError('Unexpected overlap')
        reverse=reverse[:i]+a+reverse[i+len(b):]
    if reverse.encode('utf8')!=original:raise ValueError('Unexpected difference')
    modules=re.findall(r'<script type="module">(.*?)</script>',page,re.S)
    if len(modules)!=1:raise ValueError('Need one module')
    subprocess.run(['node','--check','--input-type=module'],input=modules[0].encode('utf-8'),check=True)
    return page.encode()
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',type=Path,default=ROOT/'dist/PageFerry.html')
    parser.add_argument('--output',type=Path,default=ROOT/'dist/PageFerry-Proof.html')
    parser.add_argument('--strict-single',action='store_true',help='Reproduce the single-change baseline for comparison')
    args=parser.parse_args()
    if args.base.resolve()==args.output.resolve()or not __debug__:raise ValueError('Keep both parents and assertions')
    data=build(args.base,not args.strict_single)
    args.output.parent.mkdir(exist_ok=True,parents=True)
    args.output.write_bytes(data)
    print(hashlib.sha256(data).hexdigest(),len(data),args.output.name)
