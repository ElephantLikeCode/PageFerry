"""Reproduce the local paper-proof reader. Does not publish or use personal PDFs."""
import argparse
import hashlib
import re
import sys
from pathlib import Path

from reader_kit import ROOT, build as build_public_reader, call

OUTPUT = "Trial-R3"
SOURCES = (
    ("continuity", "Trial-C2", "d4e4100914052f5b0d359b3f2176bd9322b68838847ba2502fd1d3617ff68706"),
    ("passage", "Trial-P1", "f119efafbe39c0a85b145efe949549ed2b5213b80738cf21494531d6a3d247fb"),
    ("candidate", "Trial-P2b", "0fc0414af48519f35474f9c185ede16371eef53cf5face5648fdaed0df864e1f"),
    ("plain", "Trial-R2", "3ca1b8143524eff442cb25342b45284208312d865c678deb5390a2004523d0bb"),
    ("quantities", OUTPUT, "fd37534df30f49fc884bb173153f8f9d21b0141477c0cd3d75b6178e21a4716c"),
)

def initial_bridge(stem):
    """Compile only the first bridge at this stage. Do not mutate the Moon cache."""
    import tempfile
    import folio_continuity as stage
    from proof_stage import continuity_compiler
    with tempfile.TemporaryDirectory(prefix="pageferry-bridge-") as folder:
        temp = Path(folder)
        js = temp / "_build/js/release/build/bridge/continuity/continuity.js"
        js.parent.mkdir(parents=True)
        generated = continuity_compiler(ROOT)
        if hashlib.sha256(generated).hexdigest() != "5e7f40fe2f1cb459ccb389bbce186936616ea91706dc0f4229cf42872b1781ec":
            raise ValueError("Unexpected bridge. Check MoonBit version.")
        js.write_bytes(generated)
        # Only this stage reads its bridge from the isolated compiler tree.
        # folio_study still reads the release and writes the HTML in dist.
        original = stage.ROOT
        try:
            stage.ROOT = temp
            stage.write(stage.build(), stem)
        finally:
            stage.ROOT = original

def build():
    if not __debug__:
        raise RuntimeError("Use a standard Python interpreter with assertions enabled.")
    build_public_reader()
    for name, stem, expected in SOURCES:
        if name == "continuity":
            initial_bridge(stem)
        else:
            if name == "passage":
                call("moon", "build", "bridge/" + name, "--target", "js", "--release")
            call(sys.executable, "-B", "tools/folio_" + name + ".py", stem)
        page = ROOT / "dist" / (stem + ".html")
        if hashlib.sha256(page.read_bytes()).hexdigest() != expected:
            raise ValueError(f"Unexpected build of {stem}. Check the compiler version and line endings.")
    print(f"Open dist/{OUTPUT}.html, or add #leaf, #study or #margin.", flush=True)

def check(name):
    if not re.fullmatch(r"[A-Za-z0-9-]{1,32}", name):
        raise ValueError("Choose a brief output name.")
    todo = [(case, name + "-" + case) for case in ("proof", "desks", "uploads", "issues", "quantities")]
    if any((ROOT / "qa" / folder).exists() for _, folder in todo):
        raise FileExistsError("Choose an unused output name.")
    for target in ("js", "wasm-gc"):
        call("moon", "test", "inspection/continuity", "--target", target)
    call("node", "tests/whole-amounts.mjs")
    for case, folder in todo:
        call("node", "tests/folio-" + case + ".mjs", OUTPUT, folder)
        if case == "quantities":
            call(sys.executable, "-B", "tests/verify_quantities.py", folder)
        elif case != "issues":
            call(sys.executable, "-B", "tests/verify_proof.py", folder)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", help="verify the sample exports under a new qa subfolder")
    args = parser.parse_args()
    build()
    if args.run:
        check(args.run)
