from acl_width import *
k,z=next((k,v)for k,v in read(home/'review.json')['cases'].items()if v['number']==23)
for d,files,x in available('hold'):
    if d.name!=k.split('/')[0]:continue
    old=read(d/'truth.json')[k.split('/')[1]]['source']
    new=next(read(path)[k][0]for path in (home/'internal'/d.name).glob('*.json')if k in read(path))
    for f,p in zip(files,[old,new]):
        with fitz.open(f)as pdf:
            print(p,[(x.strip()[:95]) for x in pdf[p].get_text().splitlines()if x.startswith(('Fig','Table','Execution','Accuracy','Average','Number'))][:8])
