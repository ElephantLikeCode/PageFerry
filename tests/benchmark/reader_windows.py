from reader_cues import *
if __name__=='__main__':
    data={}
    for f in sorted(paths('read-only-cues').glob('rv[0-9][0-9].json')):
        v=read(f)
        for k,obj in v['cues'].items():
            s=obj['start'];e=obj['stop'];p=obj['page']
            def small(b,l,r):
                x=max(0,l-109);y=min(len(b['chars']),r+109)
                return dict(i=l-x,n=r-l,x=x,s=''.join(b['chars'][x:y]),g=''.join('1'if z else'0'for z in b['space'][x:y]))
            row=dict(p=p,old=small(v['old'][p],s,e),run=obj['continuous'],op=[])
            for p,l,r,sc in obj['opts']:
                row['op'].append(dict(p=p,sc=sc,**small(v['new'][p],l,r)))
            data[k]=row
    assert len(data)==166
    for j in range(5):
        dump(paths('read-only-cues/window'+str(j)+'.json'),{k:v for k,v in data.items()if (int(k)-1)//34==j})
