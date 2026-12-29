"""Stop BEFORE a new guest would exceed the local hourly budget.
Does not change the client, service, URL, or saved work.
"""
import sys,time
import shape_runner as job
import gamma_control as api

def main(limit):
    assert 1 <= limit <= 10
    assert api.gamma_local.SERVER=='http://127.0.0.1:19041'
    original=api.RecordedClient
    issued=0
    def paced():
        nonlocal issued
        if issued>=limit:
            print('stop at guest limit',limit,flush=True)
            raise SystemExit(73)
        issued+=1
        print('guest',issued,int(time.time()),flush=True)
        return original()
    try:
        api.RecordedClient=paced
        job.launch.main('gamma')
    finally:
        api.RecordedClient=original
if __name__=='__main__':main(int(sys.argv[1]))
