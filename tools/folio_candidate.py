"""Paper proof viewer and an automatic transfer veto. The parent builds stay immutable."""
import json,re,sys,subprocess
from folio_study import ROOT,digest,once,write,text

def viewer():
    code=once(text('leaf.js'),'__SHEET__',json.dumps(text('leaf.html'),ensure_ascii=False))
    code=once(code,'__LEAF_COVER__','false')
    anchor='const frame=root.querySelector(".leafFrame");'
    code=once(code,anchor,anchor+'\n  const details=prepareDetail(root,q);')
    code=once(code,'root.querySelectorAll(".leafCut")','root.querySelectorAll(".leafCut,.leafDetail")')
    code=once(code,'busy("false");\n      describe();','busy("false");\n      describe();details(sheet,session,original);')
    code=once(code,'save.disabled=true;busy("false");','for(const c of q("Details").querySelectorAll("canvas"))c.width=0;\n      save.disabled=true;busy("false");')
    code=once(code,'document.getElementById("leafLaunch").onclick=()=>void previewStudy(true);','')
    return text('enlarge.js')+'\n'+code

def compose():
    original=(ROOT/'dist/Trial-P1.html').read_bytes()
    assert digest(original)=="f119efafbe39c0a85b145efe949549ed2b5213b80738cf21494531d6a3d247fb"
    html=original.decode('utf8')
    code=viewer()
    veto=text('publication.js')
    if re.search(r'</script',code+veto,re.I):raise ValueError('Malformed helper')
    arr='const arr=readyRows().concat(project.rows.filter(r=>liveContact(project,r)||livePassage(project,r)))'
    action='await checkPassages(project,ctl.signal);'
    title='function readingTitle(r,reason){'
    why='function readingHint(r,reason,signals) {'
    edits=[
      ('function carryReady(){',veto+'\nfunction carryReady(){'),
      (arr+';',arr+'.filter(r=>!publicationAlerts.has(r));'),
      (action,action+'await checkPublications(project,ctl.signal);'),
      (title,title+'\n  if(!r.manual&&publicationAlerts.has(r))return publicationAlerts.get(r);'),
      (why,why+'\n  if(!r.manual&&publicationAlerts.has(r))return "页脚未通过核对。这条没有自动带入，请先确认文件、版本和页码。";'),
      ('<span lang="en">Field notes &nbsp; / &nbsp; 01</span>', '<span>黄色表示高亮</span>'),
      ('<h3>没有合适的文件？</h3>', '<h3>先试两条批注</h3><p>点“试迁移 2 条批注”。旧稿的黄色短语各附有一条笔记。新稿的数字和结论变了。你决定哪些高亮和笔记要复制到新稿，不用判断论文写得对不对。选好后可另存 PDF 副本。</p><h3>想试更长的稿件？</h3>'),
      ('  heading.before(line);','  heading.before(line);\n  addLeafLink(control);'),
      ('if(!breakPreview)return openReadingStudy(true);','if(!breakPreview)return previewStudy(true);'),
      ('function paint(){',code+'\nfunction paint(){'),
      ('</head>','<style>\n'+text('leaf.css')+'\n'+text('enlarge.css')+'\n</style>\n</head>'),
    ]
    for a,b in edits:html=once(html,a,b)
    back=html
    for a,b in edits[::-1]:back=once(back,b,a)
    assert back.encode()==original
    scope=[c for c in re.findall(r'<script(?:\s[^>]+)?>(.*?)</script>',html,re.S|re.I)if 'function checkPublications(' in c]
    assert len(scope)==1
    subprocess.run(['node','--check','--input-type=module'],input=scope[0].encode(),check=True)
    return html.encode()

if __name__=='__main__':write(compose(),sys.argv[1])
