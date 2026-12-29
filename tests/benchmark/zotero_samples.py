"""Anonymous inventory of the Zotero project's small PDF fixtures, never uploads.
Pinned official files. For testing only, not for inclusion in distributions."""
from pathlib import Path
import sys,re,urllib.request,urllib.parse,hashlib,json
from collections import Counter
here=Path(__file__).resolve().parent
data=here/'zotero-data'
files=[["document-worker","ce942b01a54c0dedc343799a0f1f1221f01cbb74","test/fixtures/pdf/full/1.pdf",927400,"9a17207ea040f018e933e0c4e85300e8f2c17ff4"],["document-worker","ce942b01a54c0dedc343799a0f1f1221f01cbb74","test/fixtures/pdf/full/2.pdf",184292,"1e19b739f6e296dd1b38f71f20bf9152e6d9f6d1"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/duplicatesMerge_JSTOR_1.pdf",233296,"1a358a1f1a4452a7640571ed967b41ab79721bfd"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/duplicatesMerge_JSTOR_2.pdf",233297,"28ffd061145a6973ddf83fb8a9412420963bc360"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/duplicatesMerge_annotated_1.pdf",26866,"fb828cb8d7d6a4fd313cc8957411dc8b47f71f36"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/duplicatesMerge_annotated_2.pdf",31442,"fab0d38d61a3d2ead27f3ca33f682fe59512a988"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/duplicatesMerge_annotated_3.pdf",26548,"4bba84e41582917fc93c147dc9ced10a94b43512"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/duplicatesMerge_empty_new_md5.pdf",80613,"1d9bf54786ac87a2dacbeeb7079e099b519c2a07"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/duplicatesMerge_notAnnotated.pdf",22463,"0a25ff12e958700ca63fb8973cc1268999f5736f"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/duplicatesMerge_test_new_md5.pdf",22506,"877614deb8ed79f8104b7927b85d80bebee401ee"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/empty.pdf",79799,"f4eedfef8edd599d54203f5e58fd8863a02c8f0c"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/recognizePDF_test_DOI.pdf",9566,"8b75beea173c7e46a2f41ee59a97bbec7833ca4a"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/recognizePDF_test_arXiv.pdf",91250,"28d78b5ca9ee7e83aa6ced5a1221293c0c26f7ae"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/recognizePDF_test_title.pdf",184292,"1e19b739f6e296dd1b38f71f20bf9152e6d9f6d1"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/search/baz.pdf",12373,"1b3c8d860f61b27281d50bc535b6e0bd8b93691f"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/test.pdf",21881,"2fd6020815ca6286a7c2c22e757a0453c102218f"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/wonderland_long.pdf",183685,"7cfc491d8f2f74bf3e318eb2f3ec33474256b156"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/wonderland_short.pdf",87633,"ebd559cd73317f82b5ef71ab35ed4cfa6931e782"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/wonderland_short_watermarked_1.pdf",88522,"a2fcbe8914a65888301e5f6a1fcaa511535a8dd1"],["zotero","d2eb57063907a3dcbaba0f507463989e38339617","test/tests/data/wonderland_short_watermarked_2.pdf",88569,"4fea7ee2c50915b9c1af33224a144e940cbdfb20"]]
def fp(raw):return hashlib.sha256(raw).hexdigest()
def get(i,entry,allow):
    repo,commit,slug,nb,sha=entry
    assert repo in ('zotero','document-worker')and slug.startswith('test/')and slug.endswith('.pdf')and '..'not in slug
    loc=data/('z%02d.pdf'%i)
    if not loc.exists():
        if not allow:return
        url='https://raw.githubusercontent.com/zotero/'+repo+'/'+commit+'/'+slug
        with urllib.request.urlopen(url,timeout=25)as req:
            assert urllib.parse.urlsplit(req.geturl()).hostname=='raw.githubusercontent.com'
            blob=req.read(nb+1)
    else:blob=loc.read_bytes()
    assert len(blob)==nb and nb<1024**2 and hashlib.sha1(('blob %d'%nb).encode()+b'\0'+blob).hexdigest()==sha and b'%PDF-'in blob[:500]
    if not loc.exists():
        with loc.open('xb')as f:f.write(blob)
    return loc
def inventory():
    import fitz
    for i,e in enumerate(files):
        loc=get(i,e,False)
        if not loc:continue
        with fitz.open(loc)as d:
            marks=Counter();a=z=t=0
            for p in d:
                for v in p.annots()or[]:
                    marks[v.type[1]]+=1;a+=bool(v.info.get('title'))
                    z+=d.xref_get_key(v.xref,'Zotero:AuthorName')[0]=='string'
                    t+=d.xref_get_key(v.xref,'Zotero:Tags')[0]=='string'
            if marks:print(loc.stem,len(d),sum(marks.values()),a,z,t,dict(marks),flush=True)
if __name__=='__main__':
    if sys.argv[1]=='scan':inventory()
    elif sys.argv[1]=='get':
        data.mkdir(exist_ok=True)
        for i,e in enumerate(files):
            try:get(i,e,True)
            except Exception as err:print(i,type(err).__name__,flush=True)
        print('local files',len(list(data.glob('z*.pdf'))))
