"""Separate ledger of reader-chosen highlight ranges.
Use the unmodified supplemental collector. For open-ended revisions an
unverifiable target is unknown, with no error or abstention credit.
"""
import ledger_extra as base
from ledger_full import *
groups=['reviews','reviewneg']
def main(partial,verify):
    assert not any(g in splits for g in groups)
    prior=base.extra
    base.extra=groups
    old_required=base.required
    base.required=lambda g:old_required(g)+['align','exactmap']
    try:
        builds={k:sha(D/k)for k in ('release-test.html','test59.html')}
        out=D/'review-ledger'
        out.mkdir(exist_ok=True)
        sets=[];meta={};index={}
        for g in groups:
            methods,about,checks=base.collect(g,builds,partial,verify)
            index.update(checks)
            print(g,about['n'],about['positive'],about['incomplete'],flush=True)
            if not methods or 'pf058'not in methods:
                assert partial
                continue
            about['base']='pf058'
            csvs(g,methods,out/'paired')
            table={}
            for name,rows in methods.items():
                tot=metric(rows)
                if g=='reviews':
                    unknown=tot.pop('negative',{})
                    proposed=tot.pop('unsafe',{})
                    extra=tot.pop('negativeDetail',{})
                    assert not(set(unknown)|set(proposed))-{'unknown'}
                    tot.update(unknown=unknown.get('unknown',0),unverified=proposed.get('unknown',0),unknownDetails=extra)
                    assert tot['unknown']+tot['n']==len(rows)
                    for z in rows:
                        if z['kind']=='unknown':
                            z['truth']='unverified'
                            if z['result']=='unsafe':z['result']='placed_unknown'
                if name!='pf058':tot['comparison']=paired(methods['pf058'],rows)
                table[name]=tot;sets.append((g,name,rows))
                if name in ('pf058','pf059','gamma','gamma_plain','margin','margin11','zotero','pdfanno'):
                    print(name,tot['exact'],tot['miss'],tot['defer'],tot['fail'],tot['noGeom'],tot.get('unverified',tot.get('unsafe')))
            meta[g]=dict(info=about,results=table,cuts=cuts(g,methods))
        write(out/'tables.json',meta)
        write(out/'public-inputs.json',index)
        dump_details(out/'results.csv',sets)
        print('rows',sum(len(r)for _,_,r in sets),len(index))
    finally:base.extra=prior;base.required=old_required
if __name__=='__main__':main('--partial'in sys.argv,'--verify'in sys.argv)
