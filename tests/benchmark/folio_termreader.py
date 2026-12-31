"""Rebuild the frozen, experimental reader in PF_LAB outside the repository.

Prepare the regular QA builds in the checkout first. No web access or PDF
input is needed to verify the two readers. The test policy is not bundled
with either the website or the downloadable application.
"""
import argparse
import json
from pathlib import Path
import subprocess

from folio_holdout import OUT, pin, sha
from folio_termset import BASELINE, EXTENSION

ROOT = Path(__file__).resolve().parents[2]
CONTROL = "59c469f64c83e462b4a20a11138fb9c7407dafc5e51735334e519ec09022ae87"
READY = {
    "words": "b70fe59ee3d04a2435bac84621a53ea6012108453d5277c8551b9933fc8e7d43",
    "ordinary": "e13f165b9cd90bf1d9d2a0e4ccdad0616deef823b33fdcd769d108ac37a9a102",
}


def readers():
    assert __debug__ and not OUT.is_relative_to(ROOT)
    base = ROOT / "qa/PageFerry-Marks.html"
    source = base.read_text("utf8")
    gate = Path(__file__).with_name("folio-terms.js").read_text("utf8")
    assert sha(source.encode()) == BASELINE and sha(gate.encode()) == CONTROL
    slot = "async function checkedLineBreak("
    call = "await verifyLongMargins(a,row,b,target)))"
    assert source.count(slot) == source.count(call) == 1
    new = source.replace(slot, gate + "\n" + slot)
    new = new.replace(call, call[:-2] + "||await competingTerm(a,row,b,target)))")
    assert sha(new.encode()) == EXTENSION
    dest = OUT / "readers/pfterm01.html"
    assert pin(dest, new.encode()) == EXTENSION
    return [("pfreader13", base), ("pfterm01", dest)]


def omitted(task, key, item, exceptions):
    if item["status"] == "ok":
        return False
    assert not item.get("n")
    if item["status"] == "empty":
        assert task == "words"
    else:
        assert exceptions and exceptions.get(key) == item["status"]
    return True


def reference(task, stamps=READY, *, exceptions=None):
    """Use the same offline service and adapter as the other paper batches."""
    from folio_compare import trial
    import gamma_local
    from gamma_review import Client
    assert __debug__ and not OUT.is_relative_to(ROOT)
    assert gamma_local.SERVER == "http://127.0.0.1:19041"
    ready = (OUT / "ready.json").read_bytes()
    assert sha(ready) == stamps[task]
    client, used = None, 0
    for key, item in json.loads(ready)["records"].items():
        if omitted(task, key, item, exceptions):
            continue
        folder = OUT / "pairs" / key
        data = (folder / "lock.json").read_bytes()
        lock = json.loads(data)
        assert sha(data) == item["lock"] and lock["personal"] is False
        paths = [folder / f for f in ("old.pdf", "new.pdf")]
        assert [sha(p.read_bytes()) for p in paths] == lock["input_sha256"]
        dest = OUT / "outputs" / "gamma" / key
        report = dest / "run.json"
        assert dest.resolve() == dest
        if report.exists():
            row = json.loads(report.read_bytes())
            assert row["ok"] and row["input_sha256"] == lock["input_sha256"]
            assert row["tool"] == "gamma" and row["key"] == key
            assert all(sha((dest / name).read_bytes()) == h for name, h in row["out"].items())
            continue
        size = sum(p.stat().st_size for p in paths)
        assert 0 < size <= 75_000_000
        if client is None or used + size > 75_000_000:
            client = Client()
            used = 0
        used += size
        dest.mkdir(parents=True, exist_ok=True)
        assert not list(dest.iterdir()), "Preserve unfinished exports in a separate directory"
        trial("gamma", paths, dest, client)
        files = {p.name: sha(p.read_bytes()) for p in dest.iterdir()}
        pin(report, dict(ok=True, tool="gamma", key=key, dataset=task,
                         input_sha256=lock["input_sha256"], out=files))
        print(task, key, "gamma", sorted(files), flush=True)


def run(task, builds, stamps=READY, *, exceptions=None):
    assert __debug__ and not OUT.is_relative_to(ROOT)
    raw = (OUT / "ready.json").read_bytes()
    assert sha(raw) == stamps[task]
    jobs = json.loads(raw)["records"]
    for key, item in jobs.items():
        if omitted(task, key, item, exceptions):
            continue
        pair = OUT / "pairs" / key
        data = (pair / "lock.json").read_bytes()
        lock = json.loads(data)
        assert sha(data) == item["lock"] and lock["personal"] is False
        paths = [pair / f for f in ("old.pdf", "new.pdf")]
        assert [sha(p.read_bytes()) for p in paths] == lock["input_sha256"]
        for name, html in (builds if int(key[2:]) % 2 else builds[::-1]):
            dest = OUT / "outputs" / name / key
            receipt = dest / "run.json"
            if receipt.exists():
                old = json.loads(receipt.read_bytes())
                assert old["ok"] and old["qa"] == sha(html.read_bytes())
                assert old["input_sha256"] == lock["input_sha256"]
                assert all(sha((dest / f).read_bytes()) == h for f, h in old["out"].items())
                continue
            dest.mkdir(parents=True, exist_ok=True)
            assert not list(dest.iterdir())
            subprocess.run(["node", ROOT / "tests/benchmark/match.mjs", html, *paths, dest],
                           check=True, cwd=ROOT, timeout=400)
            saved = {p.name: sha(p.read_bytes()) for p in dest.iterdir()}
            pin(receipt, dict(qa=sha(html.read_bytes()), ok=True, tool=name, dataset=task,
                              key=key, input_sha256=lock["input_sha256"], out=saved))
            print(task, key, name, sorted(saved), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--run", choices=list(READY))
    group.add_argument("--gamma", choices=list(READY), help="use local Gamma 0.5.7 only")
    args = parser.parse_args()
    if args.gamma:
        reference(args.gamma)
        raise SystemExit(0)
    builds = readers()
    for name, path in builds:
        print(name, sha(path.read_bytes()))
    if args.run:
        run(args.run, builds)
