"""Regenerate an audited paper pair and compare actual read-back results.
Run from the PageFerry source root after building the local QA page. No
download unless --download is given. A source mismatch is never ignored.
"""
from pathlib import Path
import argparse,sys,os,json,re,urllib.request,hashlib,time
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
def get(path,url,digest,download,offline):
    if not path.exists():
        path.parent.mkdir(parents=True,exist_ok=True)
        if offline:
            import_path=offline/path.name
            if not import_path.is_file():raise SystemExit('Missing '+str(import_path))
            data=import_path.read_bytes()
        elif download:
            last=path.parents[1]/"last-request"if "export.arxiv.org"in url else None
            if last and last.exists():time.sleep(max(0,16-(time.time()-float(last.read_text()))))
            req=urllib.request.Request(url,headers={"User-Agent":"PageFerryReplication/0.5"})
            if last:last.write_text(str(time.time()))
            with urllib.request.urlopen(req,timeout=60)as res:data=res.read(80_000_001)
            if len(data)>80_000_000:raise ValueError('Oversize input')
            if last:last.write_text(str(time.time()))
        else:
            raise SystemExit('Supply --download or --offline DIR. Missing '+str(path))
        if hashlib.sha256(data).hexdigest()!=digest:raise ValueError('Unexpected source bytes. Use a matching archive.')
        path.write_bytes(data)
    if path.is_symlink()or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise ValueError('Input hash mismatch')
def main():
    ap=argparse.ArgumentParser(description=__doc__)
    data=json.loads((HERE/"paper-index.json").read_text(encoding="utf8"))
    ap.add_argument("id",choices=sorted(data['pairs']),nargs='?',default='ar36')
    methods=ap.add_mutually_exclusive_group()
    methods.add_argument("--offline",type=Path,metavar="DIR")
    methods.add_argument("--download",action="store_true")
    ap.add_argument("--manifest",action="store_true",help="Show just the three source URLs and hashes.")
    args=ap.parse_args()
    ref=data["pairs"][args.id]
    if not re.fullmatch(r"(?:[A-Za-z.-]+/[0-9]{7}|[0-9]{4}\.[0-9]{4,5})",ref['paper']):raise ValueError("paper ID")
    if not re.fullmatch('[a-f0-9]{40}',data['commit']):raise ValueError("commit")
    if not ref['n']:raise SystemExit('No eligible reference range in this pair')
    root=Path("local/public-replay").resolve()
    os.environ['PF_LAB']=str(root)
    from fetch import table,sample,order,pdfpath
    api="https://raw.githubusercontent.com/chaojiang06/arXivEdits/"+data["commit"]+"/data/sentence_alignment/test.json"
    sources=[(sample,api,data['table'])]+[(pdfpath(ref['key'],str(i+1)),
      "https://export.arxiv.org/pdf/"+ref['paper']+"v"+str(i+1),h)for i,h in enumerate(ref['sha'])]
    for path,url,digest in sources:print(path.name,url,digest,flush=True)
    if args.manifest:return
    dst=root/"pairs"/args.id
    out=root/"outputs"/"pf058"/args.id
    if dst.exists()or out.exists():raise SystemExit("Previous results exist. Preserve them separately before a fresh run.")
    known=json.loads((HERE/"editions.json").read_bytes())['layers']['0.5.8']['test']
    search=[Path("local/edition-0.5.8/qa/test.html"),Path("qa/test.html")]
    app=next((k.resolve()for k in search if k.is_file()and hashlib.sha256(k.read_bytes()).hexdigest()==known),None)
    if not app:raise SystemExit("Build version 0.5.8 and verify its hash as described in tests/benchmark/README.md.")
    os.environ["PF_TEST"]=str(app)
    for p,u,d in sources:get(p,u,d,args.download,args.offline)
    import gold,run,grade
    book=table()
    k=ref["key"]
    assert sorted(book,key=order)[ref["index"]]==k
    gold.stage(k,ref["index"],book[k])
    lock=run.read(dst/"lock.json")
    assert lock["gold"]==ref["gold"]==run.sha(dst/"truth.json")
    lock["split"]=ref["split"]
    run.save(dst/"lock.json",lock)
    run.run(["pf058"],ref["split"],args.id)
    with run.fitz.open(dst/"new.pdf")as pdf:
        result=grade.grade_one(dst,"pf058",pdf,{})
    assert result["state"]=="ok"and not any(result["issues"].values())
    main_rows=[r for r in result["rows"]if r["method"]=="pf058"]
    seen={r['id'].split('/')[-1]:[r['result'],r['pred'],int(r['body'])if r['n']else None]for r in main_rows}
    if seen!=ref["expected"]:raise SystemExit("Different readback. Check app version, extraction and dependency versions.")
    grade.brief(main_rows)
    print("Verified",len(seen),"records",args.id,"build",run.sha(app))
if __name__=='__main__':main()
