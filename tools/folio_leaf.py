"""Add an optional preview of the shipped two-note fixture. Matching code and real-file inputs remain unmodified."""
from folio_study import ROOT,TOOL,digest,text,once,write
import sys,json
def compose(cover=False):
    original=(ROOT/'dist/Trial-C2.html').read_bytes()
    assert digest(original)=="d4e4100914052f5b0d359b3f2176bd9322b68838847ba2502fd1d3617ff68706"
    base=original.decode('utf8')
    shell=json.dumps(text('leaf.html'),ensure_ascii=False)
    code=once(text('leaf.js'),'__SHEET__',shell)
    code=once(code,'__LEAF_COVER__',json.dumps(cover))
    edits=[
      ('<span lang="en">Field notes &nbsp; / &nbsp; 01</span>',
       '<button type="button" id="leafLaunch">看论文校样 →</button>'),
      ('  heading.before(line);','  heading.before(line);\n  addLeafLink(control);'),
      ('function paint(){',code+'\nfunction paint(){'),
      ('</head>','<style>\n'+text('leaf.css')+'\n</style>\n</head>'),
    ]
    html=base
    for old,new in edits:html=once(html,old,new)
    check=html
    for old,new in edits[::-1]:check=once(check,new,old)
    assert check.encode('utf8')==original
    return html.encode('utf8')
if __name__=='__main__':write(compose("--cover" in sys.argv[2:]),sys.argv[1])
