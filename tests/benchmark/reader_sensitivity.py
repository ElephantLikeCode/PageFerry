"""Report reader coordinate sensitivity independently of primary scores."""
from run import *
from statistics import mean
import collections
def main(g):
    by=Counter(); overlap=Counter()
    for d,fs,sig in available(g):
        a,b=[DATA/'outputs'/m/d.name for m in ('margin11','margin')]
        pa,pb=[{z['key']:z for z in read(u/'positions.json')} for u in (a,b)]
        for u in (a,b):
            rec=read(u/'run.json')
            assert rec['input_sha256']==sig and rec['out']['positions.json']==sha(u/'positions.json')
        assert pa.keys()==pb.keys()
        for k,x in pa.items():
            y=pb[k]
            for name,v in zip(('reader','adapted'),[x,y]):
                if 'confirm the two highlights' in v.get('reason',''):by[name+'_split']+=1
            if g.endswith('cross')or g=='crosspaper':continue
            z1,z2=[v['recommended']for v in (x,y)]
            by['total']+=1
            if z1 and z2:
                by['both_recommended']+=1
                by['same_page']+=int(z1['pageIndex']==z2['pageIndex'])
                by['same_lines']+=int(len(z1['rects'])==len(z2['rects']))
            elif z1:by['reader_only']+=1
            elif z2:by['adapted_only']+=1
        if g.endswith('cross')or g=='crosspaper':continue
        one,two=[{t['id']:t for t in read(DATA/'scores'/(d.name+'-'+m+'.json'))['rows']if t['method']==m}for m in ('margin11','margin')]
        assert one.keys()==two.keys()
        for k,x in one.items():
            y=two[k]
            if not x['positive']:continue
            if x['pred'] and x['result']!='exact':
                overlap[x['result']]+=1
                by['reader_wrong']+=1
                for name,v in [('same_page',not x['result']=='page'),('source_ok',x['recovered']),('f90',x['near']),('text_changed_on_import',x['text_adjust']),('adapted_ok',y['result']=='exact'),('one_or_two',x['missing']+x['extra'] in(1,2))]:
                    if v:by['reader_wrong_'+name]+=1
    print(g,dict(by),dict(overlap),flush=True)
    return dict(counts=dict(by),misplacement=dict(overlap))
if __name__=='__main__':
    values={g:main(g)for g in ['qacross','crosspaper','confirmcross','confirm','hold','dev','qacontrol','forms']}
    save(DATA/'reader-sensitivity.json',values)
