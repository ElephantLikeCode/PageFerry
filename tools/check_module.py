"""Build and test an isolated copy of the MoonBit library. Never publish it."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
import re

ROOT = Path(__file__).resolve().parents[1]


def moon(cwd, *args):
    run(["moon", *args], cwd=cwd, check=True)


def main():
    manifest = (ROOT / "moon.mod").read_text("utf-8")
    version = re.search(r'^version = "([^"]+)"', manifest, re.MULTILINE).group(1)
    if version != json.loads((ROOT / "package.json").read_text("utf-8"))["version"]:
        raise ValueError("Library and browser package versions differ")
    archive = ROOT / "_build" / "publish" / f"ElephantLikeCode-page_ferry-{version}.zip"
    moon(ROOT, "package")
    required = {"moon.mod", "moon.pkg", "pkg.generated.mbti", "README.moon.md", "LICENSE",
                "cmd/walkthrough/moon.pkg", "cmd/walkthrough/pkg.generated.mbti"}
    required.update(p.relative_to(ROOT).as_posix() for where in (ROOT, ROOT / "cmd/walkthrough")
                    for p in where.glob("*.mbt"))
    with TemporaryDirectory(prefix="pageferry-module-") as folder, ZipFile(archive) as package:
        target = Path(folder)
        names = package.namelist()
        if len(set(names)) != len(names) or set(names) != required:
            raise ValueError(f"Unexpected module contents: {set(names) ^ required}")
        for name in sorted(required):
            data = package.read(name)
            if data != (ROOT / name).read_bytes():
                raise ValueError(f"Archive differs from source: {name}")
            path = target / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        print(f"{archive.name}: {len(names)} files, {archive.stat().st_size} bytes", flush=True)
        for backend in ["js", "wasm-gc"]:
            moon(target, "test", "--target", backend)
        moon(target, "run", "cmd/walkthrough", "--target", "wasm-gc")


if __name__ == "__main__":
    main()
