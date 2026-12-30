"""Two disjoint cohorts. Only --fetch contacts the public publisher mirror.

PF_LAB must be a new directory outside the checkout for each cohort.
Preserve the registration, the original download receipts and any failures.
"""
import argparse
from pathlib import Path

from folio_holdout import OUT, pin, sha
from folio_journals import MAX, TREE, fetch
from folio_termset import BASELINE, inventory

PILOT = "cb097994c69238da9612a7f63ea3f4631d604fb0f64c8f34c5c3648fc0309b02"
READER = "5185b1972c82fdf05487264e10b03cc6b14c2ffe65fb359f7268eefb151010ab"
STUDY = "2cb38d824af33dd133917f9cd4160a6c1a34cd85b1fa8656f4f5cd4564f6a59e"
TEST = "8627ece5ac0b29624866cdb0a37f97b829a992c5cd6fd95679da497e0fb25b20"


def sample(versions, used, past, seed, prefix):
    ids, copies = len(used), len(past)
    choices = {}
    for a, b in [("1", "3"), ("2", "3"), ("1", "2")]:
        candidates = [k for k, row in versions.items() if k not in used and
                      a in row and b in row and row[a][0] != row[b][0] and
                      all(row[i][0] not in past and 120000 <= row[i][1] <= MAX for i in (a, b))]
        order = sorted(candidates, key=lambda k: sha((seed + "/" + k).encode()))
        assert len(order) >= 24
        for k in order[:24]:
            blobs = {i: versions[k][i] for i in (a, b)}
            choices[f"{prefix}{len(choices)+1:02}"] = dict(article=k, blobs=blobs)
            used.add(k)
            past.update(v[0] for v in blobs.values())
    assert len(choices) == 72 and len(used) == ids + 72 and len(past) == copies + 144
    return choices


def choose(tree, cohort):
    _, versions, used, past = inventory(tree)
    earlier = sample(versions, used, past, "folio-leaves-v1", "fl")
    assert len(used) == 391 and len(past) == 782
    if cohort == "pilot":
        return dict(
            choices=earlier, journal=TREE, readers=[BASELINE, PILOT],
            policy=("24 v1-v3, 24 v2-v3, 24 v1-v2. No replacements. Prepare words only and ordinary "
                    "separately. Inspect raw saved PDF boxes and all automatic changes. No new wrong "
                    "known target, no newly written editorial change. Do not count unknown or held as "
                    "successful. Check gains by article and edition."))
    assert cohort == "test"
    choices = sample(versions, used, past, "folio-dialogue-1", "gd")
    assert len(used) == 463 and len(past) == 926
    return dict(
        choices=choices, journal=TREE, readers=[BASELINE, READER],
        policy=("Unseen articles, 24 v1-v3, 24 v2-v3, 24 v1-v2. No replacements. Lock the readers "
                "before retrieval. Word-only and ordinary samples are separate tasks on the same papers. "
                "Compare both defaults and accepting all first candidates, by paper and direction. "
                "Reopen the PDFs. Count exact hits, errors and omissions on known targets. Keep editorial, "
                "unknown and unavailable cases separate. No new wrong known placement or new editorial "
                "write. Inspect any new unknown, collision or lost correct placement individually. "
                "Check isolated automatic placements with PDFium as well."))


def register(tree, cohort):
    record = choose(tree, cohort)
    digest = pin(OUT / "plan.json", record)
    assert digest == (STUDY if cohort == "pilot" else TEST)
    size = sum(v[1] for r in record["choices"].values() for v in r["blobs"].values())
    print("cohort", cohort, "articles", len(record["choices"]), "bytes", size, "plan", digest, flush=True)
    return record["choices"]


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("tree", type=Path)
    p.add_argument("cohort", choices=["pilot", "test"])
    p.add_argument("--fetch", action="store_true")
    args = p.parse_args()
    assert __debug__ and OUT != Path.cwd()
    items = register(args.tree, args.cohort)
    if args.fetch:
        fetch(items, 0)
