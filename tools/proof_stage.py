"""Compile the continuity bridge exactly as it existed before passage.mbt.
MoonBit changes the order of otherwise identical helpers when it sees a
second source file. Keep the frozen stage reproducible in clean builds.
"""
from pathlib import Path
import tempfile,shutil,subprocess,hashlib
def continuity_compiler(root):
    with tempfile.TemporaryDirectory(prefix="pageferry-first-stage-")as temp:
        area=Path(temp)
        for source in ("moon.mod","inspection/continuity/context.mbt","inspection/continuity/moon.pkg",
                       "bridge/continuity/moon.pkg","bridge/continuity/export.mbt"):
            target=area/source
            target.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(root/source,target)
        subprocess.run(["moon","build","bridge/continuity","--target","js","--release"],cwd=area,check=True)
        return (area/"_build/js/release/build/bridge/continuity/continuity.js").read_bytes()
if __name__=="__main__":
    root=Path(__file__).resolve().parents[1]
    generated=continuity_compiler(root)
    print(hashlib.sha256(generated).hexdigest(),len(generated))
