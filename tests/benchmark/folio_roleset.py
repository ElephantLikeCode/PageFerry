"""Freeze a role-preserving citation task before opening any new paper.

Use a fresh PF_LAB outside the repository. Only --fetch requests
publication files. Raw papers and private notes are never redistributed.
"""
from pathlib import Path
import argparse
import hashlib
import json
import re
import time
import urllib.request
import urllib.error

from folio_holdout import OUT, HERE, pin, sha
from folio_counterset import inventory, sample, TREE
from folio_journals import fetch as download_pdfs

XML_REV = "89687cf9fe0a32e540102b8824698307dfa37bf3"
XML_TREE = "ef40a1aee1bf9de2bd18dcca42414bf74103b6a2"
INITIAL = "e918592cea71053222336c3205940a6faf0ab231852f70fb37e774c88a26524e"
READING = "33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe"
ENGINE = "24caf5b7e903950a34ad94a075a654efb808643299e2991c0d654c966c63c1c3"
SALT = "pageferry-quoted-review-v1"
POLICY = (
    "Exclude 607 previously sampled eLife article IDs and 1214 files. 24 pairs each for "
    "v1-v3, v2-v3, v1-v2, no substitutions. Report missing files, no qualifying text and "
    "unusable headings. Identify R by the printed public report and JATS referee-report. "
    "Identify Q by the printed reply and JATS disp-quote inside author-comment. Match all "
    "literal occurrences in both files and XML. Preserve case, numbers, punctuation and dashes. "
    "At most two disjoint highlights in each of six strata per paper. Use neutral simulated "
    "notes; never give the app source roles, expected positions or XML. "
    "Primary: of highlights whose exact text remains only in the opposite role, how many are "
    "on the source checklist, held without a checklist cue, or written automatically? "
    "Secondary: same-role text still present twice or alone. Reopen any written PDF and check "
    "same role and letters. Report default and first-choice simulations separately, with Gamma "
    "default and confirmed suggestions where available. Record errors and abstentions. "
    "Role preservation is this task's explicit convention, not a claim about reader intentions. "
    "A cue, skip or withheld item is never an exact transfer. Do not pool this challenge with "
    "ordinary highlights or single words. Do not tune this reader or replace the locked results."
)


def draw(pdfs, xml):
    _, versions, used, past = inventory(pdfs)
    for salt, tag in (("folio-leaves-v1", "fl"), ("folio-dialogue-1", "gd"),
                      ("folio-reading-room-v1", "gl"), ("folio-line-preservation-v1", "gu")):
        sample(versions, used, past, salt, tag)
    assert (len(used), len(past)) == (607, 1214)
    choices = sample(versions, used, past, SALT, "hr")
    tree = json.loads(xml.read_bytes())
    assert tree["sha"] == XML_TREE and not tree["truncated"]
    files = {x["path"]: x for x in tree["tree"]}
    for name, source in choices.items():
        assert re.fullmatch(r"hr[0-9]{2}", name)
        source["xml"] = {}
        for v in source["blobs"]:
            filename = f'elife-preprint-{source["article"]}-v{v}.xml'
            part = files[filename]
            assert part["type"] == "blob" and 0 < part["size"] <= 400000
            assert re.fullmatch(r"[a-f0-9]{40}", part["sha"])
            source["xml"][v] = [part["sha"], part["size"]]
    sources = ["folio_rolecases.py", "folio_xmlwindow.py", "gold.py"]
    return dict(format="pageferry-review-intent-1", policy=POLICY, journal=TREE,
                xml=XML_REV, xml_tree=XML_TREE, seed=SALT, app=READING, previous=INITIAL,
                matcher=ENGINE, comparator="Gamma PDF 0.5.7", choices=choices,
                scripts={k: sha((HERE/k).read_bytes()) for k in sources},
                layout=sha((HERE.parent/"shuffle.py").read_bytes()))


def get_xml(choices):
    for key, row in choices.items():
        missing = OUT/"exceptions"/(key+".json")
        if missing.exists():
            continue
        for v, (blob, size) in sorted(row["xml"].items()):
            filename = f'elife-preprint-{row["article"]}-v{v}.xml'
            path = OUT/"xml"/filename
            if path.is_file():
                data = path.read_bytes()
            else:
                url = f"https://raw.githubusercontent.com/elifesciences/elife-article-xml/{XML_REV}/preprints/{filename}"
                request = urllib.request.Request(url, headers={"User-Agent": "PageFerry-open-paper-evaluation/1.0"})
                time.sleep(.6)
                try:
                    with urllib.request.urlopen(request, timeout=75) as response:
                        assert response.status == 200 and response.geturl() == url
                        data = response.read(size+1)
                except urllib.error.HTTPError as exc:
                    if exc.code not in (404, 410):
                        raise
                    pin(missing, dict(status="xml"+str(exc.code), edition=int(v)))
                    break
            assert len(data) == size
            assert hashlib.sha1(f"blob {size}\0".encode()+data).hexdigest() == blob
            pin(path, data)
            print(key, v, "XML", len(data), flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("pdfs", type=Path)
    cli.add_argument("xml", type=Path)
    cli.add_argument("--fetch", action="store_true")
    cli.add_argument("--only", choices=("pdfs", "xml"))
    args = cli.parse_args()
    assert __debug__ and not OUT.is_relative_to(HERE.parents[1])
    study = draw(args.pdfs, args.xml)
    h = pin(OUT/"plan.json", study)
    print("Registration", h, flush=True)
    if args.fetch:
        assert h == "2d4f087b55753a6ece9cd459451d90326e3b1e225ddfc6a1db90fc80bfc59c64"
        if args.only != "xml":
            download_pdfs(study["choices"], None)
        if args.only != "pdfs":
            get_xml(study["choices"])


if __name__=="__main__":
    main()
