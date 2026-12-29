"""Supplementary public manuals. No substitution after a failed URL.
Everything except HTTP fetch runs offline, including staging and locking.
"""
from run import *
import urllib.request,urllib.error,urllib.parse,random
from pybuild import stripped,candidates,witness,save_pair,Book,order
root=DATA/'manual-check'
versions=['14.2.0','15.3.0']
manuals='cpp cppinternals gcc gccgo gccint gdc gfc-internals gfortran gm2 libgomp libquadmath lto'.split()
def urls(v,k):return 'https://gcc.gnu.org/onlinedocs/gcc-'+v+'/'+k+'.pdf'
def get():
    root.mkdir(parents=True,exist_ok=True)
    record=root/'inputs.json'
    data=read(record)if record.exists()else{}
    for m in manuals:
        data.setdefault(m,{})
        for v in versions:
            file=root/(v+'-'+m+'.pdf')
            if v in data[m]:
                if data[m][v].get('pages'):assert sha(file)==data[m][v]['sha']
                continue
            url=urls(v,m)
            row={'url':url}
            try:
                req=urllib.request.Request(url,headers={'User-Agent':'PageFerryResearch/0.5 (manual revision check)'})
                with urllib.request.urlopen(req,timeout=45)as res:
                    assert urllib.parse.urlparse(res.geturl()).hostname=='gcc.gnu.org'
                    raw=res.read(12_000_001)
                if len(raw)>12_000_000 or b'%PDF-'not in raw[:150]:raise ValueError('unsupported')
                with fitz.open(stream=raw,filetype="pdf") as book:
                    assert book.is_pdf and len(book)>0 and not book.needs_pass
                    row.update(pages=len(book),sha=digest(raw))
                file.write_bytes(raw)
            except urllib.error.HTTPError as exc:
                if exc.code not in (404,410):raise
                row['error']=int(exc.code)
            data[m][v]=row
            print(v,m,row.get('pages'),row.get('error'),flush=True)
            save(record,data)
            time.sleep(3)
def build():
    data=read(root/'inputs.json')
    log={}
    for i,m in enumerate(manuals):
        a,b=[data[m][v]for v in versions]
        if any('pages'not in q for q in [a,b]):continue
        d=DATA/'pairs'/('gcc%02d'%i);ctrl=DATA/'pairs'/('gct%02d'%i)
        x,y=[root/(v+'-'+m+'.pdf')for v in versions]
        assert [sha(x),sha(y)]==[a['sha'],b['sha']]
        extract=max(a['pages'],b['pages'])>300
        if extract and min(a['pages'],b['pages'])<90:raise ValueError('asymmetric book length')
        with fitz.open(x)as orig,fitz.open(y)as newest,stripped(orig,extract)as old,stripped(newest,extract)as new:
            A=Book(old);sample,kinds=candidates(A,'extra/gcc/'+m)
            B=Book(new)
            choices=[];reject=Counter()
            for pick in sample:
                ans=witness(A,B,pick)
                if isinstance(ans,str):reject[ans]+=1
                elif any(it['page']==ans['page']and it['after']==ans['after']for it in choices):reject['duplicate']+=1
                else:choices.append(ans)
            common=dict(group='edition',personal=False,edition=m,original=[a['sha'],b['sha']],extract=extract,
                        sampled=kinds,source_hash=digest(json.dumps(sample,sort_keys=True)))
            if not(d/'lock.json').exists():save_pair(d,dict(**common,split='manuals',reject=dict(reject)),A,old,new,choices)
            rand=random.Random(int(order('extra-control/gcc/'+m),16))
            seq=[j for j in range(len(old))for _ in range(rand.randrange(3))]
            rand.shuffle(seq)
            with fitz.open()as ctrlbook:
                ctrlbook.new_page(width=520,height=715).insert_text((35,57),'Reordered copy')
                for pno in seq:ctrlbook.insert_pdf(old,from_page=pno,to_page=pno,annots=False,widgets=False,links=False)
                controls=[]
                for item in sample:
                    matches=[j+1 for j,p in enumerate(seq)if p==item['source']]
                    controls.append(dict(source=item['source'],before=item['before'],page=matches[0]if len(matches)==1 else None,
                        kind=['drop','keep','double'][len(matches)],stratum=item['kind'],literal=True,targets=matches,after=item['before'],lines=[1,1]))
                if not(ctrl/'lock.json').exists():save_pair(ctrl,dict(**common,split='manualneg'),A,old,ctrlbook,controls)
            for folder in [d,ctrl]:
                lock=read(folder/'lock.json')
                assert lock['source_hash']==common['source_hash'] and sha(folder/'truth.json')==lock['gold']
                log[folder.name]=sha(folder/'lock.json')
            print(m,len(sample),len(choices),dict(reject),flush=True)
            del A,B
    path=root/'manual-lock.json'
    sealed=dict(measures=log,inputs=sha(root/'inputs.json'),rules=sha(Path(__file__).with_name('manual-study.md')),
       code={k:sha(Path(__file__).with_name(k))for k in ['manual_extra.py','pybuild.py','grade.py']})
    if path.exists():assert read(path)==sealed
    else:save(path,sealed)
    print('pairs',len(log),'lock',sha(path))
if __name__=='__main__':
    if sys.argv[1]=='get':get()
    elif sys.argv[1]=='stage':build()
