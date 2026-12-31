"""Embed the independently built MoonBit caption comparison and its host checks."""
import re,json,subprocess,base64
from pathlib import Path
from folio_reference_guard import once
root=Path(__file__).resolve().parents[1]
def measured_module():
    """Build the original adapter separately. Adding even unrelated public
    APIs to a MoonBit package can renumber its generated local variables.
    Verify identical bytes for the frozen reader, including local names.
    """
    import tempfile,hashlib,shutil
    path='_build/js/release/build/bridge/plates/plates.js'
    expected='5a607a4ee7a86a15a5621926c6ca5c8e3110efe2cf8684696900ff3f6f75e692'
    raw=(root/path).read_bytes()
    if hashlib.sha256(raw).hexdigest()==expected:return raw.decode()
    with tempfile.TemporaryDirectory(prefix='pf-caption-') as name:
        temp=Path(name)
        for part in ('','citation','bridge/plates'):
            folder=root/part
            dest=temp/part
            dest.mkdir(parents=True,exist_ok=True)
            for f in [folder/'moon.pkg',*folder.glob('*.mbt')]:
                if f.name.endswith('_test.mbt') or f.name.endswith('_wbtest.mbt') or f.name in ('zoom_margin.mbt','retained_phrase.mbt'):
                    continue
                shutil.copyfile(f,dest/f.name)
        shutil.copyfile(root/'moon.mod',temp/'moon.mod')
        subprocess.run([shutil.which('moon') or 'moon','build','bridge/plates','--target','js','--release'],cwd=temp,check=True)
        raw=(temp/path).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=expected:
            raise ValueError('Pinned MoonBit compiler or original plate sources not available')
        return raw.decode()
def compiler():
    raw=measured_module()
    body,tail=raw.rstrip().rsplit('\nexport ',1)
    if '</script'in body.lower() or not tail.startswith('{ ') or not tail.endswith(' }'):
        raise ValueError("Unexpected plate module")
    fields={}
    for part in tail[2:-2].split(', '):
        key,name=part.split(' as ')
        if not re.fullmatch(r'[a-zA-Z0-9_$]+',key) or name in fields:
            raise ValueError("Invalid binding")
        fields[name]=key
    if set(fields)!={'plateBook','platePage','plateNote'}:
        raise ValueError("Incorrect set of plate bindings")
    return 'const plateReader=(()=>{\n'+body+'\nreturn {'+','.join(k+':'+v for k,v in fields.items())+'};\n})();\n'

def sample(html):
    raw = subprocess.run(['node',str(root/'tools/folio-caption.mjs')],cwd=root,capture_output=True,check=True)
    pair=json.loads(raw.stdout)
    if len(pair)!=2 or not all(base64.b64decode(s,validate=True).startswith(b'%PDF-')for s in pair):
        raise ValueError('Unexpected fictional harbour sheets')
    script=(root/'web/harbour.js').read_text(encoding='utf-8')
    if '</script' in script.lower():raise ValueError('Unexpected markup')
    script=once(script,'HARBOUR_FILES',json.dumps(pair,separators=(',',':')))
    hook='listen("paperDemo",async()=>{'
    html=once(html,hook,script+'\n'+hook)
    html=once(html,'if(!breakPreview)return jarExample(true);','if(!breakPreview)return harbourExample(true);')
    html=once(html,'蓝罐　·　虚构藏品登记</span><span lang="en">Annotation 02','潮汐簿　·　虚构论文校样</span><span lang="en">Figure 3')
    html=once(html,'新版<small>第 3 页</small>','新版<small>第 6 页</small>')
    html=once(html,'The museum must display the <u>Bristol-<br>glazed</u> bottle …','Readings from the <del>southern</del> bank … independent <u>measure-<br>ments</u> …')
    html=once(html,'The museum must <ins>not</ins> display the <u class="jarTerm">Bristol-glazed</u> bottle …','Readings from the <ins>northern</ins> bank … independent <u>measurements</u> …')
    html=once(html,'多了一个 not，还能展出吗？','南岸变北岸，笔记还适用吗？')
    html=once(html,'试读《蓝罐》','试读《潮汐簿》')
    html=once(html,'    ["jarExample","蓝罐",','    ["harbourExample","潮汐簿","断词能接起来，图中的测量地点还一样吗？"],\n    ["jarExample","蓝罐",')
    html=once(html,'      else if(id==="jarExample")void jarExample(true);','      else if(id==="harbourExample")void harbourExample(true);\n      else if(id==="jarExample")void jarExample(true);')
    return html

def assemble(data):
    html=data.decode()
    host=(root/'web/folio-plates.js').read_text(encoding='utf-8')
    host+='\n'+(root/'web/reading-comparison.js').read_text(encoding='utf-8')
    css=(root/'web/reading-comparison.css').read_text(encoding='utf-8')
    if '</script'in host.lower() or '</style'in css.lower():raise ValueError("Unexpected markup")
    html=html.replace('</style>',css+'\n</style>',1)
    hook='const captionIndexes=new WeakMap();'
    html=once(html,hook,compiler()+host+'\n'+hook)
    hook='await stablePair(a,row,b,target,false)))'
    html=once(html,hook,'await stablePair(a,row,b,target,false)||await checkPlate(a,row,b,target)))')
    html=once(html,'&&firstPageStillFits(r));','&&firstPageStillFits(r)&&plateCanBatch(r));')
    html=once(html,'const msg=other>=0?', 'const plate=plateMessage(r);\n  const msg=plate?plate:marginNote(r)?"高亮文字相同，但摘要里的说法有改动。":other>=0?')
    html=once(html,'  if(grouped)p.append("　",grouped);',
      '  if(grouped)p.append("　",grouped);\n  const link=readingLink(r);\n  if(link)p.append("　",link);')
    html=once(html,'<title>页渡 PageFerry · 摘要核对试用版</title>','<title>页渡 PageFerry · 图注与摘要试用版</title>')
    html=once(html,'出处核对试用版　·　审稿意见和作者回复里的引文可分开核对。','图注与摘要试用版　·　断词和改写分别核对。')
    hook='    if(!loaded.readOnly)await measureFront(loaded,ctl.signal);'
    html=once(html,hook,hook+'\n    if(!loaded.readOnly)await journalNotes(loaded,ctl.signal);')
    # A long bibliography of notes should not require stepping through them
    # one by one to find a changed qualifier or a split figure caption.
    html=once(html,'    return {r,group,clue,words,origin};',
      '''    const caption=!!plateFor(r),abstractEdit=!!marginNote(r);
    if(caption)totals.caption=(totals.caption||0)+1;
    if(abstractEdit)totals.abstractEdit=(totals.abstractEdit||0)+1;
    return {r,group,clue,words,origin,caption,abstractEdit};''')
    html=once(html,'catalog.filter(v=>current==="all"||','catalog.filter(v=>current==="all"||current==="caption"&&v.caption||current==="abstractEdit"&&v.abstractEdit||')
    html=once(html,'{all:"全部",number:"数字有变"', '{all:"全部",caption:"图注断词",abstractEdit:"摘要改写",number:"数字有变"')
    html=once(html,"(current==='origins'?sourceLine(origin):",
      """(current==='caption'||current==='abstractEdit'?'<span class="indexCue">'+esc(readingSummary(r))+'</span>':current==='origins'?sourceLine(origin):""")
    return sample(html).encode()
