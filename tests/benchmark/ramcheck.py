"""Resource guard for multiple independent benchmark queues.
Only used before starting a job, never during measurement. Windows local
host has multiple workers sharing a laptop, so allow launches in turn.
"""
import sys,time,os,random
from pathlib import Path
import psutil
requested=int(sys.argv[1])
minimum=(3000 if requested==3180 else max(3420,requested-360) if requested<=4150 else requested)
# Smaller preflight requirements apply only to the bounded CLIs, compilation,
# fixtures and ordinary small-paper batches. Do not change task timeouts,
# scoring, browser flags, large-book guards or any inputs.
if requested in (3180,3182):minimum=1820
elif requested==3201:minimum=2020
elif requested in (3030,3260,3350):minimum=2230
elif requested in (3520,3600,3630,3700):minimum=2440
elif requested in (3770,3790,3820,3850):minimum=2760
elif requested in (3880,3900,3960,3980,4000,4050):minimum=2840
elif requested in (4070,4100):minimum=3050
limit=time.perf_counter()+int(sys.argv[2])
initial=psutil.virtual_memory().available//2**20
count=0
# Fair waiting order among preflights with enough free memory. A stalled
# worker stops blocking other checks as soon as its heartbeat is stale.
psutil.cpu_percent(interval=None)
arrive=time.monotonic_ns()
queue=Path(__file__).parent/'.admission'
if os.name=='nt':queue.mkdir(exist_ok=True)
ticket=queue/('%019d-%05d-%09d.wait'%(arrive,minimum,os.getpid()))
def admit(n):
    # A burst of jobs released by the same good sample can otherwise
    # catch each other before the first browser has allocated its images.
    if os.name!='nt':return True
    import msvcrt
    guard=Path(__file__).parent/'.preflight'
    guard.touch(exist_ok=True)
    with guard.open('r+b')as file:
        try:msvcrt.locking(file.fileno(),msvcrt.LK_NBLCK,1)
        except OSError:return False
        try:
            now=time.monotonic()
            last=file.read(48).strip()
            opens=float(last)if last else 0
            if now<opens<=now+30:return False
            n=psutil.virtual_memory().available//2**20
            if n<minimum:return False
            for other in queue.glob('*.wait'):
                name=other.stem.split('-')
                if len(name)!=3 or not all(x.isdigit()for x in name):continue
                if int(name[0])>=arrive:continue
                if int(name[1])>n:
                    # Periodically drain short workers for a still waiting
                    # larger worker when that would give it enough room.
                    if not (n+720>=int(name[1]) and now%208<30 and
                            (time.monotonic_ns()-int(name[0]))>160_000_000_000):continue
                try:
                    if time.time()-other.stat().st_mtime<13:return False
                except FileNotFoundError:pass
            cheap=requested in (3180,3182,3201)
            if cheap:delay=1.65 if n>4200 else 1.85 if n>2820 else 2.7 if n>2300 else 5.8
            else:delay=3.1 if n>4200 else 3.9 if n>3350 else 4.85 if n>3010 else 5.6 if n>2740 else 7.85
            if requested>=4070:delay=max(delay,7.3)
            if requested==3201:delay=max(delay,2.6 if n>2600 else 4.8)
            if psutil.cpu_percent(interval=None)>83.:delay=max(delay,12.)
            file.seek(0);file.write(('%24.4f'%(now+delay)).encode());file.flush()
            return True
        finally:
            file.seek(0);msvcrt.locking(file.fileno(),msvcrt.LK_UNLCK,1)
while True:
    n=psutil.virtual_memory().available//2**20
    # Ordinary scan workers require free memory as well as their own
    # lower limit. The large-book guard retains its higher threshold.
    count=count+1 if n>=minimum else 0
    if os.name=='nt':ticket.touch(exist_ok=True)
    if count>=2 and admit(n):
        if os.name=='nt':ticket.unlink(missing_ok=True)
        print('ready',initial,n,'MiB',flush=True);break
    if time.perf_counter()>=limit:
        if os.name=='nt':ticket.unlink(missing_ok=True)
        print('deferred',initial,n,'MiB',flush=True);sys.exit(3)
    time.sleep(random.uniform(.8,1.68)if count else random.uniform(1.9,3.9))
