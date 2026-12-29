"""Obtain public US GPO annual editions only. No user files are touched.
The initial 50 MB read guard caught the 2025 title 16 PDF before extraction.
Allow up to 200 MB for this file only. No change of document, panel or rule.
Read the raw files as downloaded. Refuse to replace an existing copy.
"""
from pathlib import Path
import sys,os,hashlib,json,urllib.request,urllib.parse,time,re
root=Path(__file__).resolve().parent/'volumes'
root.mkdir(exist_ok=True)
assert root.resolve()==root
def sha(b):return hashlib.sha256(b).hexdigest()
def get(y,book,ext,via='content'):
    title,vol=book.split('-')
    assert title in ('7','16','21','38','40','47')and vol=='1'and y in (2024,2025)and ext in ('xml','pdf')
    tag=f'CFR-{y}-title{title}-vol{vol}'
    file=root/(tag+'.'+ext)
    url=f'https://www.govinfo.gov/content/pkg/{tag}/{ext}/{file.name}'if via=='content'else f'https://www.govinfo.gov/bulkdata/CFR/{y}/title-{title}/{file.name}'
    if file.is_file():b=file.read_bytes()
    else:
        rq=urllib.request.Request(url,headers={'User-Agent':'PageFerry/1.0 offline PDF interoperability research'})
        with urllib.request.urlopen(rq,timeout=46)as rr:
            assert urllib.parse.urlparse(rr.geturl()).hostname in ('www.govinfo.gov','govinfo.gov')
            limit=200000000 if (title,y,ext)==('16',2025,'pdf')else 50000000
            b=rr.read(limit+1)
            print(rr.status,rr.headers.get('Content-Type'),len(b),flush=True)
        if ext=='pdf':assert b.startswith(b'%PDF-')and b'%%EOF'in b[-4096:]
        else:assert b'<CFR' in b[:6000]and b'<SECTION'in b and b'</CFR'in b[-3000:],str(b[:160])
        assert 100000<len(b)<limit
        with file.open('xb')as out:out.write(b)
        time.sleep(.6)
    print(file.name,len(b),sha(b)[:18],flush=True);return sha(b)
if __name__=='__main__':
 for name in sys.argv[1:] or ['7-1','16-1','21-1','38-1','40-1','47-1']:
    for y in [2025,2024]:
      for e in ['pdf','xml']:
        for via in (['content','bulk']if e=='xml'else['content']):
           try:get(y,name,e,via);break
           except Exception as ex:print(type(ex).__name__,str(ex)[:163],flush=True)
