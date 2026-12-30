"""External reproduction on 32 arXivEdits pairs outside the prior samples.

Only public paper identifiers and revisions 1 and 2 are used here.
No downloads without --fetch. No concurrent requests or replacement of
missing articles. Do not distribute paper contents with the results.
"""
import json
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.request

from folio_holdout import HERE, OUT, NoForward, pin, prepare, sha


def roster(folder):
    root = folder / "data" / "sentence_alignment"
    raw = (root / "train.json").read_bytes()
    assert sha(raw) == "c06f6a9c802cdecb4730e0ef7a4e1f7fbcdded2595791ea3b44970cf0f1b8fc7"
    data = json.loads(raw)
    def arxiv(row):
        return row["arxiv_link"].split("/abs/")[-1]
    def order(key):
        return sha(("pageferry-20261227/" + key).encode())
    ranking = sorted(data, key=order)
    assert len(ranking) == len({arxiv(r) for r in data.values()}) == 526
    # field48, horizon and bind40 together used the first 148 training ids.
    prior = {arxiv(data[k]) for k in ranking[:148]}
    for name in ("test", "dev"):
        prior.update(arxiv(r) for r in json.loads((root / (name + ".json")).read_bytes()).values())
    assert len(prior) == 373
    choices = {}
    for i, key in enumerate(ranking[148:180], 1):
        article = arxiv(data[key])
        assert re.fullmatch(r"([0-9]{4}\.[0-9]{4,5}|[A-Za-z.-]+/[0-9]{7})", article)
        assert article not in prior
        choices[f"ff{i:02d}"] = dict(article=article)
    names = ("folio_crossfield.py", "folio_holdout.py", "acl_stage.py",
             "gold.py", "grade.py", "folio_supplement.py")
    key = pin(OUT / "plan.json", {
        "choices": choices, "inputs": {k: sha((HERE / k).read_bytes()) for k in names},
        "train": sha(raw), "baseline": "e39f5d1d36869c204afdfe12e86ad1bce0ee9d3f",
        "qa": "6d89d6a8ca2da438a6804484d90513d7cb71121adb9a656d49b9b45e048ac19e",
        "policy": "Exact autowritten ordered glyphs on the correct page. Audit first choices separately. "
                  "Report wrong, withheld, rewrite, unknown, failure and matched counts by pair. "
                  "Separate recovery of NUL papers. No replacements. No matching labels from arXivEdits."
    })
    print("Selected", len(choices), "pairs", key, flush=True)
    return choices


def fetch_papers(choices):
    opener = urllib.request.build_opener(NoForward)
    stamp = OUT / "last-visit"
    total = failures = 0
    for key, entry in choices.items():
        for i in (1, 2):
            url = "https://arxiv.org/pdf/" + entry["article"] + f"v{i}"
            pdf = OUT / "download" / key / f"v{i}.pdf"
            receipt = pdf.with_suffix(".json")
            if receipt.exists():
                rec = json.loads(receipt.read_bytes())
                assert rec["url"] == url
            else:
                if stamp.exists():
                    time.sleep(max(0, 16 + float(stamp.read_text()) - time.time()))
                stamp.write_text(str(time.time()))
                rec = {"url": url}
                if total >= 240000000:
                    rec["status"] = "size limit"
                else:
                    try:
                        req = urllib.request.Request(url, headers={
                            "User-Agent": "PageFerry/0.11 (limited local research on PDF edition alignment)"})
                        with opener.open(req, timeout=50) as r:
                            assert r.status == 200 and r.geturl() == url
                            body = r.read(24000001)
                        if len(body) > min(24000000, 240000000-total):
                            rec["status"] = "size"
                        elif b"%PDF-" not in body[:180] or b"%%EOF" not in body[-8192:]:
                            rec["status"] = "format"
                        else:
                            rec.update(status="ok", sha256=pin(pdf, body))
                    except urllib.error.HTTPError as exc:
                        if exc.code not in (404, 410):
                            raise
                        rec["status"] = "http" + str(exc.code)
                    finally:
                        stamp.write_text(str(time.time()))
                pin(receipt, rec)
            print(key, i, rec["status"], flush=True)
            if rec["status"] != "ok":
                failures += 1
                if failures >= 3:
                    raise RuntimeError("Repeated unavailable files; verify the source.")
                break
            assert sha(pdf.read_bytes()) == rec["sha256"]
            total += pdf.stat().st_size
            failures = 0


if __name__ == "__main__":
    choices = roster(Path(sys.argv[1]))
    if "--fetch" in sys.argv:
        fetch_papers(choices)
    if "--prepare" in sys.argv:
        prepare(choices)
