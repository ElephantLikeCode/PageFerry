"""Pack a checked Folio build separately from the Desk release."""
from pathlib import Path
import io
from zipfile import ZipFile, ZipInfo
from build_offline import ROOT, DIST, NOTICES, digest

# Prior preview and the Mooncakes 0.10.0 reader remain at their original commits.
pins = {
    "PageFerry-Folio.html": "562b283024db3b5c808815a48841a5f5ae7166f40a715be1e93a8b43d683dcd6",
    "evidence.html": "fc3d9f88273bc372335fac2db9d720992b812f1608de773bdf55fe5279b2131c",
}

def pack():
    files = {}
    for name, expected in pins.items():
        data = (DIST / name).read_bytes()
        if digest(data) != expected or b"window.testing" in data or b"PageFerry/0.9.9 (local" in data:
            raise ValueError(f"Unexpected reader or compiler version: {name}")
        files[name] = data
    for name, source in NOTICES.items():
        if name == "START-HERE.txt":
            source = "docs/folio/START-HERE.txt"
        files[name] = (ROOT / source).read_bytes().replace(b"\r\n", b"\n")
    files["SHA256SUMS.txt"] = "".join(f"{digest(data)}  {name}\n" for name, data in files.items()).encode()
    buffer = io.BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name, data in sorted(files.items()):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)
    with ZipFile(buffer) as check:
        if check.testzip() or {name: check.read(name) for name in check.namelist()} != files:
            raise OSError("Folio contents differ after ZIP round trip")
    output = DIST / "PageFerry-Folio.zip"
    if output.is_symlink() or DIST.is_symlink():
        raise ValueError("Refusing to follow an output symlink")
    output.write_bytes(buffer.getvalue())
    print(f"{digest(output.read_bytes())}  {output.name}")

if __name__ == "__main__":
    pack()
