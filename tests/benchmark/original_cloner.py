"""Control for a possible fixture-construction effect. Do not log raw text."""
from native_pairs import *
import tempfile
def sig(log):
    lines=log.decode('utf8','replace').splitlines()
    # Only return a fixed error category and trusted package function identifiers.
    found=''.join(lines[-3:])
    if 'keys may not be set to None'in found:return 'dictionary-null'
    if 'ValueError'in found:return 'value'
    if 'TypeError'in found:return 'type'
    if 'RuntimeError'in found:return 'runtime'
    return 'other'
def original_runs():
    data=read(paths('native-inputs.json'));summary={}
    src={k:f for k,m,f in eligible()}
    for d,files,sigs in available('nativecover'):
        z=data[d.name];assert z['input_sha256']==sigs
        root=DATA/'outputs/cloner_guided'/d.name
        before=read(root/'run.json')
        assert before['input_sha256']==sigs
        oldstate='ok'if before['ok']else sig((root/'run.log').read_bytes())
        a=src[z['source']]
        assert sha(a)==z['origin']
        seq=read(d/'lookup.json')
        assert seq==[-1]+list(range(len(seq)-1))
        # Use the exact same page mapping on untouched local originals.
        # A single interval is also available if the indexed syntax fails.
        text=','.join(f'{j+1}-{j+1}->{i+1}-{i+1}'for i,j in enumerate(seq)if j>=0)
        def probe(pdf,v):
            with tempfile.TemporaryDirectory(dir=DATA)as tmp:
                file=Path(tmp)/'raw.pdf'
                cmd=[sys.executable,'-c','from pdf_cloner.cli import main; main()','transfer',pdf,files[1],'--ranges',v,
                     '--categories','annotations','--merge','annotations=replace','-o',file]
                proc=subprocess.run(cmd,capture_output=True,cwd=tmp,env=environment(),timeout=300)
                val='ok'if proc.returncode==0 and file.is_file()else sig(proc.stderr)
                n=0
                if val=='ok':
                    with fitz.open(file)as pdf:n=sum(1 for p in pdf for a in p.annots())
                return dict(status=val,marks=n)
        original=probe(a,text)
        info=dict(neutral=oldstate,original=original)
        if oldstate!='ok':
            info['interval']=probe(files[0],f'1-{len(seq)-1}->2-{len(seq)}')
        summary[d.name]=info
        print(d.name,oldstate,original,info.get('interval'),flush=True)
    dest=DATA/'native-ledger'
    dest.mkdir(exist_ok=True)
    save(dest/'original-cloner.json',summary)
    print('true original',Counter(v['original']['status']for v in summary.values()))
    print('neutral',Counter(v['neutral']for v in summary.values()))
if __name__=='__main__':original_runs()
