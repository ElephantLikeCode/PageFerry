"""Recover pairs rejected when *either* edition contains the NUL delimiter.

The initial supplement assumed it appeared in both editions. This also
handles the mixed case. Keep both earlier attempts intact. No downloads,
no text changes, no use of predictions or outcomes.
"""
from pathlib import Path
import re
import sys

from folio_supplement import out, pin, read, sha, st, Pagewise


def recover(original):
    assert out != original and not out.is_relative_to(original)
    plan = read(original / "plan.json")
    assert plan["inputs"]["acl_stage.py"] == sha(Path(st.__file__))
    source = Path(__file__).with_name("folio_supplement.py")
    assert plan["inputs"][source.name] == sha(source)
    st.Index = Pagewise
    pairs, sides = {}, {}
    for key in sorted(plan["choices"]):
        assert re.fullmatch(r"f[hi][0-9]{2}", key)
        prior = read(original / "prepared" / (key+".json"))
        if prior != {"status": "preparation", "error": "AssertionError", "line": 69}:
            continue
        paths = [original/"download"/key/f"v{i}.pdf" for i in (1, 2)]
        hits = []
        for i, path in enumerate(paths):
            assert sha(path) == read(path.with_suffix(".json"))["sha256"]
            pdf, status = st.clean(path)
            assert status == "ok"
            with st.fitz.open(stream=pdf, filetype="pdf") as doc:
                if any("\0" in s for s in Pagewise(doc).pages[0]):
                    hits.append(i+1)
        assert hits
        sides[key] = hits
        receipt = out/"prepared"/(key+".json")
        result = st.prepare(key, paths)
        pin(receipt, result)
        pairs[key] = result
        print(key, "NUL", hits, result["status"], result.get("n", 0), flush=True)
    assert pairs
    pin(out/"recovery.json", dict(original=sha(original/"plan.json"), index=sha(source),
        runner=sha(Path(__file__)), sides=sides, pairs=pairs))


if __name__ == "__main__":
    recover(Path(sys.argv[1]).resolve())
