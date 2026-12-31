"""Independent journal editions after freezing the Print and Folio readers.

Supply the fixed eLife publication tree. Only --fetch accesses the network.
Use one new PF_LAB for the paired editions, then a separate directory per
task. Do not upload or commit any of these files.
"""
import argparse
from pathlib import Path

from folio_counterset import TREE, inventory, sample
from folio_holdout import OUT, pin, sha
from folio_journals import fetch
from folio_printreader import DIGESTS as PRINT

STUDY = "ccf77cda6d94d510323c38095dafea1ae58de7a54d11a3ad70c362005fa2f736"
MATCHERS = {"pffoot29": PRINT["pffoot29"],
            "pffoot31": "24caf5b7e903950a34ad94a075a654efb808643299e2991c0d654c966c63c1c3"}
RULES = (
    "No previous article or file, no substitutions. Equal strata v1-v3, v2-v3, v1-v2. "
    "Primary outcome: automatic exact single-word placements in paired PDFs, by article "
    "and printing, single marks and default coverage separate. Secondary: ordinary highlights. "
    "Keep all incorrect, withheld, rewritten, unknown and missing cases. Reopen the exported "
    "PDFs, use a second parser on all words and inspect all altered placements. Include accepting "
    "all first choices and the two Gamma modes, and count recorded non-alerts separately. "
    "Do not call a candidate a human decision. Investigate new automatic errors, transfers of "
    "revisions, newly written unknowns and reviewer-to-response crossings. A new known wrong "
    "automatic transfer, a changed explicit edit exported automatically or a regression on a "
    "negative control blocks that logic. No tuning on this sample."
)


def plan(tree):
    _, versions, used, past = inventory(tree)
    for salt, prefix in (("folio-leaves-v1", "fl"), ("folio-dialogue-1", "gd"),
                         ("folio-reading-room-v1", "gl")):
        sample(versions, used, past, salt, prefix)
    assert (len(used), len(past)) == (535, 1070)
    choices = sample(versions, used, past, "folio-line-preservation-v1", "gu")
    assert (len(used), len(past)) == (607, 1214)
    return dict(choices=choices, journal=TREE, readers=list(MATCHERS.values()), policy=RULES)


def signature(data):
    import json
    return sha((json.dumps(data, sort_keys=True, separators=(",", ":")) + "\n").encode())


def main():
    cmd = argparse.ArgumentParser(description=__doc__)
    cmd.add_argument("tree", type=Path)
    cmd.add_argument("--fetch", action="store_true")
    args = cmd.parse_args()
    assert __debug__ and not OUT.is_relative_to(Path(__file__).resolve().parents[2])
    record = plan(args.tree)
    assert signature(record) == STUDY
    assert pin(OUT / "plan.json", record) == STUDY
    size = sum(blob[1] for doc in record["choices"].values() for blob in doc["blobs"].values())
    print("editions", STUDY, "bytes", size, flush=True)
    if args.fetch:
        fetch(record["choices"], 0)


if __name__ == "__main__":
    main()
