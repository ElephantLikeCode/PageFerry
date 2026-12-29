"""All catalogued dual revisions left after the first three cohorts.

Create the locked manifest before evaluating. Network access is opt-in.
Do not substitute another article for any failure. Grade outputs from
the same inputs with grade.py and retain unknowns separately.
"""
import json
import sys

from folio_holdout import HERE, OUT, fetch, pin, prepare, sha


def remaining():
    catalog = json.loads((HERE / "acl-catalog.json").read_bytes())
    assert catalog["commit"] == "e338cafdb85b80593a280a03b1a7ad5ba6a8764d"
    choices = {}
    prior = set()
    for i, (name, n) in enumerate(zip(
        ("2024.acl", "2024.emnlp", "2025.acl", "2025.emnlp"), (5, 1, 9, 9)
    )):
        entry = catalog["catalog"][name]
        rows = sorted(entry["rows"])
        volume = entry["volume"]
        assert volume in ("long", "main")
        initial = {(2*j+1)*len(rows)//16 for j in range(8)}
        first = [row for j, row in enumerate(rows) if j not in initial]
        first.sort(key=lambda r: sha(f"folio-01/{name}/{r[0]}".encode()))
        second = sorted(first[6:], key=lambda r: sha(f"folio-02/{name}/{r[0]}".encode()))
        included = sorted(second[n:])
        for number, _, _ in rows:
            if number not in {item[0] for item in included}:
                prior.add(f"{name}-{volume}.{number}")
        for number, crc1, crc2 in included:
            assert type(number) is int and number > 0
            article = f"{name}-{volume}.{number}"
            assert article not in prior
            choices[f"fc{len(choices)+1:02d}"] = dict(article=article, checks=[crc1, crc2])
    assert len(prior) == 80 and len({v["article"] for v in choices.values()}) == 35
    files = ["acl-catalog.json", "acl_stage.py", "gold.py", "grade.py", "folio_holdout.py",
             "folio_confirm.py", "folio_supplement.py", "folio_remaining.py"]
    key = pin(OUT / "plan.json", {
        "choices": choices, "inputs": {f: sha((HERE/f).read_bytes()) for f in files},
        "main": "Printed and line-joined selections scored separately by exact page and ordered glyphs. "
                "Open actual new and prior automatic PDFs independently. Count partial and wrong writes, "
                "edits, unknowns, deferrals, per-document gains and losses. Keep all failures, separate "
                "page-wise index salvage. No exclusions, replacements or tuning on this set.",
    })
    print("Remaining", len(choices), key, flush=True)
    return choices


if __name__ == "__main__":
    roster = remaining()
    if "--fetch" in sys.argv:
        fetch(roster)
    if "--prepare" in sys.argv:
        prepare(roster)
