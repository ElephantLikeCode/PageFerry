"""Rebuild the local PageFerry review edition and verify each parent.

From a fresh checkout, install locked dependencies first with
npm ci --ignore-scripts. This program does not deploy any service.
"""
from pathlib import Path
import hashlib
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist"
PARENTS = {
    "index.html": "be125e0206426c332495db9cd42c96b4cfbf46ee5c2a8bb5d639a5c7d037d6da",
    "PageFerry.html": "ee534028ae8df281f5f4ade91e86b683b99a7dac8b6558b32696816705d91232",
    "PageFerry-Proof.html": "85976cee2c9eef709140888353e1cd6582b05990e09fc46660998046a30770e0",
    "PageFerry-Review.html": "6d2b13a23ccd2fb48288f0570f23fe2ad3e9fd1e0828635f921e6b0d4aa098e7",
}


def bridge(name):
    subprocess.run(["moon", "build", "bridge/" + name, "--target", "js", "--release"],
                   check=True, cwd=ROOT)


def stage(script, result=None, *flags):
    subprocess.run([sys.executable, str(ROOT / "tools" / script), *flags],
                   check=True, cwd=ROOT)
    if result is not None:
        actual = hashlib.sha256((OUTPUT / result).read_bytes()).hexdigest()
        if actual != PARENTS[result]:
            raise ValueError(f"Unexpected build of {result} ({actual}). Check compiler and lockfile.")
        print(result, actual, flush=True)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run Python with assertions enabled.")
    stage("proof_reader.py")
    stage("build_proof_site.py", "index.html")
    bridge("bounds")
    stage("build_quote.py", "PageFerry.html")
    bridge("reviewcopy")
    stage("build_reviewcopy.py", "PageFerry-Proof.html", "--strict-single")
    bridge("handover")
    bridge("sections")
    stage("build_handover.py", "PageFerry-Review.html")
