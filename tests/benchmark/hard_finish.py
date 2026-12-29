"""Independent decisions for the 41 exploratory trials. Coordinates index
the ordered visible glyphs, zero-based and half open. No tool output is read."""
from hard_key import *
from collections import defaultdict
# Two French and Japanese illustration labels moved and were renumbered.
# Use the unchanged dialogue and the language identifier; 0 would be wrong.
disambiguate={'H32':4,'H38':4}
# Preserve both sentences even when a comparison or a table is inserted.
# The conclusion ends before new prospects, and the introductory pronoun
# belongs to the reworded comparison. H05 was a partial selection and
# retains its cutoff. Use glyph indices only; do not ship any excerpts.
changed={
 'H04':[(2,2568,2734),(3,1222,1279)],'H05':[(3,1222,1295)],
 'H18':[(9,1850,2888)],'H20':[(9,2430,2530)],'H22':[(9,2430,2888)],
 'H23':[(5,764,857)],'H24':[(4,3330,3382)],'H28':[(5,3122,3542),(6,664,764)]}
def make(name,group,tests,table_):
    id=list(table_)[int(name[2:])];key=('hard' if group=='qahard'else 'flow')+name[2:]
    path=pairs/key
    if (path/'lock.json').is_file():return
    path.mkdir(exist_ok=True,parents=True)
    truth={}
    files=[qa.file(id,v)for v in ['v1','']]
    with fitz.open(files[0])as d,fitz.open(files[1])as g,fitz.open()as a,fitz.open()as b:
        for v,z in ((a,d),(b,g)):v.insert_pdf(z,annots=False,widgets=False,links=False)
        A=Book(a);B=Book(b)
        for tag,item in tests:
            x=item['x'];assert A.check(x),tag
            if tag in changed:
                choices=[dict(page=i,pts=[list(p)for p in B.sheets[i][1][j:k]])for i,j,k in changed[tag]]
            else:
                choices=[item['options'][disambiguate.get(tag,0)]]
            for y in choices:assert B.check(y),(tag,y['page'])
            ref='case-%04d'%int(tag[1:])
            bbox=boxes(A.text[x['page']],x['pts'])
            pg=a[x['page']]
            m=pg.add_highlight_annot([t.quad for t in bbox])
            m.set_info(title='Reader',content=ref)
            a.xref_set_key(m.xref,'NM',fitz.get_pdf_str('review-'+ref))
            m.update()
            y=choices[0]
            literal=compact(at(A.text[x['page']],x['pts']))==compact(''.join(at(B.text[t['page']],t['pts'])for t in choices))
            refobj=dict(source=x['page'],page=y['page'],before=x['pts'],after=y['pts'],literal=literal,
                kind='split'if len(choices)>1 else 'revision'if tag in changed else 'repeated'if item['source_n']>1 else 'new_copy',
                lines=[len(bbox),sum(len(boxes(B.text[j['page']],j['pts']))for j in choices)])
            if len(choices)>1:refobj['tail']=choices[1]
            truth[ref]=refobj
        for doc,f in ((a,'old.pdf'),(b,'new.pdf')):
            (path/f).write_bytes(doc.tobytes(garbage=3,deflate=True,no_new_id=True))
        with fitz.open(path/'old.pdf')as v,fitz.open(path/'new.pdf')as w:
            titles=[]
            for p in v:
                for mark in p.annots():
                    k=mark.info['content']
                    assert points_in(lines(p),rects(mark))==truth[k]['before']
                    titles.append(k)
            assert sorted(titles)==sorted(truth)
            assert [lines(p)for p in w]==B.text
        save(path/'truth.json',truth)
        lock=dict(group='edition',edition=id,origin=name,split=group,n=len(truth),personal=False,
            pages=[len(a),len(b)],strata=dict(Counter(z['kind'] for z in truth.values())),original=[sha(p)for p in files],
            gold=sha(path/'truth.json'),input_sha256=[sha(path/i)for i in ('old.pdf','new.pdf')])
        save(path/'lock.json',lock)
        print(key,lock['strata'])
def main():
    trials=read(out/'picks.json')
    assert len(trials)==41
    table_=qa.chosen()
    tasks=defaultdict(list)
    for k,t in trials.items():
        group='qacross' if len(changed.get(k,[]))>1 else 'qahard'
        tasks[t['pair'],group].append((k,t))
    for (name,group),items in tasks.items():make(name,group,items,table_)
    lock=out/'freeze.json'
    seal=dict(plan=sha(DATA/'hard-plan.md'),options=sha(out/'picks.json'),scan=sha(DATA/'hard_key.py'),key=sha(DATA/'hard_finish.py'),
        build=sha(DATA/'manual-test.html'),pairs={})
    n=0
    for (name,group),items in tasks.items():
        key=('hard' if group=='qahard'else 'flow')+name[2:]
        f=pairs/key/'lock.json';n+=read(f)['n']
        seal['pairs'][key]=sha(f)
    assert n==41
    if lock.exists():assert read(lock)==seal
    else:save(lock,seal)
    print('freeze',n,sha(lock))
if __name__=='__main__':main()
