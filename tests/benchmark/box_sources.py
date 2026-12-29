"""Public FreeText compatibility sample, local comparison only. Keep all five.
Verify the blob IDs of the public source. No publication of document content.
"""
import json,hashlib,fitz,argparse
from pathlib import Path
from collections import Counter
fitz.TOOLS.mupdf_display_errors(False)
fitz.TOOLS.mupdf_display_warnings(False)
parser=argparse.ArgumentParser(description="Read the five named upstream fixtures from an existing folder. No network.")
parser.add_argument("directory",type=Path)
args=parser.parse_args()
if not args.directory.is_dir():raise ValueError('expected a local directory')
# Git blob IDs disambiguate upstream files, including the two links whose
# upstream HEAD may change. No user PDF can be substituted for a sample.
origin=json.loads(r'''[{"repository_full_name":"mozilla/pdf.js","path":"test/pdfs/annotation-freetext.pdf","ref":"901028623eabe97a7bd611627200d4a3659de4aa","title":"annotation-freetext.pdf","url":"https://github.com/mozilla/pdf.js/blob/901028623eabe97a7bd611627200d4a3659de4aa/test/pdfs/annotation-freetext.pdf","sha":"771fb9f93287a7055a148adeebc79a09da307134","len":114700,"ok":true},{"repository_full_name":"mozilla/pdf.js","path":"test/pdfs/freetext_no_appearance.pdf","ref":"901028623eabe97a7bd611627200d4a3659de4aa","title":"freetext_no_appearance.pdf","url":"https://github.com/mozilla/pdf.js/blob/901028623eabe97a7bd611627200d4a3659de4aa/test/pdfs/freetext_no_appearance.pdf","sha":"567000948ec94a2c2c8e35530ca090e76cd8a7af","len":8932,"ok":true},{"repository_full_name":"mozilla/pdf.js","path":"test/pdfs/freetexts.pdf","ref":"901028623eabe97a7bd611627200d4a3659de4aa","title":"freetexts.pdf","url":"https://github.com/mozilla/pdf.js/blob/901028623eabe97a7bd611627200d4a3659de4aa/test/pdfs/freetexts.pdf","sha":"c4ff346c025124fc3c33a9cbba15d605e108843b","len":59032,"ok":true},{"repository_full_name":"0xabu/pdfannots","path":"tests/FreeText-annotation.pdf","title":"FreeText-annotation.pdf","url":"https://github.com/0xabu/pdfannots/blob/main/tests/FreeText-annotation.pdf","sha":"fae38674f983f12dcbd8b5e7e4bf817336d6e457","len":34872,"ok":true},{"repository_full_name":"pymupdf/PyMuPDF","path":"tests/resources/test_2270.pdf","title":"test_2270.pdf","url":"https://github.com/pymupdf/PyMuPDF/blob/main/tests/resources/test_2270.pdf","sha":"b6a75c1692f6a17ec535d5fbe7754b59d4f4ddc3","len":248984,"ok":true}]''')
p=Path(__file__).resolve().parent
base=p/'ft-originals';base.mkdir(exist_ok=True)
records=[]
for k,v in enumerate(origin):
    source=args.directory/v['title']
    assert source.is_file() and not source.is_symlink() and source.stat().st_size==v['len']
    b=source.read_bytes()
    assert b[:5]==b'%PDF-' and hashlib.sha1(('blob %d\0'%len(b)).encode('ascii')+b).hexdigest()==v['sha']
    name='ft%02d'%k
    dest=base/(name+'.pdf')
    if not dest.exists():dest.write_bytes(b)
    assert dest.read_bytes()==b
    stats=Counter();notes=Counter();detail=Counter()
    with fitz.open(dest)as doc:
        n=len(doc)
        for page in doc:
            for a in page.annots():
                t=a.type[1];stats[t]+=1
                if t=='FreeText':
                    x=a.xref;notes['ft']+=1;notes['text']+=bool(a.info.get('content'))
                    if doc.xref_get_key(x,'AP/N')[0]=='xref':notes['appearance']+=1
                    for key in ['AP/R','DA','IT','RC','AA','A','CL','Rotate','DS','IRT']:
                        if doc.xref_get_key(x,key)[0]!='null':detail[key]+=1
    print(name,n,dict(stats),dict(notes),dict(detail))
    records.append(dict(name=name,record=v,n=n,items=dict(stats),summary=dict(notes),pdf=hashlib.sha256(b).hexdigest()))
assert len(records)==5
receipt=base/'originals.json'
if receipt.is_file():assert json.loads(receipt.read_bytes())==records
else:receipt.write_text(json.dumps(records,ensure_ascii=True,sort_keys=True),encoding='utf8')
