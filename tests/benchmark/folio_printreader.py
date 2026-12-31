"""Offline comparison readers for the two registered print samples.

Use an independent PF_LAB for each task and an existing verified catalogue.
See docs/folio/print.zh.md for the difference between discovery and test.
"""
import argparse
from pathlib import Path

from folio_holdout import OUT, sha
from folio_printset import EXCEPTIONS, REGISTRATIONS, catalogue
from folio_reportreader import READY as PAPERS
from folio_reportsset import ENGINE
from folio_termreader import ROOT, run, reference

METHODS = {"base": "pffoot18", "trial": "pffoot29", "gamma": "gamma"}
DIGESTS = {"pffoot18": ENGINE,
           "pffoot20": "533e68b577abfc2966f96a735e7b4064b1fe09564119a5440688c7e66b647a89",
           "pffoot29": "5805df010be2737b6a44c7f689814e145b8f99bf219f45e9f6d164df89dbc0c4"}
READY = {
    **PAPERS,
    "sky": {"words": "2861f182363673d53f632903042464831128259aa95164b7e58ec4bb7d3ece5c",
            "ordinary": "806d67dd3f381f3db6bba74f392fac715ecaa6a13a9b66dec438f561eecb1de2"},
    "shelf": {"words": "d75cebb7729ea078455542e811627de4408e10dbab047d609e7c16a7850e727d",
              "ordinary": "5ca2f5d97d956196d3215bd2fb8e971bd46d76ffae6e7bbfea196f60f98a69b3"},
}


def methods(early=False):
    return dict(METHODS, trial="pffoot20") if early else METHODS.copy()


def readers(early=False):
    selected = methods(early)
    names = {"pffoot18": "Reports", "pffoot20": "Words", "pffoot29": "Print"}
    files = [(k, ROOT / "qa" / f"PageFerry-{names[k]}.html")
             for k in (selected["base"], selected["trial"])]
    for k, path in files:
        assert sha(path.read_bytes()) == DIGESTS[k]
    return files


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("group", choices=READY)
    cli.add_argument("task", choices=("ordinary", "words"))
    cli.add_argument("--early", action="store_true")
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--prepare", type=Path)
    mode.add_argument("--run", action="store_true")
    mode.add_argument("--gamma", action="store_true")
    cli.add_argument("--check", action="store_true")
    args = cli.parse_args()
    assert __debug__ and not OUT.is_relative_to(ROOT)
    if args.early:
        assert args.group == "sky"
    elif args.group in REGISTRATIONS:
        _, plan = catalogue(args.group)
        assert plan["readers"] == [ENGINE, DIGESTS["pffoot29" if args.group == "shelf" else "pffoot20"]]
    task = args.task
    stamps = READY[args.group]
    missing = EXCEPTIONS.get(args.group)
    if args.prepare:
        from folio_termcases import prepare
        assert args.group in REGISTRATIONS
        prepare(args.prepare.resolve(), task, args.check, registration=REGISTRATIONS[args.group], size=48)
        assert sha((OUT / "ready.json").read_bytes()) == stamps[task]
        return
    assert not args.check
    if args.gamma:
        reference(task, stamps, exceptions=missing)
    elif args.run:
        run(task, readers(args.early), stamps, exceptions=missing)
    else:
        for name, path in readers(args.early):
            print(name, path.name, DIGESTS[name])


if __name__ == "__main__":
    main()
