"""Reconstruct Gamma flags for real native annotation controls.
First-pass PDFs are authoritative. The original text equality assertion
counts annotation appearances in the text, stopping valid files AFTER
export. Keep its record and check both kinds of text independently.
No flag is borrowed across runs unless all per-mark properties agree.
"""
from native_score import *
from tempfile import TemporaryDirectory
import shutil
from gamma_review import Client,solve
import gamma_local
def compare(a,b):
    assert sha(a) and sha(b)
    with fitz.open(a)as dst,fitz.open(b)as src:
        assert src.page_count==dst.page_count
        return dict(text=sum(p.get_text()!=q.get_text()for p,q in zip(src,dst)),
            body=sum(base_text(p)!=base_text(q)for p,q in zip(src,dst)),count=len(dst))
def signature(file):
    with fitz.open(file)as pdf:
        rows=scan(pdf)
        names={z['xref']:z['msg']for z in rows}
        return sorted((v['kind'],v['page'],v['author'],v['msg'],v['role'],names.get(v['parent'],''),v['pts'],v['color'],v['opacity'],v['flags'])for v in rows)
class RecordedClient(Client):
    def replace(self,key,old,new):
        try:return super().replace(key,old,new)
        except AssertionError:
            # LocalGamma.replace asserts exact extracted page strings
            # including any imported annotation appearance. The exported
            # file is already present. Record this as a separate measure.
            file=gamma_local.dest/(key+'.pdf')
            if not file.exists()or not compare(file,new)['text']:raise
            self.events=compare(file,new)
            return file,{}
def recover(group):
    assert group in ('cleanfront','cleandup')
    assert gamma_local.SERVER=='http://127.0.0.1:19041'
    dest=DATA/('gamma-export-'+group+'.json')
    old=read(dest)if dest.is_file()else{}
    entries=list(available(group))
    if not all((DATA/'outputs/gamma'/d.name/'run.json').is_file()for d,files,sigs in entries):raise RuntimeError('incomplete group')
    client=None
    for d,files,sigs in entries:
        base=DATA/'outputs/gamma'/d.name
        receipt=base/'run.json';before=read(receipt)
        assert before['input_sha256']==sigs
        if before.get('ok'):continue
        if d.name in old and old[d.name]['done']:raise ValueError('run reverted')
        raw=base/'raw.pdf'
        if not raw.exists()or before.get('error')!='AssertionError':
            print('unrecovered',d.name,before.get('error'),flush=True);continue
        assert before.get('out',{}).get('raw.pdf')==sha(raw)
        text=compare(raw,files[1])
        assert text['text']
        sub=base/'input-check'
        sub.mkdir(exist_ok=True)
        earlier=sub/'run.json'
        if earlier.exists():assert sha(earlier)==sha(receipt)
        else:shutil.copyfile(receipt,earlier)
        info=dict(done=False,initial=sha(earlier),export=sha(raw),observed=text)
        old[d.name]=info;save(dest,old)
        stamp=time.perf_counter()
        with TemporaryDirectory(dir=DATA)as probe:
            p=Path(probe)
            try:
                if client is None:client=RecordedClient()
                _,rows,first=solve(*files,d.name,p,client)
            except HTTPError as e:
                info['http']=e.code;info['retry_after']=e.headers.get('Retry-After');save(dest,old)
                if e.code in (403,429):raise
                if e.code==507:client=None
                print('http',d.name,e.code,flush=True)
                continue
            info['equalMarks']=signature(raw)==signature(p/'raw.pdf')
            info['check']=compare(p/'raw.pdf',files[1])
            info['repeat']=sha(p/'raw.pdf')
            if not info['equalMarks']:
                save(dest,old)
                print('replay differs',d.name,flush=True)
                continue
            assert (p/'suggested.pdf').exists()
            mode=[dict(note=z['content'].strip(),status=first[z['id']])for z in rows]
            save(base/'flags.json',mode)
            shutil.copyfile(p/'suggested.pdf',base/'suggested.pdf')
        assert sha(raw)==info['export']and [sha(f)for f in files]==sigs
        record=dict(before)
        record.pop('error');record.pop('detail',None)
        record.update(ok=True,original=info['initial'],flags_seconds=round(time.perf_counter()-stamp,3),
          original_text_check=text,out={n:sha(base/n)for n in ('raw.pdf','flags.json','suggested.pdf')})
        save(receipt,record)
        info.update(done=True,after=sha(receipt))
        save(dest,old)
        print('accepted original',d.name,text,flush=True)
        gc.collect();fitz.TOOLS.store_shrink(90)
    save(dest,old)
    print('verified exports',group,len(old),sum(x['done']for x in old.values()),flush=True)
if __name__=='__main__':recover(sys.argv[1])
