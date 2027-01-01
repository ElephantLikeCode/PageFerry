"""Offline tests for a built, local reader. Requires Chrome and the dependencies in CITATION-REVIEW.md."""
from pathlib import Path
import argparse
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def check(book, run):
    book = book.resolve(strict=True)
    run = run.resolve()
    run.mkdir(parents=True, exist_ok=False)

    def call(test, *paths):
        exe = "node" if test.endswith(".mjs") else sys.executable
        subprocess.run([exe, str(ROOT / "tests" / test), *map(str, paths)],
                       cwd=ROOT, check=True)

    call("proof-site.mjs", book, run / "proof")
    call("verify_site.py", run / "proof", book)
    call("edition-ledger.mjs", book, run / "ledger")
    call("verify_ledger.py", book, run / "ledger")
    call("review-home.mjs", book, run / "home")
    call("section_cases.py", "prepare", run / "headings")
    call("section-choices.mjs", book, run / "headings")
    call("section_cases.py", "verify", run / "headings")
    call("quotation_cases.py", run / "pairs")
    call("note-review.mjs", book, run / "pairs", run / "citations")
    call("verify_quotes.py", book, run / "pairs", run / "citations")
    print(f"Verified {book.name} in {run}")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run Python with assertions enabled.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path, help="A new directory for the QA files")
    parser.add_argument("--reader", type=Path, default=ROOT / "dist" / "PageFerry-Review.html")
    args = parser.parse_args()
    check(args.reader, args.run)
