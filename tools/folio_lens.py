"""Let the user compare rendered excerpts of the source and the verified PDF.

No state from the comparison goes back to the matcher or the writer. Only
objects successfully read from the finished PDF can have a comparison.
"""

from build_offline import digest
from folio_counters import core, replace_once
from folio_line import single_export
from folio_reports import web

CONTRAST = "c822b42156352d8baab50ba430e5a2609fa0715adb43a9a3a62df1a1434ce190"
BRIDGE = "86205f3d8a21364252584a9e7c05e02ee9a3da010c384bd73563a95e23251168"
BASE = "93c63c4dc1af79bd2cff5562432674430fdf0f76fb0eb9a535945e5ac63cca25"


def guarded(data):
    if digest(data) != BASE:
        raise ValueError("Unexpected input for the proof viewer")
    compiler = single_export("lens/lens.js", BRIDGE, "printedMarkWindow")
    compiler += single_export("contrast/contrast.js", CONTRAST, "renderDifference")
    before = "async function writeCopy(session,progress,forZotero=false){"
    stamp = 'check.push({name:nm,p:s.page,body:r.body,author:r.author,kind:r.type,quads:pin?null:q'
    touch = '    const audit=citation.exportAudit(doc.numPages);'
    confirm = '!citation.auditRecord(audit,index,savedMarkMatches(check[index],note)))throw conflict();'
    complete = '    if(!citation.auditComplete(audit))throw Error("导出清单中仍有批注未经核对，已停止导出。");'
    reveal = "  let shown=0,closed=false,index=0,showOriginal=false,zoom=false;"
    stop = '    closed=true;shown++;'
    start = '  listen("proofNext",()=>{if(index+1<order.length){index++;draw()}});'
    cleanup = "\n  let unmount=()=>{};"
    css = '</style>\n<script type="module">'
    result = replace_once(data.decode(), [
        (css, web("folio-lens.css") + css),
        (before, compiler + web("folio-lens.js") + before),
        (stamp, stamp + ',sourceRow:pin||s.tail||forZotero?null:r'),
        (touch, touch + '\n    const marks=new Map();'),
        (confirm, confirm + '\n          const row=check[index].sourceRow;'
         '\n          if(row&&note.pfQuad)marks.set(row,{page:p,points:Array.from(note.pfQuad)});'),
        (complete, complete + '\n    if(marks.size)proofReceipts.set(bytes,marks);'),
        (reveal, reveal + cleanup),
        (stop, stop + 'unmount();'),
        (start, '''  unmount=mountLens(proofSpreads(bytes),project.a.doc,doc,(await engine()).pdf,
    p=>{index=order.indexOf(p);showOriginal=false;zoom=false;void draw()},
    ()=>{shown++;return order[index]},
    row=>{
      const i=project.rows.indexOf(row);
      if(i<0||closed)return;
      cleanup();closeModal();closeSide();resetSearch();mode="all";setView("spread");navigate(i);
      $("focus").focus({preventScroll:true});
    });
''' + start),
    ]).encode()
    if core(result) != core(data):
        raise ValueError("Proof viewer changed the measured matcher")
    return result
