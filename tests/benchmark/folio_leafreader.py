"""Rebuild the two locked readers' outputs in a separate external PF_LAB per task."""

import argparse
from pathlib import Path

from folio_printset import EXCEPTIONS
from folio_printstudy import LEDGER, TABLE
from folio_termresults import ROOT, read, sha

# Recounting the checked-in records must work without a PDF workspace.
# Reuse the pinned predecessor instead of importing its execution driver.
assert __debug__ and sha(LEDGER) == TABLE
_previous = read(LEDGER)
PRINT = _previous["readers"]
PRINTED = _previous["stamps"]
STUDY = "ccf77cda6d94d510323c38095dafea1ae58de7a54d11a3ad70c362005fa2f736"
MATCHERS = {"pffoot29": PRINT["pffoot29"],
            "pffoot31": "24caf5b7e903950a34ad94a075a654efb808643299e2991c0d654c966c63c1c3"}
del _previous

READY = {
    **PRINTED,
    "fresh": {"words": "33fcf97b3a98f1c1fd31fce98d400f4bae826eb56fc81c59447ec3e5a7435fe2",
              "ordinary": "11261abac3158b28d0c2193a82ac21c882e59b33377620c009a44cf79b9901eb"},
}
MODES = {"base": "pffoot29", "trial": "pffoot31", "gamma": "gamma"}


def readers():
    apps = [(key, ROOT / "qa" / f"PageFerry-{name}.html")
            for key, name in (("pffoot29", "Print"), ("pffoot31", "Margins"))]
    for name, path in apps:
        assert sha(path) == MATCHERS[name]
    return apps


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("group", choices=READY)
    cli.add_argument("task", choices=("words", "ordinary"))
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--prepare", type=Path, help="registered fresh publication directory")
    mode.add_argument("--run", action="store_true")
    mode.add_argument("--gamma", action="store_true")
    cli.add_argument("--check", action="store_true", help="verify all prepared inputs")
    args = cli.parse_args()
    from folio_holdout import OUT
    from folio_printreader import DIGESTS, READY as inputs
    from folio_termreader import reference, run

    assert __debug__ and not OUT.is_relative_to(ROOT)
    assert inputs == PRINTED and DIGESTS == PRINT
    stamps = READY[args.group]
    skip = EXCEPTIONS.get(args.group)
    if args.prepare:
        from folio_termcases import prepare
        assert args.group == "fresh"
        prepare(args.prepare.resolve(), args.task, args.check, registration=STUDY, size=72)
        assert sha(OUT / "ready.json") == stamps[args.task]
        return
    assert not args.check
    if args.run:
        run(args.task, readers(), stamps, exceptions=skip)
    elif args.gamma:
        reference(args.task, stamps, exceptions=skip)
    else:
        for name, path in readers():
            print(name, path.name, MATCHERS[name])


if __name__ == "__main__":
    main()
