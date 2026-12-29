"""The raw control, with one ordinary local guest session per batch.
Unchanged documents, requests, scoring, and one 409/507 retry only.
On rate limits stop, record the timer, and let the operator resume later.
"""
import sys,time,math
from urllib.error import HTTPError
import authentic as trial
import gamma_review as service
import gamma_local
assert gamma_local.SERVER=='http://127.0.0.1:19041'
Client=service.Client
client=None
record=trial.root/'connections.json'
def connect():
    global client
    if client is None:client=Client()
    return client
class Session:
    def replace(self,*params):
        global client
        try:return connect().replace(*params)
        except HTTPError as err:
            if err.code in (409,507):client=None
            if err.code in (429,403):
                seconds=int(err.headers.get('Retry-After')or'3600')
                state.setdefault('interruptions',[]).append(dict(at=math.ceil(time.time()),wait=seconds,reason=err.code))
                trial.save(record,state)
                print('paused',err.code,seconds,flush=True)
                sys.exit(4)
            raise
if __name__=='__main__':
    trial.seal()
    state=trial.read(record)if record.exists()else dict(protocol=trial.sha(trial.Path(__file__)))
    assert state['protocol']==trial.sha(trial.Path(__file__))
    for event in state.get('interruptions',[]):
        assert event['at']+event['wait']<=time.time()
    trial.save(record,state)
    service.Client=Session
    try:
        trial.evaluate('gamma')
    finally:
        service.Client=Client
