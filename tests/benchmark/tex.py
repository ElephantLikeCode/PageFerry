"""Official historic TeX Live guides. No extraction to untrusted paths."""
import io,tarfile,time,json
from urllib.request import urlopen,Request
from fetch import DATA,digest
from pathlib import Path
import fitz
folder=DATA/'texlive'
years=['2022','2024']
languages=['zh-cn','ja','fr','en','de','it','ru','pl']
def inputfile(year,lang):return folder/(year+'-'+lang+'.pdf')
def get(lang,year):
    url=f'https://ftp.math.utah.edu/pub/tex/historic/systems/texlive/{year}/tlnet-final/archive/texlive-{lang}.doc.tar.xz'
    dst=inputfile(year,lang)
    if dst.exists():return
    time.sleep(1.6)
    with urlopen(Request(url,headers={'User-Agent':'PageFerryResearch/0.5'}),timeout=34)as resp:b=resp.read(8800000)
    with tarfile.open(fileobj=io.BytesIO(b),mode='r:xz')as tar:
        names=[a for a in tar.getmembers()if a.isfile()and a.size<14000000 and a.name.endswith('/texlive-'+lang+'.pdf')]
        if len(names)!=1:
            print(year,lang,'unmatched',[n.name.split('/')[-1]for n in tar.getmembers() if n.name.endswith('.pdf')][:4]);return
        raw=tar.extractfile(names[0]).read()
    with fitz.open(stream=raw,filetype='pdf') as pdf:
        if not pdf.is_pdf or not len(pdf):raise ValueError()
        print(year,lang,len(raw),len(pdf),flush=True)
    dst.write_bytes(raw)
    with (folder/'sources.ndjson').open('a')as f:f.write(json.dumps(dict(year=year,lang=lang,url=url,sha=digest(raw),package_sha=digest(b)))+'\n')
if __name__=='__main__':
    folder.mkdir(exist_ok=True)
    for l in languages:
        for y in years:
            try:get(l,y)
            except Exception as e:print(l,y,type(e).__name__,str(e)[:90],flush=True)
