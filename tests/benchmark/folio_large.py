"""Supplement only. Retry both editions for an ACL pair over the initial size cap.

Leave the original receipt and missing result alone. This procedure only uses
the original ACL plan, requires both CRCs to match and caps each input at 64 MB.
"""
import json
from pathlib import Path
import re
import sys
import time
import urllib.request
import zlib
from folio_holdout import OUT, NoForward, pin, prepare, sha


def plan(src):
    assert OUT != src and not OUT.is_relative_to(src)
    data = (src / "plan.json").read_bytes()
    choices = json.loads(data)["choices"]
    picked = {}
    for k, item in choices.items():
        assert re.fullmatch("fe[0-9]{2}", k)
        assert re.fullmatch(r"202[45]\.[a-z]+-[a-z]+\.[0-9]+", item["article"])
        assert len(item["checks"]) == 2
        for name in ("v1.json", "v2.json"):
            f = src / "download" / k / name
            if f.exists() and json.loads(f.read_bytes())["status"] == "size":
                picked[k] = item
    assert len(picked) == 1
    pin(OUT / "plan.json", dict(choices=picked, source=sha(data),
        supplement="single pair omitted for size, 64000000 bytes per file, unchanged CRCs",
        script=sha(Path(__file__).read_bytes())))
    return picked


def retry(picked):
    opener = urllib.request.build_opener(NoForward)
    for k, item in picked.items():
        for i, crc in enumerate(item["checks"], 1):
            url = "https://aclanthology.org/" + item["article"] + f"v{i}.pdf"
            pdf = OUT / "download" / k / f"v{i}.pdf"
            f = pdf.with_suffix(".json")
            if f.exists():
                record = json.loads(f.read_bytes())
                assert record["url"] == url
            else:
                stamp = OUT / "last-visit"
                if stamp.exists():
                    time.sleep(max(0, 16 + float(stamp.read_text()) - time.time()))
                stamp.write_text(str(time.time()))
                req = urllib.request.Request(url, headers={
                    "User-Agent": "PageFerry/0.11 (single large revision pair, local research)"})
                with opener.open(req, timeout=120) as r:
                    assert r.geturl() == url and r.status == 200
                    data = r.read(64000001)
                record = dict(url=url, size=len(data))
                if len(data) > 64000000:
                    record.update(status="size")
                elif not data.startswith(b"%PDF-") or b"%%EOF" not in data[-8192:]:
                    record.update(status="format")
                elif "%08x" % (zlib.crc32(data) & 0xffffffff) != crc:
                    record.update(status="crc")
                else:
                    record.update(status="ok", sha256=pin(pdf, data))
                pin(f, record)
            print(k, i, record["status"], record["size"], flush=True)
            if record["status"] != "ok":
                break
            assert sha(pdf.read_bytes()) == record["sha256"]


if __name__ == "__main__":
    chosen = plan(Path(sys.argv[1]).resolve())
    if "--fetch" in sys.argv:
        retry(chosen)
    if "--prepare" in sys.argv:
        prepare(chosen)
