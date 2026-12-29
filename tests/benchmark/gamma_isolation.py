"""Repeat ALL HTTP 409/507 failures, with no change of the document
or tool. Only the locally installed Gamma benchmark service. The
intermediate raw outputs are never shared. Compare HTTP receipts separately.
"""
from run import *
from collections import Counter
def retry(split):
    receipt=DATA/('local-gamma-'+split+'.json')
    docs=list(available(split))
    assert docs
    rows=read(receipt)if receipt.exists()else{}
    for d,files,sig in docs:
        path=DATA/'outputs/gamma'/d.name
        first=path/'run.json'
        if not first.exists():raise RuntimeError('wait until the first pass is complete')
        r=read(first)
        if r['input_sha256']!=sig:raise ValueError('pin')
        if r['ok']or d.name in rows:continue
        if r.get('error')!='HTTPError' or not re.match('HTTP Error (409|507):',r['detail']):continue
        code=int(r['detail'].split(' ')[2].rstrip(':'))
        start=dict(code=code,before=sha(first),inputs=sig,seconds=r.get('sec'))
        print(d.name,code,flush=True)
        # Save the earlier file hashes and error records, never any cookies.
        prev=path/'first-pass'
        prev.mkdir(exist_ok=True)
        import shutil
        for k in ['run.json','run.log',*r.get('out',{})]:
            if not (path/k).is_file():continue
            v=prev/k
            if v.exists():assert sha(v)==sha(path/k)
            else:shutil.copyfile(path/k,v)
        time.sleep(2)
        # The local test script normally runs in an empty test workspace.
        # Use one instance for each pair that hit shared-workspace state.
        run(['gamma'],split,re.escape(d.name))
        result=read(first)
        start.update(after=sha(first),ok=result['ok'])
        rows[d.name]=start
        save(receipt,rows)
        if not result['ok']and('pause'in result):break
    save(receipt,rows)
    print('isolation',len(rows),sum(r['ok']for r in rows.values()))
if __name__=='__main__':
    assert '--retry'in sys.argv
    retry(sys.argv[1])
