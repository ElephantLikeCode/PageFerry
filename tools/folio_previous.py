"""Rebuild past readers in separate temporary modules.

Production and each replay version must have independent digests.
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
WORDS = frozenset({"word_window.mbt", "paired_word.mbt"})
CHAPTERS = frozenset({"common_chapter.mbt", "response_plates.mbt"})
PRINT = frozenset({
    "repeated_review.mbt", "review_location.mbt", "wrapped_ligature.mbt", "word_passage.mbt",
})


# Subsequent sources cannot be assigned to a registered experiment.
# MoonBit's generated private symbols and dependency order can change even
# when a new public function is unused in that particular entry point.
POST_PRINT = frozenset({"shared_line.mbt", "manuscript.mbt", "ink_tail.mbt", "printed_pair.mbt"})


def print_module(root: Path, expected: str) -> bytes:
    return rebuild(root, expected, skip=frozenset(), reports=True)


def marked_reader(root: Path) -> None:
    """Replay the old overhang bridge under its original caller and lock."""
    import json
    from shutil import copyfile

    def node(*args, cwd=root):
        subprocess.run(["node", *args], cwd=cwd, check=True)

    node("--input-type=module", "-e",
         'import {reference} from "./tools/folio-reference.mjs"; reference()')
    lock = json.loads((root / "tests/benchmark/folio-reader-lock.json").read_bytes())
    assert lock["format"] == "pageferry-reader-1"
    qa = root / "qa"
    with tempfile.TemporaryDirectory(prefix="marks-", dir=qa) as td:
        work = Path(td)
        if qa.is_symlink() or work.resolve().parent != qa.resolve():
            raise ValueError("Unexpected replay directory")
        names = ["moon.mod", "README.mbt.md", "qa/PageFerry-Folio.html",
                 "dist/PageFerry-Folio.html", "tests/benchmark/folio-slips-lock.json",
                 "tools/folio-marks.mjs"]
        for rel in ("", "citation", "bridge/overhang"):
            folder = root / rel
            names.append((folder / "moon.pkg").relative_to(root))
            names.extend(p.relative_to(root) for p in folder.glob("*.mbt")
                         if not p.name.endswith("test.mbt") and p.name not in POST_PRINT | PRINT)
        names.extend(p.relative_to(root) for p in (root / "web").glob("folio-*.js"))
        for name in names:
            src, dst = root / name, work / name
            if src.is_symlink() or not src.resolve().is_relative_to(root.resolve()):
                raise ValueError(f"Unexpected file: {name}")
            dst.parent.mkdir(exist_ok=True, parents=True)
            copyfile(src, dst)
        subprocess.run(["moon", "build", "bridge/overhang", "--target", "js", "--release"],
                       cwd=work, check=True, stdout=subprocess.DEVNULL)
        node("tools/folio-marks.mjs", cwd=work)
        node("tools/folio-marks.mjs", "--check", cwd=work)
        for directory, pin in (("qa", "qa"), ("dist", "base")):
            name = directory + "/PageFerry-Marks.html"
            data = (work / name).read_bytes()
            dest = root / name
            if dest.is_symlink() or dest.parent.is_symlink() or sha256(data).hexdigest() != lock[pin]:
                raise ValueError(f"Unexpected output: {name}")
            dest.write_bytes(data)
    node("tools/folio-places.mjs")
    node("tools/folio-reader.mjs", "--check")


def chapters_module(root: Path, expected: str) -> bytes:
    return rebuild(root, expected, skip=PRINT, reports=True)


def counter_module(root: Path, expected: str) -> bytes:
    return rebuild(root, expected, skip=ADDED | WORDS | CHAPTERS | PRINT, reports=False)


def reports_module(root: Path, expected: str) -> bytes:
    return rebuild(root, expected, skip=WORDS | CHAPTERS | PRINT, reports=True)


def words_module(root: Path, expected: str) -> bytes:
    return rebuild(root, expected, skip=CHAPTERS | PRINT, reports=True)


@lru_cache(maxsize=5)
def rebuild(root: Path, expected: str, *, skip: frozenset, reports: bool) -> bytes:
    skip = skip | POST_PRINT
    packs = ["", "citation", "inspection", "bridge/folio"]
    if reports:
        packs.append("proofread")
    with tempfile.TemporaryDirectory(prefix="folio-", dir=root / "qa") as td:
        work = Path(td)
        if work.is_symlink() or work.resolve().parent != (root / "qa").resolve():
            raise ValueError("Unexpected Folio scratch directory")
        for name in packs:
            folder = root / name
            files = [folder / "moon.pkg"]
            if not name:
                files += [root / "moon.mod", root / "README.mbt.md"]
            files += [p for p in folder.glob("*.mbt")
                      if not p.name.endswith("test.mbt") and
                      not (name in ("citation", "bridge/folio", "proofread") and p.name in skip)]
            for path in files:
                if path.is_symlink() or not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
                    raise ValueError(f"Unexpected counter source {path.name}")
                dst = work / path.relative_to(root)
                dst.parent.mkdir(exist_ok=True, parents=True)
                data = path.read_bytes()
                if not reports and name == "bridge/folio" and path.name == "moon.pkg":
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
            raise ValueError("The comparison module did not reproduce")
        return result
