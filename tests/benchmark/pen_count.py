"""Same independent audit on all 42 pairs. Neither the paper editions
nor the later editions have been hidden from the authors of this rerun.
"""
from pen_repeat import *
from pen_repeat import prep as prepare
import wrapper_audit as pa
names=['pf096','whole_vector','pixel_mask']
def main():
    p=prepare()
    ref=read(base/'canvas90.json')
    assert p['jobs']==ref['jobs']and signature(base/'canvas90.json')==p['earlier']
    items={}
    for key,j in p['jobs'].items():
        if 'design'in sys.argv and not j['inspection']:continue
        a,b=paths(j)
        sources={name:base/('ink'+name[-2:]+'-'+j['mode'])/(j['id']+'.json')for name in names[:1]}
        if not all(f.is_file()for f in sources.values()):
            if 'partial'in sys.argv:continue
            raise ValueError('waiting for '+key)
        raw={k:read(f)for k,f in sources.items()}
        for n,rec in raw.items():
            archive=p if n=='pf096'else ref
            assert rec['inputs']==[j['source'],j['target']]and rec['app']==archive['reader']
            assert rec.get('output')==(signature(sources[n].with_suffix('.pdf'))if rec.get('output')else None)
        out=base/'wrappers96'/(key+'.json')
        if not out.exists():
            if any(z.get('output')for z in raw.values())or a.stat().st_size+b.stat().st_size>20*2**20:
                subprocess.run([sys.executable,here/'ramcheck.py','3700','26500'],check=True,stdout=subprocess.DEVNULL)
            results=measure(a,b,sources)
            save(out,dict(grade=results,reader={k:signature(f)for k,f in sources.items()},lock=signature(base/'canvas96.json')))
        detail=read(out)
        assert detail['reader']=={k:signature(f)for k,f in sources.items()}and detail['lock']==signature(base/'canvas96.json')
        pa.names=names
        public=pa.summarize(detail['grade'],raw)
        earlier=read(base/'wrappers.json')['items'][key]
        assert earlier['counts']==public['counts']
        for tag in names[1:]:
            assert earlier['labels'][tag]==public['labels'].pop(tag)
        items[key]=dict(mode=j['mode'],phase='design'if j['inspection']else'validation',audit=signature(out),
                        reader=detail['reader'],**public)
        print(key,items[key]['phase'],public['counts'],public['labels']['pf096']['summary'].get('both',0),flush=True)
        fitz.TOOLS.store_shrink(97);gc.collect()
    if len(items)==len(p['jobs']):
        book=dict(lock=signature(base/'canvas96.json'),items=items)
        save(base/'wrappers96.json',book)
        print('done',signature(base/'wrappers.json'),flush=True)
    elif not ('partial'in sys.argv or 'design'in sys.argv):raise ValueError('missing')
if __name__=='__main__':main()
