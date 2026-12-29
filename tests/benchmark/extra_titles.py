from pathlib import Path
import urllib.request,urllib.error,json,hashlib,re
root=Path(__file__).parent/'extras';root.mkdir(exist_ok=True)
for name in ['ZiadHany248/pdfSyncer','Heptazero/annotations-everywhere']:
    tag=name.split('/')[-1]
    f=root/(tag+'.json')
    if not f.exists():
        request=urllib.request.Request('https://api.github.com/repos/'+name+'/git/trees/main?recursive=1',headers={'User-Agent':'PageFerry-public-benchmark/0.6'})
        try:
            with urllib.request.urlopen(request,timeout=22)as reply:data=reply.read(3_000_000)
        except urllib.error.HTTPError as e:
            print(name,e.code)
            if e.code in (403,429):break
            continue
        t=json.loads(data)
        assert not t.get('truncated')and re.fullmatch('[a-f0-9]{40}',t['sha'])
        items={x['path']:[x['size'],x['sha']]for x in t['tree']if x['type']=='blob'}
        f.write_text(json.dumps(dict(repo=name,root=t['sha'],files=items),sort_keys=True),encoding='ascii')
    d=json.loads(f.read_bytes())
    print(name,d['root'],len(d['files']))
    print([(k[:85],v[0])for k,v in d['files'].items()if re.search('(?:licen[cs]e|readme|[.]py$|transfer|mapping|[.]ipynb|copy|move|anchor|geometry|[.]java$)',k,re.I)][:18])
