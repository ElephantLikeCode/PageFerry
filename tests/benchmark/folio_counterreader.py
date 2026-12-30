"""Reference, revised and local Gamma readers for the three counter cohorts.

After the offline build, run this with a prepared task in PF_LAB. Without
--run or --gamma, just verify the two program digests. Only --gamma calls
the optional local comparator. Neither program accepts remote document URLs.
"""
import argparse
from folio_counterset import BASELINE, READER
from folio_holdout import OUT, sha
from folio_termreader import READY as PREVIOUS, ROOT, reference, run

LOCKS = {
    "terms": PREVIOUS,
    "pilot": {
        "words": "021e15739e2a562aeeb1b7db8bd7fb0905ae491a823f943a1302117d9a1e5304",
        "ordinary": "d96928a07c8876f5e991c79ebbc074a2dbf7a4cf067f4c5ea7a8406777d47e58",
    },
    "test": {
        "words": "8789caff025f0d30239370e3f64098ed1dda986f4d1e7432aba34ddb66dafffc",
        "ordinary": "f2ce327f25e5ab45f3e093aa09d2c818f75b764d1426f83f4ed8175e86235547",
    },
}
METHODS = {"base": "pfreader13", "trial": "pffoot06", "gamma": "gamma"}
DIGESTS = {METHODS["base"]: BASELINE, METHODS["trial"]: READER}


def readers():
    files = [(METHODS["base"], ROOT / "qa/PageFerry-Marks.html"),
             (METHODS["trial"], ROOT / "qa/PageFerry-Counters.html")]
    assert {key: sha(path.read_bytes()) for key, path in files} == DIGESTS
    return files


if __name__ == "__main__":
    cmd = argparse.ArgumentParser(description=__doc__)
    cmd.add_argument("cohort", choices=LOCKS)
    group = cmd.add_mutually_exclusive_group()
    group.add_argument("--run", choices=["words", "ordinary"])
    group.add_argument("--gamma", choices=["words", "ordinary"])
    args = cmd.parse_args()
    assert __debug__ and not OUT.is_relative_to(ROOT)
    if args.gamma:
        reference(args.gamma, LOCKS[args.cohort])
    else:
        files = readers()
        print(DIGESTS)
        if args.run:
            run(args.run, files, LOCKS[args.cohort])
