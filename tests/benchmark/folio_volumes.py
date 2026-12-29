"""Lock four dual revisions per collection. The network is opt-in.
Set PF_LAB to a fresh directory. Never redistribute the PDF inputs.
"""

import json
import re
import sys
from pathlib import Path

from folio_holdout import HERE, OUT, fetch, pin, prepare, sha


def choose():
    record = json.loads((HERE / "folio-volumes.json").read_bytes())
    assert record["commit"] == "e338cafdb85b80593a280a03b1a7ad5ba6a8764d"
    selected = {}
    for entry in record["collections"]:
        name, volume = entry["id"], entry["volume"]
        if "--xml" in sys.argv:
            from acl_fetch import confirm
            folder = Path(sys.argv[sys.argv.index("--xml") + 1])
            confirm(folder / "data" / "xml" / (name + ".xml"), entry)
        assert re.fullmatch(r"202[45]\.[a-z]+", name) and re.fullmatch(r"[a-z]+", volume)
        issue = f"{name}-{volume}"
        assert issue not in ("2024.acl-long", "2024.emnlp-main", "2025.acl-long", "2025.emnlp-main")
        rows = sorted(entry["rows"], key=lambda r: sha(f"folio-05/{issue}.{r[0]}".encode()))
        assert len(rows) >= 4
        for number, before, after in rows[:4]:
            assert isinstance(number, int) and number > 0
            assert before != after and re.fullmatch("[0-9a-f]{16}", before + after)
            selected[f"fd{len(selected) + 1:02d}"] = dict(article=f"{issue}.{number}", checks=[before, after])
    assert len(selected) == len({r["article"] for r in selected.values()}) == 32
    files = ["folio-volumes.json", "folio_volumes.py", "folio_holdout.py", "acl_stage.py",
             "gold.py", "grade.py", "folio_supplement.py"]
    fingerprint = pin(OUT / "plan.json", {
        "choices": selected, "inputs": {path: sha((HERE / path).read_bytes()) for path in files},
        "reference": "1226d3995ef48b626163a61dbf6e0ecb16890f56",
        "interim": "609c8fbe9a03d7a290d56ee0b10a85ea03b54d26",
        "outcomes": [
            "Compare each automatic export with the same source and target. Freeze the new engine before inspecting any scores.",
            "Primary: exact page and ordered glyphs for printed and joined selections. Count both groups, gains and losses by document.",
            "Report non-exact overlap, omissions, deferrals, unknowns, editorial changes, and all failed or supplemented runs separately.",
            "Inspect incomplete ranges for final hyphens and invisible formatting characters without changing the exact metric.",
            "Keep original preparation failures. Use a separate page index only for NUL issues. No substitutions or private files."
        ]
    })
    print("Locked volumes", len(selected), fingerprint, flush=True)
    return selected


if __name__ == "__main__":
    rows = choose()
    if "--fetch" in sys.argv:
        fetch(rows)
    if "--prepare" in sys.argv:
        prepare(rows)
