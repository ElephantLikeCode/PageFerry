"""Recount the placement comparison from anonymous per-mark outcomes.

Python 3.10+, standard library. This verifies the records and the arithmetic,
not the original PDFs. Run python -I -B recount.py with assertions on.
"""
from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
READERS = ("baseline", "experiment", "candidate", "gamma", "plain")
KNOWN = {"P", "J"}
EXACT = "exact"
NEW = ("paper", "manual", "textbook", "cross-language", "punctuation")


def csv_rows(name):
    with (ROOT / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def load(name):
    return json.loads((ROOT / name).read_bytes())


def digest(name):
    return sha256((ROOT / name).read_bytes()).hexdigest()


def validate_manifest():
    entries = load("checksums.json")
    for name, signature in entries.items():
        assert Path(name).name == name
        assert digest(name) == signature, name
    assert set(entries) == {
        p.name for p in ROOT.iterdir()
        if p.suffix in {".json", ".csv", ".py", ".md"} and p.name != "checksums.json"
    }
    before, reader = load("first.json"), load("study2-lock.json")
    assert digest("first.json") == reader["before"]
    assert before["website"] == reader["readers"]["web"]
    assert before["candidate"] == reader["readers"]["lab"]


def identity(row):
    return row["group"], row["document"], int(row["case"])


def code(symbol, known):
    if symbol == ".":
        return "held"
    if not known:
        assert symbol == "+"
        return "written"
    assert symbol in "=!hH~"
    return EXACT if symbol == "=" else "off"


def chosen(row, tool):
    if tool == "plain":
        return row["gamma"] if row["flag"] == "plain" else "held"
    return row[tool]


def records():
    docs = csv_rows("sources.csv")
    index = {(d["group"], d["document"]): d for d in docs}
    assert len(docs) == len(index) == 239
    assert len({(d["old_input"], d["new_input"]) for d in docs}) == len(docs)
    for d in docs:
        for field in ["old_input", "new_input", "targets"]:
            assert re.fullmatch("[0-9a-f]{64}", d[field])
    attempts = csv_rows("attempts.csv")
    assert {(r["group"], r["document"]) for r in attempts} == set(index)
    assert len(attempts) == len(docs)
    for r in attempts:
        assert (r["initial"], r["scored"]) in {("ok", "original"), ("failed", "follow-up")}
    raw = csv_rows("readers.csv")
    for item in raw:
        for column in item.keys() - {"group", "document"}:
            assert item[column].startswith("v/")
            item[column] = item[column][2:]
    orig = {(r["group"], r["document"]): r for r in raw}
    assert set(orig) == set(index) and len(orig) == len(raw)
    rows = csv_rows("decisions.csv")
    counts = Counter()
    seen = set()
    for r in rows:
        key = identity(r)
        assert key not in seen and key[2] >= 1 and r["kind"] in {"P", "J", "E", "U"}
        seen.add(key)
        item = orig[key[:2]]
        i = key[-1] - 1
        assert r["flag"] in {"plain", "rough", "closest", "lost", "na"}
        counts[key[:2]] += 1
        for tool in READERS[:-1]:
            mark, pdfium = (item[tool + "_" + k][i] for k in ["marks", "pdfium"])
            value = code(mark, r["kind"] in KNOWN)
            assert (mark == ".") == (pdfium == ".")
            code(pdfium, r["kind"] in KNOWN)
            if value == EXACT and pdfium != "=":
                value = "off"
            assert r[tool] == value, (key, tool)
        r.update({k: index[key[:2]][k] for k in ("medium", "panel", "language")})
    assert set(counts) == set(index)
    for key, n in counts.items():
        assert all(len(orig[key][t + "_" + m]) == n
                   for t in READERS[:-1] for m in ("marks", "pdfium"))
    assert len(rows) == 15370
    return rows


def examine(rows):
    mapping = {identity(r): r for r in rows}
    delta = csv_rows("delta.csv")
    keys = {}
    for r in delta:
        key = (identity(r), r["reader"])
        assert key not in keys
        keys[key] = r["change"]
    for r in rows:
        for version in ("experiment", "candidate"):
            d = keys.get((identity(r), version))
            if d == "new":
                assert r["baseline"] == "held" and r[version] in (EXACT, "written")
            elif d == "edited":
                assert r["baseline"] in ("off", "written") and r[version] in (EXACT, "written")
            else:
                assert d is None and r[version] == r["baseline"]
    assert set(identity(r) for r in delta) <= set(mapping)
    locations = csv_rows("locations.csv")
    assert len(locations) == len({(r["group"], r["document"]) for r in locations}) == 239
    for v, field in (("experiment", "lab"), ("candidate", "study2")):
        assert {(r["group"], r["document"]) for r in locations if r[field] != r["web"]} == {
            k[:2] for (k, name) in keys if name == v
        }
    replay = load("locale-replay.json")
    equal = {(r["group"], r["document"]): r for r in replay}
    assert len(equal) == len(replay) == 32
    assert all(k[:2] in equal for k, v in keys if v == "candidate")
    assert (sum(r["marks"] for r in replay), sum(r["placed"] for r in replay)) == (2575, 1495)
    # Flag every changed ungraded mark. The post-hoc checks below do not
    # move cases into the primary denominator.
    exceptional = {identity(r) for r in delta if mapping[identity(r)]["kind"] not in KNOWN}
    assert exceptional == {
        ("books", "bk07", 21), ("journalB", "jh02", 2), ("publicB", "ar21", 68)
    }
    book = load("evidence-8.json")["entries"]
    assert not book["new"]["passes_original"] and book["old"]["passes_original"]
    assert book["old"]["first_sentence_sha"] == book["new"]["first_sentence_sha"]
    assert book["web"]["result"] == "held" and book["old"]["page"] == 24
    for name in ("lab", "study2", "gamma"):
        q = book[name]
        assert q["result"] == "exact" and q["page"] == 25
        assert q["mupdf"] == q["pdfium"] == "Options"
        assert q["positions"] == q["reference_indices"] == list(range(46, 53))
    support = {}
    for name in ("followup.csv", "journal-followup.csv"):
        for r in csv_rows(name):
            key = identity(r)
            assert key not in support and mapping[key]["kind"] == "U"
            for tool in READERS[:-1]:
                assert (r[tool] == "held") == (mapping[key][tool] == "held")
            support[key] = r
    for key in exceptional:
        if key[0] != "books":
            assert support[key]["candidate"] == "confirmed"
    inspect = csv_rows("inspection.csv")
    assert len(inspect) == 4
    for r in inspect:
        key = ("publicB", r["document"], int(r["case"]))
        assert support[key]["candidate"] == "unverified" and r["candidate"] == "confirmed"
    # "Known elsewhere" is deliberately not interpreted as a successful
    # automatic placement. Preserve all frozen statuses.
    return Counter(r["change"] for r in delta if r["reader"] == "candidate")


def summarise(cases, tools=READERS):
    known = [r for r in cases if r["kind"] in KNOWN]
    out = dict(documents=len({(r["group"], r["document"]) for r in cases}),
               cases=len(cases), known=len(known),
               unknown=sum(r["kind"] == "U" for r in cases),
               edited=sum(r["kind"] == "E" for r in cases))
    for tool in tools:
        c = Counter(chosen(r, tool) for r in known)
        assert c["exact"] + c["off"] + c["held"] == len(known)
        result = {k: c[k] for k in ("exact", "off", "held")}
        result["unknown_written"] = sum(r["kind"] == "U" and chosen(r, tool) == "written" for r in cases)
        result["edited_written"] = sum(r["kind"] == "E" and chosen(r, tool) == "written" for r in cases)
        out[tool] = result
    before = [r for r in known if r["baseline"] != EXACT and r["candidate"] == EXACT]
    out["added"] = sum(r["baseline"] == "held" for r in before)
    out["corrected"] = sum(r["baseline"] == "off" for r in before)
    out["lost"] = sum(r["baseline"] == EXACT and r["candidate"] != EXACT for r in known)
    out["improved_documents"] = len({identity(r)[:2] for r in before})
    assert out["lost"] == 0
    assert not any(r["baseline"] != "off" and r["candidate"] == "off" for r in known)
    assert out["candidate"]["exact"] == out["baseline"]["exact"] + len(before)
    if "gamma" in tools:
        out["paired"] = {
            "both": sum(r["gamma"] == r["candidate"] == EXACT for r in known),
            "only_candidate": sum(r["candidate"] == EXACT and r["gamma"] != EXACT for r in known),
            "only_gamma": sum(r["gamma"] == EXACT and r["candidate"] != EXACT for r in known),
            "gamma_when_held": sum(r["gamma"] == EXACT and r["candidate"] == "held" for r in known),
            "gamma_earlier": sum(r["gamma"] == EXACT and r["baseline"] == "held" for r in known),
            "from_gamma": sum(r["gamma"] == EXACT and r["baseline"] == "held"
                              and r["candidate"] == EXACT for r in known),
        }
        paired = out["paired"]
        assert paired["both"] + paired["only_gamma"] == out["gamma"]["exact"]
        assert paired["both"] + paired["only_candidate"] == out["candidate"]["exact"]
    return out


def verify_suggestions(rows, traced):
    plan = load("ux-plan.json")
    check = load("ux-diagnosis.json")
    assert plan["engine"] == load("study2-lock.json")["readers"]["study2"]
    assert check["before"] == digest("ux-plan.json")
    pairs = {(g, k) for g, keys in plan["selected"].items() for k in keys}
    assert len(pairs) == check["snapshots"] == 42
    for group, ids in plan["selected"].items():
        available = [r for r in csv_rows("sources.csv")
                     if r["group"] == group and r["medium"] != "cross-language"]
        ordered = sorted(available, key=lambda r: r["original_sha256"])
        assert ids == [r["document"] for r in ordered[:len(ids)]]
    reference = {identity(r): r for r in rows if identity(r)[:2] in pairs}
    preview = csv_rows("ux-stress.csv")
    assert len(preview) == len(reference) == check["marks"] == 3157
    assert {identity(r) for r in preview} == set(reference)
    for r in preview:
        v = reference[identity(r)]
        assert (r["kind"], r["r2"], r["gamma"]) == (v["kind"], v["candidate"], v["gamma"])
        assert r["r2"] == "held" or r["r2"] == r["trial"]
    additions = [r for r in preview if r["r2"] != r["trial"]]
    assert len(additions) == check["added"] == 780
    lookup = {identity(r): r for r in traced}

    def count(label, records):
        for method in ("r2", "trial", "gamma"):
            assert check["scores"][label][method] == Counter(r[method] for r in records)
    count("scorable", [r for r in preview if r["kind"] in KNOWN])
    count("newly_selected", [r for r in additions if r["kind"] in KNOWN])
    count("risk_cases", [r for r in additions if r["kind"] == "E"])
    count("unknown", [r for r in additions if r["kind"] == "U"])
    for state in ("once", "multiple", "unmeasured"):
        count(state, [r for r in preview if r["kind"] in KNOWN and r["r2"] == "held"
                      and r["gamma"] == EXACT and lookup[identity(r)]["printed_on_page"] == state])
    assert check["scores"]["newly_selected"]["trial"] == {"exact": 296, "off": 4}


def check_supplements(rows, history, counts):
    data = {identity(r): r for r in rows}
    withheld = {identity(r) for r in rows if r["kind"] in KNOWN
                and r["medium"] in NEW and r["candidate"] == "held"}
    traced = csv_rows("held.csv")
    assert len(traced) == len(withheld) and {identity(r) for r in traced} == withheld
    for r in traced:
        assert bool(int(r["gamma_exact"])) == (data[identity(r)]["gamma"] == "exact")
    assert sum(int(r["gamma_exact"]) for r in traced) == counts["fresh"]["paired"]["gamma_when_held"]
    verify_suggestions(rows, traced)
    together = [r for r in traced if r["gamma_exact"] == "1"]
    assert sum(r["first_text"] == "same_text_and_page" for r in together) == 1101
    assert sum(r["printed_on_page"] == "once" for r in together) == 968
    assert sum(r["printed_on_page"] == "multiple" for r in together) == 133
    assert Counter(r["reason"] for r in together).most_common(3) == [
        ("scope", 370), ("heading_change", 159), ("review_context", 139)
    ]
    for name in ("experiment", "candidate"):
        assert all(r["baseline"] == r[name] for r in history if r["kind"] in ("U", "E"))
    devices = csv_rows("probes.csv")
    assert len({v["id"] for v in devices}) == 19
    assert len({(v["id"], v["case"]) for v in devices}) == len(devices) == 43
    assert all(v["candidate"] == v["english"] for v in devices)
    assert all(v["candidate"] in ("matched", "held") for v in devices)
    protect = [v for v in devices if v["expected"] == "hold"]
    assert len(protect) == 27 and all(v["candidate"] == "held" for v in protect)
    for row in devices:
        if row["condition"] in ("including", "inside", "unmodified"):
            assert row["candidate"] == "matched"
        if row["condition"] == "before":
            assert row["candidate"] == "held"
    check = load("journal-fragment.json")
    assert check["wide"]["page"] == 0 and check["wide"]["indices"] == list(range(2181, 2187))
    assert check["wide"] == {k: check["anchor"][k] for k in check["wide"]}
    repeated = csv_rows("repeated.csv")
    assert {r["document"] for r in repeated} == {"jh23", "jh36", "jh66"}
    for r in repeated:
        assert r["source_label"] == r["candidate_label"]
        assert r["candidate"] != r["ref"] and r["ref_label"].endswith("-reply")
        assert all(int(r[t + "_equal"]) == 1 for t in READERS[:4])
    for r in csv_rows("locations.csv"):
        assert all(re.fullmatch("[0-9a-f]{64}", r[k]) for k in ("web", "lab", "study2"))
    primary = counts["fresh"]
    assert (primary["gamma"]["exact"], primary["gamma"]["off"]) == (6300, 328)
    assert primary["paired"]["from_gamma"] == 23
    assert primary["unknown"] == 6250 and primary["edited"] == 582
    assert counts["regression"]["documents"] == 418 and counts["regression"]["cases"] == 22304
    archive = load("history-audit.json")
    changes = {identity(r) for r in history if r["baseline"] != r["candidate"]}
    assert len(changes) == 28 and changes == {identity(r) for r in archive["edits"]}
    assert all(r["change"] == "new" and r["kind"] == "P" for r in archive["edits"])
    assert len(archive["inventory"]) == 418
    assert {(r["group"], r["document"]) for r in archive["inventory"]
            if r["baseline"] != r["candidate"]} == {x[:2] for x in changes}
    prior = [r for r in history if r["group"] in ("stress", "guards") and r["kind"] == "E"]
    assert len(prior) == 368 and sum(r["candidate"] == "written" for r in prior) == 112



def build():
    rows = records()
    changes = examine(rows)
    assert changes == {"new": 67, "edited": 3}
    fresh = [r for r in rows if r["medium"] in NEW]
    papers = [r for r in fresh if r["medium"] in ("paper", "punctuation")]
    panels = {
        "fresh": fresh,
        "heldout": [r for r in fresh if r["panel"] == "held-out"],
        "development": [r for r in fresh if r["panel"] == "development"],
        "zh": [r for r in papers if r["language"] == "zh"],
        "en": [r for r in papers if r["language"] == "en"],
        "journal": [r for r in papers if r["group"].startswith("journal")],
        "acl": [r for r in papers if r["group"] == "articleA"],
        "arxiv": [r for r in papers if r["group"] in ("publicB", "tbook")],
        "punctuation": [r for r in fresh if r["medium"] == "punctuation"],
        "cross": [r for r in fresh if r["medium"] == "cross-language"],
        "manual": [r for r in fresh if r["medium"] == "manual"],
        "textbook": [r for r in fresh if r["medium"] == "textbook"],
        "han": [r for r in fresh if r["language"].startswith("zh") and r["medium"] != "cross-language"],
        "latin": [r for r in fresh if r["language"] == "en"],
        "simulated": [r for r in rows if r["medium"] == "simulated"],
        "recheck": [r for r in rows if r["medium"] == "recheck"],
    }
    table = {key: summarise(cases) for key, cases in panels.items()}
    history = csv_rows("regression.csv")
    assert len({identity(r) for r in history}) == len(history)
    table["regression"] = summarise(history, READERS[:3])
    r = table["fresh"]
    assert (r["documents"], r["cases"], r["known"]) == (207, 13460, 6628)
    assert (r["added"], r["corrected"], r["candidate"]["off"]) == (29, 2, 2)
    assert table["heldout"]["known"] == 3288 and table["heldout"]["added"] == 8
    assert table["cross"]["known"] == 0
    assert all(r["candidate"] == r["experiment"] for r in panels["heldout"] if r["kind"] in KNOWN)
    assert r["improved_documents"] == 15
    assert table["zh"]["added"] == 7 and table["zh"]["improved_documents"] == 1
    assert table["en"]["added"] == 8 and table["en"]["improved_documents"] == 6
    assert len(fresh) == len(panels["development"]) + len(panels["heldout"])
    assert len(fresh) == sum(len(panels[k]) for k in ("zh", "en", "cross", "manual", "textbook"))
    for k in ("fresh", "recheck", "simulated", "regression"):
        block = table[k]
        assert block["candidate"]["edited_written"] == block["baseline"]["edited_written"]
    check_supplements(rows, history, table)
    return table


def check():
    if not __debug__:
        raise RuntimeError("Run this script with assertions enabled")
    validate_manifest()
    result = build()
    assert result == load("summary.json")
    for name, data in result.items():
        print(name, data["documents"], "pairs,", data["known"], "scorable",
              *(f"{t}={data[t]['exact']}/{data[t]['off']}/{data[t]['held']}"
                for t in READERS if t in data))
    print("Checksums and per-mark totals verified. Triplets are exact/off/held.")


if __name__ == "__main__":
    check()
