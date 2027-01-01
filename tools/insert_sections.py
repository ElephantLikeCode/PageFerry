"""Extend the *explicit* original-review chooser. Unclear Chinese reviewer headings can veto automatic choices."""
import base64,hashlib,json
from build_quote import source,library,ROOT

def sections(patch,before):
    before('    if(!isDemo)warnCitations(project);', '    if(!isDemo)checkReviewNames(project);\n')
    patch('function numberedOwner(book,z){','function originalOwner(book,z){')
    patch('if(!words.every(s=>citationText(s)===citationText(quote)))return;',
          'if(!words.every(s=>citationText(s)===citationText(quote)||reviewSpacing(citationText(s),citationText(quote))))return;')
    before('    ["pageExample","同页多选",',
          '    ["riverPractice","江岸手记","两位读者在中文审稿意见里标了四句话，作者回复又引用了这四句。"],\n')
    before('      else if(id==="reviewerPractice")','      else if(id==="riverPractice")void riverDemo(true);\n')
    before('<h3>审稿原文与转引</h3>', '<h3>中文合校</h3><p>打开“更多示例”中的《江岸手记》。同一句出现两次时，先核对是不是同一编号下的审稿原文。中文版仅检查同页明确的“公开评审意见”或“作者回复”和分列的“审稿人 1 意见”这类编号标题。未识别时仍可在并排版选择位置。连字符两侧是英文字母时，会容许连字符后多一个换行空格。</p>')
    code=library('sections',['reviewSpacing','sectionOwner','localOwner'])+source('sections.js')+'\n'
    frames=[]
    for name,stamp in [('old','a43b65047f53f4db72b976f386a05ac147614037b411964867ac6fc7eedd6728'),
                       ('new','cdb35cc1565c945ed8d9b8fc222a38a040e45521751bd67713045beadecc8c0c')]:
        raw=(ROOT/'examples'/('river-'+name+'.pdf')).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=stamp:raise ValueError('Unexpected Chinese fixture')
        frames.append(base64.b64encode(raw).decode())
    code+="""
async function riverDemo(fromHome=false){
  if((fromHome!==true&&location.hash!=="#river")||readingOnly||project||abort||files.A||files.B||$("demo").disabled||exporting)return;
  $("demo").disabled=true;
  try{
    const [a,b]="""+json.dumps(frames)+""".map((t,i)=>new File([from64(t)],
      i?"江岸手记 · 新稿及回复.pdf":"江岸手记 · 原审稿意见.pdf",{type:"application/pdf"}));
    await begin(a,b,false);
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=false}
}
if(location.hash==="#river")window.addEventListener("load",riverDemo,{once:true});
window.addEventListener("hashchange",riverDemo);
"""
    return code
