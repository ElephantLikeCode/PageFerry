"""Render whole numeric changes without changing any transfer decisions."""
import re
import subprocess
import sys
from pathlib import Path
from folio_study import ROOT, digest, once, write

def compose():
    old = (ROOT / 'dist/Trial-R2.html').read_bytes()
    assert digest(old) == '3ca1b8143524eff442cb25342b45284208312d865c678deb5390a2004523d0bb'
    code = Path(__file__).with_name('display_amounts.mjs').read_text(encoding='utf8').strip()
    assert code.endswith('export {printedQuantities};')
    code = code.removesuffix('export {printedQuantities};').rstrip()
    if re.search(r'</script', code, re.I):
        raise ValueError('Malformed helper')
    # Cues, geometry, comparisons, excerptChange() and the row object are
    # deliberately unmodified. Only paint and the note to readers change.
    a = 'function letterPair(before,after){'
    b = '  return [paint("before"),paint("after"),cues,lead];'
    c = '  return diffs.length===1?letterHint(diffs[0]):"";'
    d = '  clarifyMark(row);'
    edits = [
        (a, code + '\n' + a),
        (b, '''  const amount=printedQuantities.pair(a,b);
  if(amount){
    const ink=t=>esc(amount.pre)+"<mark>"+esc(t)+"</mark>"+esc(amount.post);
    return [ink(amount.before),ink(amount.after),cues,{before:amount.before,after:amount.after}];
  }
''' + b),
        (c, '''  if(diffs.some(d=>/[0-9]/.test(d.before+d.after)))return "";
''' + c),
        (d, d + '\n  printedQuantities.show(row);'),
    ]
    s = old.decode()
    for before, after in edits:
        s = once(s, before, after)
    reverse = s
    for before, after in reversed(edits):
        reverse = once(reverse, after, before)
    assert reverse.encode() == old
    body = [b for b in re.findall(r'<script(?:\s[^>]+)?>(.*?)</script>', s, re.S | re.I) if 'function clarifyMark(' in b]
    assert len(body) == 1
    subprocess.run(['node', '--check', '--input-type=module'], input=body[0].encode(), check=True)
    return s.encode()

if __name__ == '__main__':
    write(compose(), sys.argv[1])
