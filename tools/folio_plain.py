"""Use only the actual footer for the transfer veto. Clarify ordinary PDF differences."""
import re,sys,subprocess
from folio_study import ROOT,digest,once,write,text
def compose():
    old=(ROOT/'dist/Trial-P2b.html').read_bytes()
    assert digest(old)=='0fc0414af48519f35474f9c185ede16371eef53cf5face5648fdaed0df864e1f'
    s=old.decode()
    line='const l=folioFrontLine(p,grid,i),q=folioFrontLine(p,grid,i+1);'
    code=text('plain_hints.js')
    if re.search(r'</script',code,re.I):raise ValueError('Malformed helper')
    edits=[
      ('async function phraseImprint(book,idx){','async function phraseImprint(book,idx,forVeto=false){'),
      # After a complete, verified physical footer and folio, a second DOI in
      # the body may be the first bibliographic entry in the PDF text order.
      # Ignore only a clean line in the opposite half of the page. Never use
      # this exception to grant positive evidence for a new match.
      (line,line+'''
    if(forVeto&&address&&l.clean&&l.base>p.view[3]/2&&l.base<p.view[3]&&
       !/^[0-9]+ of [0-9]+$/u.test(pageLabel(p,i+1)))continue;'''),
      ('if(p?.raw?.includes("https://doi.org/"))address=await phraseImprint(src,i);',
       'if(p?.raw?.includes("https://doi.org/"))address=await phraseImprint(src,i,i>=3);'),
      ('function describeReading(row){',code+'\nfunction describeReading(row){'),
      ('  describeReading(row);','  describeReading(row);\n  clarifyMark(row);'),
    ]
    for a,b in edits:s=once(s,a,b)
    check=s
    for a,b in edits[::-1]:check=once(check,b,a)
    assert check.encode()==old
    body=[b for b in re.findall(r'<script(?:\s[^>]+)?>(.*?)</script>',s,re.S|re.I)if 'function clarifyMark(' in b]
    assert len(body)==1
    subprocess.run(['node','--check','--input-type=module'],input=body[0].encode(),check=True)
    return s.encode()
if __name__=='__main__':write(compose(),sys.argv[1])
