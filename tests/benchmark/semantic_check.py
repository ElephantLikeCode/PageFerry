from rival import *
def go():
    out=[]
    for k,vs in editions.items():
        g=source(k)
        data=read(g)
        folder=pairs/('pa'+k.split('.')[0])
        book=read(folder/'truth.json')
        rows={t:{x['id'].split('/')[1]:x for x in read(DATA/'scores'/(folder.name+'-'+t+'.json'))['rows'] if x['method']==t}for t in ('pf052','gamma','zotero','pdfanno')}
        with fitz.open(folder/'old.pdf')as a,fitz.open(folder/'new.pdf')as b:
            def normalize(txt):return compact(txt).lower()
            for n,y in enumerate(data['labels']):
                name='case-%04d'%(n+1)
                source_=book[name]['source']
                dest=book[name]['page']
                old=lines(a[source_])
                target=lines(b[dest])if dest is not None else []
                g0=at(old,book[name]['before'])
                original=y['selected_text']
                match=compact(g0)==compact(original)
                g1=at(target,book[name]['after'])if target else ''
                item=dict(pair=k,id=name,source=match,literal=compact(g0)==compact(g1),broken=not bool(g1))
                for t,results in rows.items():
                    row=results[name]
                    item[t]=[row['result'],row['readback']]
                out.append(item)
                if not match or item['broken'] or not item['literal']or any(item[t][0]=='disjoint'for t in rows):
                    print(k[:4],name[-2:],"="if match else original[:32],g0[:38],"=>",g1[:36] or '?',' '.join(item[t][0][:1]+str(int(item[t][1]))for t in rows))
    dump(DATA/'semantic-audit.json',out)
    print('groups',Counter((q['broken'],q['source'],q['literal'])for q in out))
    print('repeated',Counter((q['source'],q['literal'],q['pf052'][0],q['pf052'][1])for q in out))
if __name__=='__main__':go()
