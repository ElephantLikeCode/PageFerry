"""Build only the explicitly enumerated, public evaluation package.
Never walk an output directory. Test ledgers contain no text selections.
Run at the repository root with PF_LAB pointing to the public experiment.
"""
import json,hashlib,sys,re,csv,io,os
from pathlib import Path
from zipfile import ZIP_DEFLATED,ZipInfo,ZipFile
from collections import Counter
src=Path(__file__).resolve().parent
lab=Path(os.environ.get('PF_LAB','local/round05')).resolve()
draft='--preview'in sys.argv
summary=lab/'ledger/preview.json'if draft else Path('docs/review05.json')
def digest(b):return hashlib.sha256(b).hexdigest()
def rd(p):return json.loads(p.read_bytes())
report=rd(summary)
assert report['preview']==draft and report['version']=='0.5.8'
manifest=report['sha256']
store={};links={}
disallowed=re.compile(r"""(?:\b[a-z]:\\\\|\b[a-z]:/(?!/)|/(?:users|home)/|file:/|codex-runtimes|\.codex[/\\]|private-|local/round|\\appp?data\\|(?:^|[/\\])(?:UM|NUS)[/\\]|localhost|127\.0\.0\.1|gh[pousr]_[\da-zA-Z]{24,})""",re.I)
def put(key,source,label=None):
    assert re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9._/-]*',key)and '..'not in key and key not in store,key
    assert Path(key).suffix in ('.csv','.json','.md','.py','.txt')
    if draft and (not source.is_file()or (label and label not in manifest)):return
    assert source.is_file()and not source.is_symlink(),(key,source.name)
    b=source.read_bytes();text=b.decode('utf8')
    if source.suffix not in ('.py','.md','.txt'):
        hit=disallowed.search(text)
        assert not hit,(key,hit.start())
        if source.suffix=='.json':
            obj=json.loads(text)
            # Restrict free-form PDF data fields. These are programme counts,
            # reference fingerprints, dataset IDs and public-source indexes.
            def visit(v):
                if isinstance(v,list):
                    for q in v:visit(q)
                elif isinstance(v,dict):
                    for k,z in v.items():
                        # Public CC BY-NC-SA drawing credit, pinned by the entire
                        # source manifest. This is never an annotation field.
                        if (key=='additional/draught/website.json'and k=='author'
                            and z=='Sebastian Hirnschall'and digest(b)=='be78dea938f1f00708d0eea7c5f10ad3a956ddcda3f8496b49c4bfa2156fd243'):
                            continue
                        # Registered digest of the line-width scoring protocol.
                        if (key in ('additional/python-manuals/width/plan.json','additional/python-chapters/width/plan.json')
                            and k=='note'and z==digest((lab/'width_analysis.md').read_bytes())):
                            continue
                        # In the methods index this is the name of the shared
                        # selector driver. The two modes must agree.
                        if key=='review05.json'and k=='quote'and z=='selector'and v.get('hypothesis')=='selector'and v.get('pf099')=='pf099':
                            continue
                        # The control legend maps a category to the word
                        # "review". Restrict this exception to that exact dict.
                        if (key=='review05.json'and k=='body'and z=='review'
                            and v is obj['trials']['fields'].get('spanControls',{}).get('kinds')):
                            continue
                        if k.lower()in ('body','note','contents','quote','title','author','excerpt','message','msg','content','comments','user','text','snippet','token','cookie'):
                            assert not isinstance(z,str)or not z,(key,k)
                        visit(z)
                elif isinstance(v,str):assert len(v)<560,(key,len(v))
            visit(obj)
        if source.suffix=='.csv':
            cols=next(csv.reader(io.StringIO(text)))
            if set(cols)&{'author','body'}:
                assert all(r[k]in('0','1','','False','True')for r in csv.DictReader(io.StringIO(text))for k in set(cols)&{'author','body'}),(key,'flags')
            assert not {'message','note','path','comment','title','raw','contents','url'}&set(cols),(key,cols)
    if label:
        assert manifest.get(label)==digest(b),(key,label)
        links[key]=label
    store[key]=b
def pack(keys):
    for spec in keys:
        name,raw,*links=spec;put(name,lab/raw,*links)
put('review05.json',summary)
put('check_data.py',src/'check_data.py')
put('readback_checks.py',src/'readback_checks.py')
put('plate_numbers.py',src/'plate_numbers.py')
put('shelf_checks.py',src/'shelf_checks.py')
put('field_checks.py',src/'field_checks.py')
put('READ-ME.md',src/'data-guide.md')
for folder,base,label in [('','ledger',''),('gcc/','supplement','gcc'),('candidate-059/','regress59','candidate'),
        ('readers/','review-ledger','readers'),('reserve/','reserve/review-ledger','reserve')]:
    if draft and label and label not in report["supplement"]:continue
    for fname,post,code in [('results.csv','results','ledger'),('public-inputs.json','inputs','pairs')]:
        put(folder+fname,lab/base/fname,label+'_'+post if label else code)
    put(folder+'tables.json',lab/base/'tables.json')
