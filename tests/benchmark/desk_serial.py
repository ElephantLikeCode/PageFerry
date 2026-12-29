"""A low-memory scheduler for desk.mjs. Preserve every measured statement.
Close our own temporary browser between pairs. Wait for resources before
launch, with a shared budget across local benchmark workers. No changes
to interaction, effective browser flags, retries, timeouts or scores.
"""
from run import *
import desk,product
def script():
    text=(HERE/'desk.mjs').read_text(encoding='utf8')
    head='const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});'
    assert text.count(head)==1
    start=text.index('   const enough=mb>47')
    end=text.index('   const info={tool:plan.method',start)
    assert 'const start=performance.now()'in text[end:]
    assert 'while(os.freemem()'in text[start:end]
    original=text[text.index('async function drive('):text.index('try{\n for(const [key,spec]')]
    text=text[:start]+'''   if(browser){await browser.close();browser=undefined}
   const budget=mb>47?5250:mb>15?4070:3700;
   execFileSync(process.env.PF_RUNTIME,[process.env.PF_HEADROOM,String(budget),"18000"]);
   browser=await startBrowser();
'''+text[end:]
    x=text.replace(head,'import {execFileSync}from "node:child_process";\nlet browser;\nconst startBrowser=()=>'+head.split('=await ')[1])
    x=x.replace('}finally{await browser.close()}','}finally{if(browser)await browser.close()}')
    assert original in x
    f=DATA.parent if DATA.name!='round05'else DATA
    job=f/'serial-desk.mjs';encoded=x.encode()
    if not job.exists():job.write_bytes(encoded)
    assert job.read_bytes()==encoded
    return job
def replay(v):
    product.run_product(v,'lock')
    out,spec,app=desk.plan(v)
    job=script()
    started={k:sha(mark)for k in spec['pairs']if(mark:=out/'outputs'/spec['method']/k/'run.json').exists()}
    before=out/'preflight.json'
    info=dict(source=spec['code']['desk.mjs'],scheduler=sha(Path(__file__)),runner=sha(job),previous=started,plan=sha(out/'before.json'))
    if not before.exists():save(before,info)
    old=read(before)
    assert all(old[k]==z for k,z in info.items()if k!='previous')
    assert all(started[k]==z for k,z in old['previous'].items())
    env=dict(os.environ,PF_RUNTIME=sys.executable,PF_HEADROOM=str(HERE/'ramcheck.py'))
    subprocess.run(['node',job,app,DATA,out],env=env,check=True)
    for k,signature in started.items():
        assert sha(out/'outputs'/spec['method']/k/'run.json')==signature
    product.run_product(v,'measure')
if __name__=='__main__':replay(sys.argv[1])
