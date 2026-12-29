"""Compound-aware version. Same eligibility rules, plus vetoes.
Source, derived word list, and standalone app retain the licenses.
"""
from english_make import D,insert,seal,prepare,h,pins,step
from pathlib import Path
import sys,json
def resources():
    home=D/'word-lookup'
    if not home.is_dir():home=D.parents[1]/'assets'/'word-lookup'
    words=(home/'cmu-en-words.dat').read_bytes()
    license=(home/'cmu-en-license.txt').read_bytes()
    assert h(words)=='8da5607abc3ac3d19756626dc5fd7c4c964ddf3a75bf60bf6ed8749d709f5a34'
    assert h(license)=='bd4ce8e44170a5f9f481310ca85c51de3c4f851a65e679b40e603b143bd3542a'
    assert '*/'not in license.decode('ascii')
    codes=prepare()
    veto=(D/'compound_rule.js').read_text('utf8')
    codes=step(codes,'if(!conventionalBreak(pre,post)||','if(!supportedWord(pre,post)||!conventionalBreak(pre,post)||')
    data='/* Derived spelling list from CMUdict (English pronunciations omitted).\n'+license.decode('ascii')+'\n*/\n'
    return data+step(veto,'@@WORDS@@',json.dumps(words.decode('ascii').strip()))+'\n'+codes,h(words),h(license)
def build(before,qa,dest):
    js,w,l=resources()
    info=dict(staged={},base=pins,program={t:h((D/t).read_bytes())for t in
         ['bind40_make.py','bind40_bridge.js','english_make.py','english_rule.js','word_index.py','compound_rule.js','compound_make.py','hyph-en-us.txt']},
         resource=dict(words=w,notice=l,source='https://github.com/cmusphinx/cmudict/tree/74790861f652b15e4ac49015a90074ad62a27690'))
    for k,f,folder in [('qa',qa,'qa/test.html'),('original',before,'dist/PageFerry.html')]:
        q=dest/folder
        assert q.resolve().is_relative_to(dest.resolve())and not q.is_symlink()
        q.parent.mkdir(exist_ok=True,parents=True)
        x=f.read_bytes();assert h(x)==pins[k]
        out=insert(x,js)
        seal(q,out);info['staged'][k]=h(out)
    body=(json.dumps(info,sort_keys=True,separators=(',',':'))+'\n').encode()
    seal(dest/'experiment.json',body)
    print(h(body),info['staged'])
if __name__=='__main__':build(*map(Path,sys.argv[1:]))
