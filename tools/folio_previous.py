"""Rebuild the measured counter reader in a separate temporary module.

Production and the two replay versions must have independent digests.
Never modify a user's MoonBit build output or bundle prebuilt JavaScript.
"""
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
import subprocess
import tempfile

# These units and the review import were added after the counter experiment.
ADDED = frozenset({
    "anchored_compound.mbt", "earlier_titles.mbt", "figure_break.mbt",
    "preceding_heading.mbt", "review_outline.mbt", "unique_heading.mbt",
})


@lru_cache(maxsize=1)
def counter_module(root: Path, expected: str) -> bytes:
    with tempfile.TemporaryDirectory(prefix="counter-", dir=root / "qa") as td:
        work = Path(td)
        if work.is_symlink() or work.resolve().parent != (root / "qa").resolve():
            raise ValueError("Unexpected counter scratch directory")
        for name in ("", "citation", "inspection", "bridge/folio"):
            folder = root / name
            files = [folder / "moon.pkg"]
            if not name:
                files += [root / "moon.mod", root / "README.mbt.md"]
            files += [p for p in folder.glob("*.mbt")
                      if not p.name.endswith("test.mbt") and
                      not (name in ("citation", "bridge/folio") and p.name in ADDED)]
            for path in files:
                if path.is_symlink() or not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
                    raise ValueError(f"Unexpected counter source {path.name}")
                dst = work / path.relative_to(root)
                dst.parent.mkdir(exist_ok=True, parents=True)
                data = path.read_bytes()
                if name == "bridge/folio" and path.name == "moon.pkg":
                    data = data.replace(b"\r\n", b"\n")
                    dependency = b'  "ElephantLikeCode/page_ferry/proofread",\n'
                    if data.count(dependency) != 1:
                        raise ValueError("Check Folio imports for the counter replay")
                    data = data.replace(dependency, b"")
                with dst.open("xb") as target:
                    target.write(data)
        subprocess.run(["moon", "build", "bridge/folio", "--target", "js", "--release"],
                       cwd=work, check=True, stdout=subprocess.DEVNULL)
        result = (work / "_build/js/release/build/bridge/folio/folio.js").read_bytes()
        if sha256(result).hexdigest() != expected:
            raise ValueError("The counter comparison module did not reproduce")
        return result
