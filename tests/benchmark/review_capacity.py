"""Run a bounded number of remaining cases on the unmodified local
Gamma client. Operate only after the previous window has expired.
Call review40.py score separately when the entire cohort is complete.
Do not retry an HTTP refusal while the server requests a pause."""
import sys,time
import review40 as app
def main(limit):
    if not 1<=limit<=10:raise ValueError('capacity must be between one and ten')
    app.trial()
    assert app.gamma_local.SERVER=='http://127.0.0.1:19041'
    history=app.root/'gamma-history.json'
    prior=app.read(history)if history.exists()else{}
    if any(t.get('retryAt',0)>time.time() for t in prior.values()):
        raise RuntimeError('Server requests pause')
    original=app.indexed
    def remaining(g,code=''):
        if code:
            yield from original(g,code)
            return
        count=0
        for d,files,sigs in original(g):
            if not prior.get(d.name,{}).get('ok'):
                if count>=limit:return
                count+=1
            yield d,files,sigs
    try:
        app.indexed=remaining
        app.correct('gamma')
    finally:
        app.indexed=original
    print('confirmed',sum(int(n['ok'])for n in app.read(history).values()),'of 40')
if __name__=='__main__':main(int(sys.argv[1]))
