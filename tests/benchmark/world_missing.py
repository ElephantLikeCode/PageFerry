"""Explain source preflight exclusions without reading any tool results."""
from world_reference import *
import acl_stage
def reasons():
    jobs=read(base/'selection.json')['jobs']
    table=read(base/'versions.json')['items']
    for f in sorted((base/'prepared').glob('*.json')):
        k=f.stem
        previous=read(f)
        if previous['status']!='preparation':continue
        name=jobs[k]['paper']
        files=[base/'source'/('pdf-'+name+'v'+str(table[k][u])+'.pdf')for u in ['start','final']]
        for path in files:
            data,state=clean(path)
            if state!='ok':print(k,state);continue
            with fitz.open(stream=data,filetype='pdf')as doc:
                zeros=[acl_stage.join(lines(p))[0][0][0].count('\0')for p in doc]
                print(k,len(doc),sum(zeros),sum(n>0 for n in zeros),flush=True)
        if(base/'pairs'/k/'old.pdf').is_file():print(k,'roundtrip',flush=True)
if __name__=='__main__':reasons()
