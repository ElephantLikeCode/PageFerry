"""Build and check the review edition of Folio, without replacing earlier exports."""
from pathlib import Path
import re,sys
from folio_reference_guard import guard_assembled,digest
import folio_front
import folio_plates
ROOT=Path(__file__).resolve().parents[1]
def build():
    source=(ROOT/'dist/PageFerry-Compound-Preview.html').read_bytes()
    # The front adapter validates its exact input and the exported functions.
    return folio_plates.assemble(guard_assembled(folio_front.make(source)))
def main():
    if not __debug__:raise ValueError("Use Python with assertions enabled")
    name=sys.argv[1]if len(sys.argv)==2 else "PageFerry-Review"
    if not re.fullmatch(r'[A-Za-z0-9-]{1,50}',name):raise ValueError("Use a fresh output name")
    target=ROOT/'dist'/(name+'.html')
    result=build()
    if target.is_symlink()or target.parent.is_symlink():raise ValueError("Use a clean build directory")
    if not target.exists():target.open('xb').write(result)
    if target.read_bytes()!=result:raise FileExistsError("Use a different name for changed files")
    print(target.name,len(result),digest(result))
if __name__=='__main__':main()
