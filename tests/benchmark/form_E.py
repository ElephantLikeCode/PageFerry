"""Diagnostic variant built from the locked Paper experiment.
Run against marked-up public files only. Produces an uncoupled script
for evaluation, not a release candidate or a change to the prior trials.
"""
import sys,re,json,hashlib
from pathlib import Path
from pen_build import h,step,seal
D=Path(__file__).resolve().parent

def variant(b,extra,show=False):
    assert '</script'not in extra.lower()
    s=b.decode('utf8')
    def change(a,r):
        nonlocal s
        s=step(s,a,r)
    change('function mountedPair(a,i,b,left,right){',
           extra+'\nfunction mountedPair(a,i,b,left,right,physical=false){')
    change('p.dynamic||p.uncertain.length||!left[i]?.startsWith',
        'p.dynamic||(!physical&&p.uncertain.length)||!left[i]?.startsWith')
    change('if(q.rotation||q.dynamic||q.uncertain.length||q.unit!==1||',
        'if(q.rotation||q.dynamic||(!physical&&q.uncertain.length)||q.unit!==1||')
    change('async function mountProgram(a,i,b,j,signal,drawing=false){',
        'async function mountProgram(a,i,b,j,signal,drawing=false,physical=false){')
    change('    mountAssert(!["Group","AA","UserUnit","VP","PresSteps","Dur","Trans","SeparationInfo","BoxColorInfo",',
    '''    if(physical&&node.has(name("Group"))){
      const group=get(node,"Group"),attr=k=>get(group,k);
      mountAssert(group instanceof Dict&&group.keys().every(k=>["Type","S","CS","I"].includes(k.decodeText()))&&
        (!has(group,"Type")||attr("Type")===name("Group"))&&
        attr("S")===name("Transparency")&&attr("CS")===name("DeviceRGB")&&
        (!has(group,"I")||attr("I")===lib.PDFBool.True));
    }
    mountAssert((physical||!has(node,"Group"))&&!["AA","UserUnit","VP","PresSteps","Dur","Trans","SeparationInfo","BoxColorInfo",''')
    change(r'      mountAssert(/(?:^|[\t\n\r ])Q[\n\r][\n\r\t ]*$/u.test(plain[k-1])&&',
    r'''      if(physical&&/(?:^|[\t\n\r ])(?:ET|Q)[\r\n][\n\r\t ]*$/u.test(plain[k-1])&&/^[\t\n\r ]*q[\t\n\r ]/u.test(plain[k]))continue;
      mountAssert(/(?:^|[\t\n\r ])Q[\n\r][\n\r\t ]*$/u.test(plain[k-1])&&''')
    change('samePageProgram(lib,src,i,dst,j,null,null,resources,false,spelling));',
           'samePageProgram(lib,src,i,dst,j,null,null,resources,false,spelling,physical,physical?new Set():null));')
    change('if(!boxes||!paperOnly||drawing||recode||mounted||photos||turnOnly||',
           'if(!boxes||!paperOnly||drawing||recode||photos||turnOnly||')
    # Private Illustrator provenance in a nested form dictionary is not
    # a drawing command. Neither that key nor any old resource is sent
    # to the delivered PDF. Require the same private subtree shape and
    # sealed program, dimensions and images. Also require four paints.
    change('        if(!q.has(k)||!check(p.get(k,true),q.get(k,true))&&',
        '''        if(boxes&&paperOnly&&mounted&&k===Name.of("PieceInfo")&&
           boxForms.has(p)&&boxForms.has(q)&&q.has(k)){
          const studio=node=>{
            const info=node.lookup(k);
            if(!(info instanceof Dict)||info.keys().length!==1)return false;
            const props=info.lookup(Name.of("Illustrator"));
            if(!(props instanceof Dict)||!props.keys().every(n=>["LastModified","Private"].includes(n.decodeText())))return false;
            const data=props.lookup(Name.of("Private"));
            return data instanceof Dict&&data.has(Name.of("AIMetaData"));
          };
          if(studio(p)&&studio(q))continue;
        }
        if(!q.has(k)||!check(p.get(k,true),q.get(k,true))&&''')
    change('    if(verified.get(key))r.sameQuadKey=spanKey(to);',
         '''    if(verified.get(key))r.sameQuadKey=spanKey(to);
    else try{await preservePrintedQuad(a,b,r,from,to,signal)}
         catch{signal?.throwIfAborted()}''')
    change('async function destination(b,s,r){','''async function destination(b,s,r){
  if(r?.transformedQuad&&r.transformedQuad.key===spanKey(s)&&!s.tail&&!s.patch&&checkSpan(b,s))return r.transformedQuad.q;''')
    # An unchanged group is compared recursively. When a form is
    # mounted, admit the writer's other encoding only for equally
    # representable single-precision values on both non-zero edges.
    change('d.has(Name.of("Group"))||d.has(Name.of("OPI"))||d.has(Name.of("PS")))return;',
        '(!mounted&&d.has(Name.of("Group")))||d.has(Name.of("OPI"))||d.has(Name.of("PS")))return;')
    change('if(!quantized(a,b)&&!quantized(b,a))return false;',
           'if(!quantized(a,b)&&!quantized(b,a)&&(!mounted||Math.abs(a-b)>.000015))return false;')
    # Restrict the existing font activation check to double-verified
    # mounted pages in this extension. Never compare approximate pixels.
    change('      if(await fingerprint(prior)!==await fingerprint(actual)){',
        '''      const oldId=await fingerprint(prior),newId=await fingerprint(actual);
      if(oldId!==newId){
        if(trace.checkBoth&&await stablePrint(book,0,b,j,size,false,null,signal,oldId,newId))continue;''')
    change('  const ink=rows.filter(r=>r.strokes);',
    '''  await recoverSheetMarks(a,b,rows,plans,progress,signal);
  const ink=rows.filter(r=>r.strokes);''')
    change('const mount=row.type==="Ink"&&!scan?', 'let mount=row.type==="Ink"&&!scan?')
    change('      let j=mount?.page??scan?.page??pairing[i];',
    '''      if(!mount&&!scan&&row.type!=="FreeText"&&pairing[i]===-1){
        const adjusted=await sheetRoute(a,i,b,signal);
        if(adjusted?.matrix)mount=adjusted;
      }
      let j=mount?.page??scan?.page??pairing[i];''')
    change('row.type!=="Ink"||mount||scan||',
         'row.type!=="Ink"||mount&&!mount.verified||scan||')
    change('    const a=row.paper;\n    const uid=j?',
    '''    const a=row===r&&row.verifiedBox&&row.type==="Text"&&s.patch?
      {...row.paper,rect:row.verifiedBox}:row.paper;
    const uid=j?''')
    # Use the shared validated patch path, leave original input unchanged.
    if show:
        change('页渡 · 图文实验版','页渡 · 整页实验版')
        change('<span>图文实验版</span>', '<span>整页实验版</span>')
        change('  mounted_ink:"','  scaled_note:"整页同比例排印，已核对便签的新位置",\n  scaled_markup:"整页同比例排印，已核对原标记的新位置",\n  mounted_ink:"')
        for prev,next_,n in [
            ('["page_markup","jpeg_markup"', '["page_markup","scaled_markup","jpeg_markup"',3),
            ('["page_markup","rgb_markup"]','["page_markup","rgb_markup","scaled_note","scaled_markup"]',1)]:
            if s.count(prev)!=n:raise ValueError(prev+' '+str(s.count(prev)))
            s=s.replace(prev,next_)
    return s.encode('utf8')

def build(tag):
    assert re.fullmatch(r'route[A-Z]{1,2}',tag)
    out=D/tag
    raw=(D/'form_E.js').read_text('utf8')
    codes={f:h((D/f).read_bytes())for f in ('form_E.js','form_E.py')}
    stamp=dict(base={},code=codes,staged={})
    for k,file,ref in [('qa','qa/test.html','8131232cc3ff50e71c99bdf416eb2bedad5ecd2105cc22790afa95daf252a737'),
      ('original','dist/PageFerry.html','b7b698c22c2f4b66794d87d328b78427e81af1dc87e17f0b4686334d776f1fcc')]:
        val=(D/'editionE'/file).read_bytes()
        assert h(val)==ref
        result=variant(val,raw,k=='original')
        seal(out/file,result);stamp['base'][k]=ref;stamp['staged'][k]=h(result)
    seal(out/'experiment.json',(json.dumps(stamp,sort_keys=True,separators=(',',':'))+'\n').encode())
    print(tag,stamp['staged'])
if __name__=='__main__':build(sys.argv[1])
