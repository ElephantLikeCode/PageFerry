"""Rebuild Desk and Practice from source and assemble only approved release files.

Run from a clean checkout after npm ci. Python 3.10+ with no third-party
modules is sufficient. The pinned hashes protect the measured editions.
This command neither contacts a remote repository nor publishes anything.
"""
import hashlib
import io
import os
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SHIPPED = {
    "PageFerry-Desk.html": "602afbe61e1cce6efe8a46285a608bf97ffb46d40ae02c0995a05b27b21d982f",
    "PageFerry-Practice.html": "e271768cb0c5da83ea2aac4d2bc0579a27120f6a14135f497ac14aedee2af336",
}
NOTICES = {
    "START-HERE.txt": "docs/START-HERE.txt",
    "licenses/LICENSE": "LICENSE",
    "licenses/THIRD_PARTY_NOTICES.md": "THIRD_PARTY_NOTICES.md",
    "licenses/IJG-README.txt": "tools/codec/IJG-README.txt",
    "licenses/runtime.txt": "tools/codec/runtime.txt",
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def build():
    def run(*args):
        subprocess.run(args, check=True, cwd=ROOT, env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"})

    run("moon", "build", "--target", "js", "--release")
    run("node", "tools/pack.mjs")
    run("node", "tools/pack.mjs", "--qa")
    run(sys.executable, "tools/experiments.py")
    for name in ("reader", "zotero", "print", "plate", "guard", "letters", "proof", "desk"):
        run("node", f"tools/{name}.mjs")
    run("node", "tools/trybook/pack.mjs")
    run("node", "tools/trybook/verify.mjs", "--proof")


def bundle():
    files = {}
    for name, expected in SHIPPED.items():
        data = (DIST / name).read_bytes()
        if digest(data) != expected or b"window.testing" in data:
            raise ValueError(f"Unverified build: {name}. See docs/build.md for the reference versions.")
        files[name] = data
    for name, source in NOTICES.items():
        files[name] = (ROOT / source).read_bytes().replace(b"\r\n", b"\n")
    files["SHA256SUMS.txt"] = "".join(f"{digest(data)}  {name}\n" for name, data in files.items()).encode()

    # Stable timestamps and stored entries make the ZIP independent of zlib builds.
    buffer = io.BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name, data in sorted(files.items()):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)
    with ZipFile(buffer, "r") as check:
        if check.testzip() or {name: check.read(name) for name in check.namelist()} != files:
            raise OSError("Archive readback failed")
    output = DIST / "PageFerry-Desk.zip"
    if output.is_symlink() or DIST.is_symlink():
        raise ValueError("Refusing to follow an output symlink")
    output.write_bytes(buffer.getvalue())
    sha = digest(output.read_bytes())
    print(f"{sha}  {output.name}")


if __name__ == "__main__":
    build()
    bundle()