for code,s in [('before','confirm-frozen'),('addendum','confirm-addendum'),('after','confirm-lock')]:
    put(s+'.json',lab/(s+'.json'),code)
for code,name in [('gcc_receipt','extra-before'),('gcc_catalogue','inputs'),('gcc_lock','manual-lock')]:
    put('gcc/'+name+'.json',lab/'manual-check'/(name+'.json'),code)
for k in ('reader-before','reader-sample','reader-audit','clean-before'):
    put('readers/'+k+'.json',lab/'open-review'/(k+'.json'),dict(zip(('reader-before','reader-sample','reader-audit','clean-before'),
        ('reader_seal','reader_sample','reader_audit','typed_seal')))[k])
for k,code in [('prospective','reserve_sample'),('reserve-controls','reserve_control'),('reserve-before','reserve_seal')]:
    put('reserve/'+k+'.json',lab/'reserve/open-review'/(k+'.json'),code)
def detailed(folder,code,base,mode='score'):
    if draft and not (base/'tables.json').is_file():return
    names={'score':['tables.json','results.csv','public-inputs.json','verified.json'],
           'selector':['tables.json','results.csv','public-inputs.json','records.json'],
           'native':['tables.json','cases.json','verified.json','results.csv'],
           'glyph':['tables.json','results.csv','links.json'],
           'audit':['tables.json','verified.json','results.csv']}[mode]
    for file in names:
        key=Path(file).stem
        if mode=='glyph':key={'tables':'glyph','results':'visual','links':'links'}[key]
        put(folder+'/'+file,base/file,code+'_'+key)
for k,base in [('readers',lab),('reserve',lab/'reserve')]:
    for name in ['index','attachments','finals','measures','clean-inputs']:
        put(k+'/'+name+'.json',base/'open-review'/(name+'.json'),k+'_src_'+name)
    for name in ['seal','results']:
        put(k+'/authentic/'+name+'.json',base/'authentic'/(name+'.json'),k+'_auth_'+name)
    put(k+'/authentic/cloner-control.json',base/'cloner-control/original.json',k+'_original_cloner')
    for t in ['pf061','pf062','pf063','pf065','pf066','pf068']:
        if draft and t not in report['extensions'][k].get('original',{}):continue
        put(k+'/authentic/'+t+'.json',base/'precision-check'/(t+'.json'),k+'_original_'+t)
    for name in ['reviews','reviewneg','cleanfront','cleandup']:
        if k+'_retry_'+name in manifest:
            put(k+'/retry/'+name+'.json',base/('local-gamma-'+name+'.json'),k+'_retry_'+name)
    for split in ['cleanfront','cleandup']:
        s=base/'native-ledger'/split
        if draft and not (s/'tables.json').exists():s=s.with_name(split+'-partial')
        detailed(k+'/'+split,k+'_'+split,s,'native')
        detailed(k+'/'+split+'/glyph',k+'_'+split,base/'glyph-ledger'/split,'glyph')
        for key,file in [('render','render-final/'+split+'.json'),('proposals','observed-'+split+'.json')]:
            if k+'_'+split+'_'+key in manifest:put(k+'/'+split+'/'+key+'.json',base/file,k+'_'+split+'_'+key)
    sample='variants-final'if draft and not(base/'variants-current/verified.json').is_file()else'variants-current'
    detailed(k+'/variants',k+'_variants',base/sample)
    detailed(k+'/selector',k+'_selector',base/'selector/final','selector')
    put(k+'/selector/before.json',base/'selector/before.json',k+'_selector_seal')
    for v in ('62','63','65','66','68'):
        put(k+'/variants/before-'+v+'.json',base/('all-before-'+v+'.json'),k+'_enrol'+v)
    for split in ['reviews','reviewneg']:
        if draft and not (base/'reader-time'/(split+'-scores.json')).is_file():continue
        for s in ('before.json','scores.json','rows.csv'):
            file=split+'-'+s
            put(k+'/extra-time/'+file,base/'reader-time'/file,k+'_time_'+split+'_'+s.split('.')[0])
audit=lab/'audit-ledger/complete'
if draft and not audit.exists():audit=audit.parent/'preview'
detailed('audit','audit',audit,'audit')
put('audit/cloner-diagnosis.json',lab/'native-ledger/original-cloner.json','native_diagnosis')
for folder,key,home,code in [('follow-up','papers',lab/'fresh','new'),('last','last',lab/'final50','final')]:
    for part in ['chosen','registration','before']:
        put(folder+'/'+part+'.json',home/(part+'.json'),code+'_'+part)
    if draft and not report['extensions'][key]:continue
    detailed(folder,code,home/'ledger')
    detailed(folder+'/selector',code+'_selector',home/'selector/final','selector')
    if not draft or code+'_contrasts'in manifest:put(folder+'/contrasts.json',home/'ledger/contrasts.json',code+'_contrasts')
    put(folder+'/selector/before.json',home/'selector/before.json')
