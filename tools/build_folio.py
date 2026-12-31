"""Rebuild the measured Folio reader, site and ZIP on the recorded toolchain.

Install the lockfile dependencies first. The build uses synthetic samples
and anonymized outcomes only. No account, browser profile or paper is needed.
"""

import argparse
import os
import subprocess
import sys

sys.dont_write_bytecode = True

import build_offline
import folio_package
from folio_previous import marked_reader


def run(*args):
    subprocess.run(
        args, cwd=build_offline.ROOT, check=True,
        env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"},
    )


def build():
    build_offline.build()
    build_offline.bundle()
    run("moon", "build", "--target", "js", "--release")
    marked_reader(build_offline.ROOT)
    for layer in ("passages", "window"):
        script = f"tools/folio-{layer}.mjs"
        run("node", script)
        run("node", script, "--check")
    run("node", "tools/folio-latest.mjs", "--bundles", "current")
    run("node", "tools/folio-panel-counts.mjs")
    run("node", "tools/folio-markup.mjs")
    run("node", "tools/folio-evidence.mjs")
    folio_package.pack()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--test", action="store_true",
        help="also test navigation, PDF export, comparisons and evidence in a local browser",
    )
    args = parser.parse_args()
    build()
    if args.test:
        tests = (
            "start", "window", "evidence", "mixed", "compounds", "piers",
            "reviews", "counters", "prefix", "reports", "print", "sheet", "line", "lens", "origins", "choices", "chapters", "source",
        )
        for test in tests:
            run("node", f"tests/folio-{test}.mjs")


if __name__ == "__main__":
    main()
