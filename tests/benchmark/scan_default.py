"""Fresh page per document, single anonymous local Gamma workspace.

First 9 raster-only files had errors. The prior driver would create an extra
guest after every relocation error. Continue *after* the server's pause and
keep the current guest on a failed relocation. No changes to either app.
Existing first pass measurements are never overwritten by this driver.
"""
from run import *
import gamma_local,gamma_review,scan_engine
import math
assert gamma_local.SERVER=='http://127.0.0.1:19041'
state=None
record=None
class Observed(gamma_review.Client):
    def api(self,path,method='GET',obj=None,pdf=None):
        global record
        data=super().api(path,method,obj,pdf)
        if not isinstance(data,dict)or not record:return data
        if path.endswith('/attachment')and method=='PUT':
            record['attached']=True
            record['replaceError']=bool(data.get('relocation_error'))
        if path.startswith('/jobs/'):
            status=data.get('state','unknown')
            record['job']=status if re.fullmatch(r'[a-zA-Z_-]{1,32}',status) else 'error'
            record['errorFlag']=bool(data.get('error'))
        return data
def user():
    global state
    if state is None:state=Observed()
    return state
def scan(out,files,client,log):
    global state,record
    record=log;gamma_local.dest=out
    for trial in range(2):
        try:
            c=user()
            _,flags=c.replace('raw',*files)
            save(out/'flags.json',flags)
            log['flags']=dict(Counter(flags.values()))
            return c
        except HTTPError as e:
            if e.code not in [409,507]or trial:raise
            log['repeat']=e.code
            state=None;time.sleep(6)
        except RuntimeError as ex:
            known={'The server reported a relocation error':'replace','Relocation did not complete':'job',
                  'Expected a PDF export':'export','Anonymous workspace was not created':'login'}
            log['stage']=known.get(str(ex),'other')
            raise
def run_scan(plan):
    limit=0
    for base in [DATA.parent/'scans',DATA.parent/'press']:
        for f in (base/'outputs'/'gamma').glob('*/paused.json'):
            limit=max(limit,read(f)['until'])
    if limit>time.time():
        print('pause',limit,math.ceil(limit-time.time()),flush=True)
        sys.exit(4)
    changed=DATA/'session-log.json'
    if not changed.exists():
        save(changed,dict(plan=sha(DATA/'before.json'),procedure=sha(Path(__file__)),prior=sorted(f.parent.name for f in (DATA/'outputs'/'gamma').glob('*/run.json')),
             after=limit,method='same anonymous local guest across fresh pages'))
    assert read(changed)['procedure']==sha(Path(__file__))
    scan_engine.gamma_case=scan
    scan_engine.compare('gamma',plan)
if __name__=='__main__':
    assert DATA.name=='scans'
    run_scan(scan_engine.seal())