for key,base in [('readers',lab),('reserve',lab/'reserve'),('papers',lab/'fresh'),('last',lab/'final50')]:
    if draft and key not in report['extensions']['strict']:continue
    prefix='strict/'+key
    put(prefix+'/before.json',base/'gamma-limit/before.json',key+'_strict_before')
    detailed(prefix,key+'_strict',base/'gamma-limit/ledger')
if report['extensions']['assist']:
    for part in ['study.json','receipt.json','corrections.csv','session.json','response.json']:
        put('last/assisted/'+part,lab/'final50/oracle'/part,'assist_'+part.split('.')[0])
if report['extensions']['scans']:
    for key in ['chosen','ready','source','edition','before']:
        put('scans/'+key+'.json',lab/'scans'/(key+'.json'),'scan_'+key)
    for member in ['tables.json','runs.json','verified.json','results.csv']:
        put('scans/'+member,lab/'scans/ledger'/member,'scan_'+member.split('.')[0])
for name in ['origin','catalogue','prior','extension63','extension66']:
    put('ink/'+name+'.json',lab/'digits'/(name+'.json'),'ink_'+name)
for split in ('inkfront','inkstress'):
    for t in ('ledger','extension','latest'):
        source=lab/'digits'/t/split
        if draft and t=='ledger'and not(source/'tables.json').exists():source=lab/'digits/preview'/split
        detailed('ink/'+split+'/'+t,split+'_'+t,source,'native')
for name in ['documented-errors','pdfanno','pyneg-original','pyneg-repeat']:
    put('run-correction/'+name+'.json',lab/'measurement-fix'/(name+'.json'),'rerun_'+name)
for name in ['reader-sensitivity','split-options','form-integrity','capacity-results','capacity-integrity']:
    put('checks/'+name+'.json',lab/(name+'.json'))
if report['extensions'].get('repeat'):
    cap=lab/'capacity-retry'
    for name in ('before','capacity-results','verified'):
        put('retest/'+name+'.json',cap/(name+'.json'),'capacity2_'+name)
    if 'capacity2_integrity'in manifest:put('retest/structure.json',cap/'capacity-integrity.json','capacity2_integrity')
    for method in rd(cap/'verified.json')['rows']:
        put('retest/'+method+'.json',cap/('capacity-'+method+'-rows.json'),'capacity2_rows_'+method)
from field_checks import bundles
field_files={file for group in bundles().values()for file in group}
for path,key in report['trials']['index'].items():
    assert re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_./-]*[.](?:json|csv)',path)and'..'not in path
    assert path in field_files or path in ('shelf/selector/transport.json','shelf/selector/transport-proof.json','posted/arch.json','posted/second.json','posted/after88.json','posted/after88-scores.json','posted/flip88.json','posted/flip88-scores.json','posted/check-view89.json','posted/check-view89-scores.json','posted/repeat90-direct.json','posted/repeat90-direct-scores.json','posted/repeat90-reverse.json','posted/repeat90-reverse-scores.json','posted/repeat90-mixed.json','posted/repeat90-mixed-scores.json')or path.split('/')[-1] in ('seal.json','scores.json','area-update.json','source.json','chosen.json','secondary.json','contrasts.json','audit.json','labels.json','sealed.json','preflight.json','catalogue.json','prior.json','registered.json','cases.json','editions.json','order.json','inputs.json','receipts.json','records.json','positions.csv','registration.json','area.json','area.csv','checked.json','replay-before.json','plan.json','before.json','ready.json','verified.json','tables.json','results.csv','runs.json','public-inputs.json')
    assert key=='record_'+path.replace('/','_')
    put('additional/'+path,lab/path,key)
store['collection.json']=(json.dumps(dict(sha256={k:digest(v)for k,v in sorted(store.items())},report=links),sort_keys=True,indent=1)+'\n').encode()
print('entries',len(store),'mapped',len(links),'bytes',sum(map(len,store.values())),flush=True)
dest=Path('qa/results/draft-data.zip'if draft else'dist/PageFerry-data.zip')
dest.parent.mkdir(exist_ok=True,parents=True)
with ZipFile(dest,'w',compression=ZIP_DEFLATED)as z:
    for key,blob in sorted(store.items()):
        entry=ZipInfo(key,(2026,12,27,0,0,0))
        entry.compress_type=ZIP_DEFLATED
        entry.external_attr=0o100644<<16
        z.writestr(entry,blob)
with ZipFile(dest)as z:
    assert z.testzip() is None
print(dest.name,dest.stat().st_size,digest(dest.read_bytes()))
