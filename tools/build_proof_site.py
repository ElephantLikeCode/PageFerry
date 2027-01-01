"""Build the self-contained proof reader from the checksummed R3 reader."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
DIST = TOOLS.parent / 'dist'
R3 = 'fd37534df30f49fc884bb173153f8f9d21b0141477c0cd3d75b6178e21a4716c'


def source(name):
    return (TOOLS / name).read_text(encoding='utf-8').rstrip()


def assemble(base):
    original = base.read_bytes()
    if hashlib.sha256(original).hexdigest() != R3:
        raise ValueError("Rebuild the R3 parent with tools/proof_reader.py")
    data = original.decode()
    markup = json.dumps(source('proof-sheet.html'), ensure_ascii=False)
    code = '\n'.join(source(f'proof-{part}.js') for part in ('routing', 'render', 'sheet'))
    code = code.replace('__PERSONAL_SHEET__', markup)
    style = source('proof-sheet.css')
    if re.search(r'</script', code, re.I) or re.search(r'</style', style, re.I):
        raise ValueError('Invalid inline resource')

    # These positions are intentionally specific to the frozen R3 source.
    # Each must apply once. The release ZIP retains every parent build step.
    edits = []

    def put(anchor, replacement):
        nonlocal data
        if data.count(anchor) != 1:
            raise ValueError((anchor[:75], data.count(anchor)))
        at = data.index(anchor)
        edits.append((at, anchor, replacement))
        data = data[:at] + replacement + data[at + len(anchor):]

    def before(anchor, body):
        put(anchor, body + anchor)

    def after(anchor, body):
        put(anchor, anchor + body)

    def section(start, end, replacement):
        pos = data.index(start)
        put(data[pos:data.index(end, pos)], replacement)

    before('</head>', '<meta name="pageferry-reader" content="proof-1">\n<style>\n'+style+'\n</style>\n')
    put('把旧稿里的高亮和笔记复制到新稿，另存为副本。','在校样上选出要保留的高亮和笔记，另存一份新稿。')
    put('先选旧版，再选新版。也可以把文件拖到对应的位置。','先选带批注的旧稿，再选新稿。也可以直接拖入。')
    put('?"迁移并核对剩余项":"开始核对";','?"自动迁移并看校样":"打开校样";')
    put('href="实测对照.html" target="_blank" rel="noopener noreferrer">论文实测 ↗',
        'href="proof/report.html" target="_blank" rel="noopener noreferrer">论文实测 ↗')
    before('<button id="moreInfo" class="textLink">','<a class="textLink" href="proof/source.zip" download="PageFerry-Proof-Source.zip">网页源码</a>')
    before('<h3>先试两条批注</h3>', '<h3>用自己的两份 PDF</h3><p>打开校样后，左边看实页，右边选择批注。手机上先看批注和局部，下方是整页。虚线框只提示候选位置。点「带到新稿」后才会选入副本。未选和仅留旧稿的批注都不会写入。大文件可点「预览写入后的副本」查看实际效果。切到「并排」比较原句，切到「旁注」读笔记，切换时保留选择。</p>')
    before('<h3>0.12.5　按选区差异对读</h3>', '<h3>校样版　用自己的论文核对</h3><p>两份文件默认打开校样。并排、旁注和校样共用一份批注清单。论文示例的说明由编者撰写；自己的文件按实际文字、位置和署名显示。选入后另存副本，原文件不会改变。自动迁移仍须主动勾选。</p>')

    put('answer={pre,post,before,after,value,unit};','answer={pre,post,before,after,value,unit,printedAfter:y[0]};')
    put('  return readyRows().filter(matchesMode);',
        '  return readyRows().filter(r=>matchesMode(r)&&!publicationAlerts.has(r)&&!contactDisputes.has(r));')
    put('  q("Own").onclick=()=>{exit();$("restart").click()};','  q("Own").onclick=()=>$("restart").click();')
    after('    count.textContent="副本已生成。点 PDF 中的高亮可读笔记。";', '\n    dirty=total()!==session.rows.length;')
    put('if(project?.isDemo){carryReady();const first=project.rows.find(r=>r.body==="case-0294"&&!r.action);if(first)navigate(first.index)}',
        'if(project?.isDemo){carryReady();const first=project.rows.find(r=>r.body==="case-0294"&&!r.action);if(first)navigate(first.index);showProofDesk()}')
    put('点“抽查”检查原句，再回待办看需要你判断的部分。','点“抽查自动迁移”检查原句，再回待办看需要你判断的部分。')
    # Use the original guard, notification, history and duplicate dialog
    # for *both* interfaces. Choosing a different extent and carrying it is
    # one change. Cancelling an existing-mark warning leaves nothing to undo.
    put('''function approve(row){
  if(!chosen(row)||row.status==="unsupported")return;''','''function approve(row,index=row.chosen,advance=true){
  const target=row.choices[index]?.to;
  if(!target||row.status==="unsupported")return;
  const manual=index===row.chosen?row.manual:!row.preselect||index!==0||row.choices[index].evidence==="manual";''')
    put('''  const take=()=>{closeModal();applyRows([row],r=>r.action="keep")};
  const already=project.rows.some(r=>r!==row&&r.action==="keep"&&spanKey(chosen(r))===spanKey(chosen(row))&&r.type===row.type&&r.body===row.body);
  if(already||row.reason==="duplicate"&&!row.manual){''','''  const take=()=>{closeModal();applyRows([row],r=>{
    if(r.chosen!==index){r.chosen=index;r.secondPage=false;r.manual=manual}
    r.action="keep";
  },advance)};
  const already=project.rows.some(r=>r!==row&&r.action==="keep"&&spanKey(chosen(r))===spanKey(target)&&r.type===row.type&&r.body===row.body);
  if(already||row.reason==="duplicate"&&!manual){''')
    section('function addLeafLink(box){','function paperLeaf(){','')
    put('  addLeafLink(control);','  linkProofButton(control);')
    put('  q("Close").onclick=exit;', '  demoProofTabs(root,exit);')
    after('    if(selected!==-1&&!r.choices[selected])return;', '\n    active=idx;mode="all";resetSearch();')
    put('if(!clicked&&location.hash!=="#leaf"&&!(location.hash===""&&false))return;',
        'if(!clicked&&location.hash!=="#leaf")return;')
    after('  printedQuantities.show(row);','\n  proofAfterPaint();')
    after('async function backHome(){','\n  closeProofSheet();')
    # Open only after successful file comparison and after releasing the
    # abort controller. Demo URLs retain their own hand-authored entrypoints.
    before('''}
listen("swap",()=>{const {A,B}=files;''','''  if(!isDemo&&hasProof(project)){
    try{showProofDesk()}catch{closeProofSheet();toast("本页校样暂时无法打开。已切换到对读。")}
  }
''')
    before('function paint(){', code+'\n')

    reverse = data
    for offset, parent, added in reversed(edits):
        if not reverse.startswith(added, offset):
            raise ValueError('Unexpected change while auditing the reader')
        reverse = reverse[:offset]+parent+reverse[offset+len(added):]
    if reverse.encode() != original:
        raise ValueError('The original reader cannot be recovered')
    scripts = re.findall(r'<script type="module">(.*?)</script>', data, re.S)
    if len(scripts) != 1:
        raise ValueError('Expected the single bundled module')
    subprocess.run(['node', '--check', '--input-type=module'], input=scripts[0].encode(), check=True)
    return data.encode()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', type=Path, default=DIST/'Trial-R3.html')
    parser.add_argument('--output', type=Path, default=DIST/'index.html')
    args = parser.parse_args()
    result = assemble(args.base)
    args.output.parent.mkdir(exist_ok=True, parents=True)
    args.output.write_bytes(result)
    print(hashlib.sha256(result).hexdigest(), len(result), args.output.name)
