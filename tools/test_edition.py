"""End-to-end test of the bilingual reader, including the real download buttons."""
import argparse
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("output", type=Path, help="New directory for generated, fictional PDFs")
    p.add_argument("--reader", type=Path, default=ROOT / "dist" / "edition")
    p.add_argument("--quick", action="store_true", help="Only test the tutorial, notices and single-file task")
    args = p.parse_args()
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=False)
    site = args.reader.resolve(strict=True)
    def call(name, *params):
        exe = "node" if name.endswith(".mjs") else sys.executable
        subprocess.run([exe, str(ROOT / "tests" / name), *map(str, params)],
                       check=True, cwd=ROOT)
    call("edition-ui.mjs", site, out / "guide", "core" if args.quick else "full")
    call("edition_verify.py", out / "guide")
    if args.quick:
        return
    call("edition-tasks.mjs", site, out / "guide", out / "files")
    call("edition_tasks.py", site, out / "guide", out / "files")
    call("group_tasks.py", "make", out / "matches")
    call("edition-group.mjs", site, out / "matches")
    call("group_tasks.py", "verify", out / "matches")
    call("bilingual_cases.py", out / "fixtures")
    for name, page in [("zh",site/"index.html"), ("en",site/"en"/"index.html")]:
        call("bilingual_review.mjs", page, out/"fixtures", out/name)
        call("bilingual_verify.py", page, out/"fixtures", out/name)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions")
    main()
