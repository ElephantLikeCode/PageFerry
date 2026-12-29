"""Respect the local guest workspace retry interval. Preserve the failed receipt."""
from tech_pair import *
import tech_score,time
assert DATA.name=='technical'
item=DATA/'outputs'/'gamma'/name/'run.json'
if item.exists()and read(item).get('pause'):
    log=read(item)
    until=item.stat().st_mtime+int(log['pause'])+3
    if until>time.time():
        print('retry after',round(until-time.time(),2),flush=True);sys.exit(4)
    attempt=DATA/('gamma-retry-'+sha(item)[:12]+'.json')
    if not attempt.is_file():attempt.write_bytes(item.read_bytes())
    sys.argv.append('--retry')
stage()
compare('gamma')
tech_score.measure(False)
