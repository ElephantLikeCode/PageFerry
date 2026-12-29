"""Session lifecycle addendum for the equal-review experiment.

After the local server requested a pause during guest creation, reuse one
anonymous default-profile session for consecutive fresh pages. Same file
checks, scores, proposed positions, user edits, readback and Retry-After.
No account changes or copies of session state.
"""
import last_help as compare
import time,sys
from gamma_review import Client
from run import save,read,sha
from pathlib import Path

guest=None
def reuse():
    global guest
    if guest is None:guest=Client()
    return guest

def resume():
    compare.trial()
    assert compare.gamma_local.SERVER=='http://127.0.0.1:19041'
    f=compare.root/'response.json'
    records=read(f)
    prior=max([r.get('retryAt',0)for r in records.values()]+[0])
    if prior>time.time():
        print('local cooldown, seconds remaining',round(prior-time.time()),flush=True)
        sys.exit(4)
    config=compare.root/'session.json'
    if not config.exists():
        save(config,dict(addendum=sha(Path(__file__)),plan=sha(compare.root/'study.json'),
               initial=sha(f),alreadyDone=sorted(k for k,v in records.items()if v.get('ok')),
               pause=sum(v['status'].count(429)for v in records.values()),rule='reuse default guest, new page per pair'))
    assert read(config)['addendum']==sha(Path(__file__))
    compare.ideal.Client=reuse
    compare.correct('gamma')
if __name__=='__main__':resume()
