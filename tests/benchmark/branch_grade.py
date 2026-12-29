"""Repeated-field head-to-head. No script can count a review click as automatic."""
from branch_trial import *
from desk_grade import decorate,read_rows,summarize,finish,ledger
from collections import defaultdict
def verify(partial):
    plan=seal()
    results=defaultdict(lambda:defaultdict(list));receipts=defaultdict(dict);sets=[];tables={}
    f=DATA/'pdfanno-branches.json';additional=read(f)if f.exists()else{}
    for d,files,h in available('branches'):
        k=d.name
        g=plan['pairs'][k]
        truth=read(d/'truth.json')
        for eng in strategies:
            file=DATA/'scores'/(k+'-'+eng+'.json')
            if partial and not file.is_file():continue
            path=DATA/'outputs'/eng/k
            run=read(path/'run.json')
            assert h==run['input_sha256']and set(run)>={'out','ok'}
            assert all(sha(path/p)==v for p,v in run['out'].items())
            if eng in apps and run['ok']:assert run['qa']==apps[eng][0]
            record=read(file)
            assert record['pair']==k and record['tool']==eng
            meta=dict(receipt=sha(path/'run.json'),score=sha(file),ok=run['ok'],issues=record['issues'])
            receipts[g][eng]=meta
            for x in record['rows']:
                label=x['method']
                if label.endswith('_top'):continue
                pair,tag=x['id'].split('/')
                assert pair==k and tag in truth and x['positive']==(truth[tag]['page']is not None)
                if label.startswith('pdfanno')and x['pred']:
                    if not partial:assert x['id']in additional
                    x.update(additional.get(x['id'],{}))
                results[g][label].append(decorate(x))
            if eng not in apps:continue
            ui=DATA/'carded'/eng/k
            receipt=ui/'run.json'
            if partial and not receipt.exists():continue
            obs=read(receipt)
            assert obs['app']==apps[eng][1]and obs['input']==h and all(sha(ui/p)==v for p,v in obs['files'].items())
            m=eng+'_cards'; ok=obs['ok']
            after=read_rows(d,ui,{'n':252},{m:'raw.pdf'},ok)[m]
            auto=results[g][eng];ix={x['id']:x for x in auto}
            report=summarize(eng,read(ui/'interaction.json')if ok else{},[ix[x['id']]for x in after],after,ok)
            report['receipt']=sha(receipt);receipts[g][m]=report
            results[g][m]=after
        tables[g]={}
        for label,rows in results[g].items():
            assert len(rows)==252==len(set(x['id']for x in rows))
            tables[g][label]=ledger.metric(rows)
            sets.append((g,label,rows))
        if not partial:
            expected=set(m for e in strategies for m in grade.outputs(e)if not m.endswith('_top'))|{e+'_cards'for e in apps}
            assert set(tables[g])==expected
        print(g,{t:(v['exact'],v['miss'],sum(v.get('unsafe',{}).values()))for t,v in tables[g].items()if t in ('pf072','pf072_cards','gamma','gamma_plain','zotero','fixed','cloner','margin11')},flush=True)
    if partial:return
    assert len(tables)==5
    finish(DATA/'ledger',DATA/'plan.json',tables,sets,receipts,dict(stages=sha(DATA/'ready.json'),source=sha(Path(__file__)),pdfanno=sha(f)))
if __name__=='__main__':verify('--partial'in sys.argv)
