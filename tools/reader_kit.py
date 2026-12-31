"""Rebuild the 0.12.5 reader and optionally check its exports. No publishing."""
import argparse,hashlib,sys,shutil,subprocess,re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
VERSIONS={
    "PageFerry-Check":"293237f0b2adaa23ba1928279e9bc7840ec8025172eb0d2944999540268dcaee",
    "PageFerry-Compound-Preview":"18a84098f9180440676f27baeeeddb16ee1b3ed1794b36967d12ba292de8ed67",
    "PageFerry-Reader":"d3c487b741ff5a7f63f5409b2e015e82c60f2603ea3613e965a3a056b097beb7",
    "PageFerry-Spreads":"8dad062313dbac6deae9817237f60f0d180e82a2bfe5648f314d51ba482c0269",
    "PageFerry-Margins":"f00a62208a02c52ff98672ab2d60f6d14f2d2af9db258c8422424a5e0c3607c8",
    "PageFerry-ReaderPlus":"4b34cfd3098539bcc69547c16a9663de8ed7e76ba1f39b8c892dad37a47f6344",
    "PageFerry-Review":"32b6d5d519fb456afd309f98aed53bb8cc7882567014e89eb19ce454577c9e2c",
    "PageFerry-FieldGuide":"679a77b3befd959fcf789a238df0fb92757de0e5fa23a2c78b483de5b1c826c1",
    "PageFerry-InkStage":"645d4ecb97b240a74d3b497cd56cd565c481a4fb31f6c3f2601ee1aaab6256a3",
}
def call(*args):
    exe=shutil.which(str(args[0]))
    if not exe:raise RuntimeError("Missing "+str(args[0]))
    subprocess.run([exe,*args[1:]],cwd=ROOT,check=True)
def check(stem):
    path=ROOT/"dist"/(stem+".html")
    if path.is_symlink() or path.parent.is_symlink():raise ValueError("Use a clean build directory")
    key=hashlib.sha256(path.read_bytes()).hexdigest()
    if key!=VERSIONS[stem]:raise ValueError(f"{stem} mismatch: {key}")
    print("Verified",path.name,key,flush=True)
def build():
    if not __debug__:raise ValueError("Keep Python assertions enabled")
    from folio_anchors import reader_base
    reader_base()
    for name in ("anchors","chapters","front","plates","spreads","margins","transcript","review"):
        call("moon","build","bridge/"+name,"--target","js","--release")
    for stem,script in [("PageFerry-Compound-Preview","folio_anchors"),("PageFerry-Reader","folio_verify_reader"),
                        ("PageFerry-Spreads","folio_spreads"),("PageFerry-InkStage","folio_ink"),
                        ("PageFerry-Margins","folio_fragments"),("PageFerry-ReaderPlus","folio_transcript"),
                        ("PageFerry-Review","folio_desk"),("PageFerry-FieldGuide","folio_exhibit"),
                        ("PageFerry-Check","folio_checkpoint")]:
        call(sys.executable,"tools/"+script+".py",*([stem]if stem=="PageFerry-Reader"else []))
        check(stem)
def tests(name):
    if not re.fullmatch(r"[A-Za-z0-9-]{1,30}",name):raise ValueError("Use a short new output name")
    folders={k:name+"-"+k for k in ("harbour","caption","titles","sheets","outside","ink","shore","example","sheet","checkpoint")}
    if any((ROOT/"qa"/p).exists()for p in folders.values()):raise FileExistsError("Use a new --run name")
    for label in ("js","wasm-gc"):
        call("moon","test","--target",label)
    call(sys.executable,"tools/check_module.py")
    for task,tag in folders.items():
        call("node","tests/folio-"+task+".mjs","dist/PageFerry-Check.html",tag)
        if task=="checkpoint":call(sys.executable,"tests/verify_checkpoint.py","qa/"+tag)
        if task=="shore":call(sys.executable,"tests/verify_shore.py","qa/"+tag)
        if task=="caption":call(sys.executable,"tests/verify_captions.py","qa/"+tag)
        if task=="titles":call(sys.executable,"tests/verify_titles.py","qa/"+tag,"--full")
        if task=="sheets":call(sys.executable,"tests/verify_sheets.py","qa/"+tag,"qa/"+folders["caption"])
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--run",help="also run the synthetic PDF tests using a fresh qa subdirectory prefix")
    args=p.parse_args()
    build()
    if args.run:tests(args.run)
