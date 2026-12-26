"""Fresh target positions on real editions. Only the source books and
PyMuPDF determine the mark selection. No matcher is called by this script.
python tests/neighbors.py <source_folder> <output_folder>
The environment supplies the eight pairs of public Python manuals.
"""
from pathlib import Path
from collections import Counter
import random, shutil, hashlib, sys, json, re
import fitz
from prose import stream, draw_boxes
from shuffle import under, lines
from compare_outputs import read_pdf

BOOKS = ["howto-" + name for name in (
    "clinic", "descriptor", "enum", "functional", "logging-cookbook", "logging", "regex", "unicode"
)]
FURTHER = ["extending", "faq", "reference", "tutorial", "using"]
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def annotate(root, folder, name):
    before, after = [root / (name + n + ".pdf") for n in ("12", "13")]
    out = folder / (("neighbors-" + name[6:]) if name in BOOKS else "further-" + name)
    out.mkdir(exist_ok=True, parents=True)
    if (out / "truth.json").exists():
        old = json.loads((out / "inputs.json").read_text())
        assert old["books"] == [sha(before),sha(after)]
        assert old["input"] == [sha(out / f) for f in ("old.pdf","new.pdf")]
        return
    rand = random.Random("neighbors-3-dec26/" + name)
    truth, pool = {}, []
    with fitz.open(before) as a, fitz.open(after) as b:
        left, txtA, jointA = stream(a)
        right, txtB, jointB = stream(b)
        for pg, (records,tokens) in enumerate(left):
            for k, (i,_) in enumerate(tokens):
                n = rand.choice((3,4,6,8))
                if k+n > len(tokens):
                    continue
                j = tokens[k+n-1][1]
                if not 12 <= j-i <= 83 or i < 24 or j+24 > len(records):
                    continue
                if records[i][2].y0 < 65 or records[j-1][2].y1 > a[pg].rect.height-64:
                    continue
                dy = records[j-1][2].y0 - records[i][2].y0
                if not (-2 <= dy <= 20 and 0 <= records[j-1][1][0]-records[i][1][0] <= 1):
                    continue
                pool.append((pg,i,j))
        rand.shuffle(pool)
        used = set()
        for pg,i,j in pool:
            if len(truth) >= 16:
                break
            s = txtA[pg][i:j]
            if any((pg,u) in used for u in range(i,j)) or len(re.findall("[A-Za-z]", s)) < 9:
                continue
            # At least one 24-character flank really changed. Cheaper to skip
            # the unedited windows before checking both uniqueness constraints.
            frame = txtA[pg][i-24:j+24]
            if frame in jointB or jointA.count(s) != 1 or jointB.count(s) != 1:
                continue
            t = next(index for index, string in enumerate(txtB) if s in string)
            start = txtB[t].index(s)
            end = start + len(s)
            if start < 24 or end + 24 > len(txtB[t]):
                continue
            different = ["left" if txtA[pg][i-24:i] != txtB[t][start-24:start] else "",
                         "right" if txtA[pg][j:j+24] != txtB[t][end:end+24] else ""]
            assert any(different)
            marks = left[pg][0][i:j]
            old_pts = [c[1] for c in marks]
            new_pts = [c[1] for c in right[t][0][start:end]]
            boxes = draw_boxes(marks)
            if any(v.is_empty or v.is_infinite for v in boxes) or under(lines(a[pg]), boxes)!=old_pts:
                continue
            target_boxes = draw_boxes(right[t][0][start:end])
            if under(lines(b[t]),target_boxes)!=new_pts:
                continue
            code = f"case-{len(truth)+1:04d}"
            p = a[pg]
            mark = p.add_highlight_annot([box.quad for box in boxes])
            mark.set_info(title="Local reviewer",content=code)
            a.xref_set_key(mark.xref,"NM",fitz.get_pdf_str("neighbors-" + code))
            mark.update()
            truth[code] = dict(source=pg,before=old_pts,page=t,after=new_pts,side="".join(different))
            used.update((pg,u) for u in range(i,j))
        if not truth:
            print(name, "no qualifying phrases",flush=True)
            return
        a.save(out/"old.pdf",garbage=4,deflate=True,no_new_id=True)
    shutil.copyfile(after,out/"new.pdf")
    readback=read_pdf(out/"old.pdf",truth)
    assert all(readback[k]==(v["source"],v["before"]) for k,v in truth.items())
    data=dict(books=[sha(before),sha(after)],input=[sha(out/"old.pdf"),sha(out/"new.pdf")])
    (out/"inputs.json").write_text(json.dumps(data,indent=2))
    (out/"truth.json").write_text(json.dumps(truth))
    print(out.name, len(truth), Counter(item["side"] for item in truth.values()),flush=True)

if __name__=="__main__":
    for name in (FURTHER if '--further' in sys.argv[3:] else BOOKS):
        annotate(Path(sys.argv[1]), Path(sys.argv[2]), name)
