"""Prepare and verify the held-out second group in a separate folder.
Use PF_FIRST for the working area and PF_LAB for its reserve directory.
"""
from reserve_stage import *
from run import available,save,sha,DATA
def check():
    assert DATA==d
    seal()
    keys=['test60.html','release-test.html','v058.html','v060.html']
    apps={}
    for name in keys:
        bytes_= (pre/name).read_bytes()
        save_checked(d/name,bytes_)
        apps[name]=sha(d/name)
    extra=(base/'ledger_extra.py').read_text(encoding='utf8')
    copy('ledger_extra.py',extra.replace('pf059','pf060').replace('test59.html','test60.html'))
    book=(base/'reader_ledger.py').read_text(encoding='utf8')
    copy('reader_ledger.py',book.replace('pf059','pf060').replace('test59.html','test60.html'))
    scripts="reserve.py reserve_stage.py reserve_check.py reader_audit.py native_score.py clean_pairs.py native_inventory.py grade.py run.py match.mjs proposals.mjs moz.py ledger_full.py zotero_engine.py zotero_engine.mjs pdfanno_text.py gamma_isolation.py".split()
    main={k:sha(base/k)for k in scripts}
    local={p.name:sha(p)for p in d.iterdir()if p.is_file()and p.suffix in ('.py','.mjs','.js')}
    before=d/'open-review/reserve-before.json'
    if not before.exists():assert not list((d/'outputs').glob('*/*/run.json'))
    rec=dict(app=apps,parent=main,local=local,inputs=sha(d/'open-review/reserve-controls.json'))
    save_checked(before,json.dumps(rec,sort_keys=True,separators=(',',':')).encode('ascii'))
    print('locked builds',sha(before))
def guided():
    from moz import replay
    tag='cloner_guided'
    for root,files,sigs in available('cleanfront'):
        out=d/'outputs'/tag/root.name
        rec=out/'run.json'
        if rec.is_file():
            assert load(rec)['input_sha256']==sigs
            continue
        replay(tag,root,files,sigs)
        z=load(rec);z['out']={q.name:sha(q)for q in out.glob('*.pdf')}
        save(rec,z)
if __name__=='__main__':
    check()
    if '--guided'in sys.argv:guided()
