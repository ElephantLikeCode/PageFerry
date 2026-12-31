"""Rebuild both PageFerry outputs and the optional, local Gamma comparison.

Use one external PF_LAB per cohort and task. Preparing an existing folder
again with --check recomputes all references and refuses any difference.
"""
import argparse
from pathlib import Path

from folio_counterreader import LOCKS
from folio_holdout import OUT, sha
from folio_reportsset import ENGINE, READER
from folio_termreader import ROOT, reference, run

METHODS = {"base": "pffoot06", "trial": "pffoot18", "gamma": "gamma"}
DIGESTS = {METHODS["base"]: READER, METHODS["trial"]: ENGINE}
PLANS = {
    "meetings": "958ce732da2ebeec122dc7bab1dddaa752b13c0ba22c54a5495e89281d2569bf",
    "journal": "5e737edd3c88d930bf257781a622b53f2e97aacb61bbca9f7978d39c25e580d0",
}
READY = {
    **LOCKS,
    "meetings": {
        "words": "06869c5f3817f257ab0cefd605257d8b3f54854f51268fe091993c370646a2a3",
        "ordinary": "fab58e8627946af34051b5bad11f50b41f70672b06112331b0f6167f99c689a5",
    },
    "journal": {
        "words": "98436fd531cbd8c0ec2db8ca39794074346b8bdf9b6687c97626a755d40f7c21",
        "ordinary": "cd14b1be7b75ba229848e2f89286046389399bb53b251fa384af13f283f42eed",
    },
}


def readers():
    files = [(METHODS["base"], ROOT / "qa/PageFerry-Counters.html"),
             (METHODS["trial"], ROOT / "qa/PageFerry-Reports.html")]
    assert {name: sha(f.read_bytes()) for name, f in files} == DIGESTS
    return files


def main():
    cmd = argparse.ArgumentParser(description=__doc__)
    cmd.add_argument("cohort", choices=READY)
    cmd.add_argument("task", choices=["words", "ordinary"])
    choice = cmd.add_mutually_exclusive_group()
    choice.add_argument("--prepare", type=Path, metavar="DOWNLOADS")
    choice.add_argument("--run", action="store_true")
    choice.add_argument("--gamma", action="store_true")
    cmd.add_argument("--check", action="store_true")
    args = cmd.parse_args()
    assert __debug__ and not OUT.is_relative_to(ROOT)
    stamps = READY[args.cohort]
    if args.prepare:
        from folio_termcases import prepare
        assert args.cohort in PLANS
        n = 20 if args.cohort == "meetings" else 72
        prepare(args.prepare.resolve(), args.task, args.check,
                registration=PLANS[args.cohort], size=n)
        assert sha((OUT / "ready.json").read_bytes()) == stamps[args.task]
        return
    assert not args.check
    if args.gamma:
        reference(args.task, stamps)
    elif args.run:
        run(args.task, readers(), stamps)
    else:
        readers()
        print(DIGESTS)


if __name__ == "__main__":
    main()
