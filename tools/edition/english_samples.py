"""Render the original English practice PDFs. The reader ships the checked PDFs."""
from pathlib import Path
import hashlib
import sys

import fitz

TOOLS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(TOOLS))
import review_sample

INK, SEA, GREY, SUN = (.075,.118,.15), (.05,.32,.33), (.32,.37,.40), (.65,.25,.13)
COL = (.70,.74,.71)
REVIEWS = {
    "evening waiting time": ("Leah Zhou", "Use 18 min in the caption. Specify evening peak."),
    "weekday and weekend services": ("Y. Xu", "Give Saturday a separate row from Friday."),
    "ticket validation": ("Leah Zhou", "Check when timing starts in the methods section."),
    "the last departure": ("Y. Xu", "Keep this on the review itself."),
}

def reviews(fresh):
    original = review_sample.MARKS
    try:
        review_sample.MARKS = {key: (*REVIEWS.get(key, item[:2]), item[2])
                               for key, item in original.items()}
        return review_sample.draw(fresh)
    finally:
        review_sample.MARKS = original


def harbour(fresh):
    with fitz.open() as doc:
        p = doc.new_page(width=550, height=732)
        def line(x, y, t, size=13, font="tiro", ink=INK):
            assert fitz.get_text_length(t, fontname=font, fontsize=size)+x < 520, t
            p.insert_text((x,y), t, fontsize=size, fontname=font, color=ink)
        def rule(y, x=42, end=508, ink=COL):
            p.draw_line((x,y), (end,y), width=.55, color=ink)
        def section(y, n, title):
            line(43,y,f"0{n}",11,"hebo",SEA)
            line(68,y,title,16,"tibo",SEA)
        line(42,39,"HARBOUR RECORDS    /    03",9,"hebo",SEA)
        line(409,39,"REVISION" if fresh else "DRAFT",9,"hebo",GREY)
        line(493,39,"01",10,"hebo",GREY)
        rule(50,ink=INK)
        line(41,96,"Evenings at North Quay",29,"tibo")
        line(43,119,"A Friday field study",13,"tiit",GREY)
        line(370,119,"Transit observation",13,"tiit",SEA)
        section(166,1,"From arrival to boarding")
        line(68,192,"A queue remained on the pier after the first ferry left.")
        line(68,214,f"At evening peak, the mean waiting time was {12 if fresh else 18} minutes.")
        line(68,236,"We sampled every half hour, excluding the final crossing.")
        line(68,275,"FIG. 1",8,"hebo",SEA)
        line(107,275,"Mean wait by departure (minutes)",11,"tiit",GREY)
        for n in (0,10,20):
            y=393-3.5*n
            line(73 if n else 78,y+3,str(n),9,"helv",GREY)
            rule(y,93,482)
        values = [10,14,16,8] if fresh else [14,22,24,12]
        for i,v in enumerate(values):
            x,y = 128+96*i,393-3.5*v
            p.draw_rect((x,y,x+39,392.5), color=None, fill=SEA if v < max(values) else SUN)
            line(x+13,y-5,str(v),10,"hebo")
            line(x+8,410,["17:00","17:30","18:00","18:30"][i],9,"helv",GREY)
        section(460,2,"Paper survey")
        line(68,486,"Staff handed out one questionnaire per person in the waiting area.")
        line(68,508,f"The survey response rate at North Quay was {78 if fresh else 72}%.")
        section(557,3,"Scope of the count")
        line(68,583,"Only passengers boarding on foot were counted.")
        line(68,605,"Bicycles and freight were recorded separately.")
        rule(672)
        line(42,693,"Fictional data for a PageFerry exercise.",9,"helv",GREY)
        line(363,693,"PageFerry  /  Field series",10,"tiit",GREY)
        if not fresh:
            for term, note in [
                ("mean waiting time","Cite 18 minutes for the evening peak."),
                ("survey response rate","Use 72% in the caption for North Quay only."),
                ("passengers boarding on foot","Explain this restriction in the methods section."),
            ]:
                q, = p.search_for(term,quads=True)
                a = p.add_highlight_annot(q)
                a.set_info(title="C. Lin",content=note)
                a.set_colors(stroke=(1,.84,.27))
                a.set_opacity(.61)
                a.update()
        return doc.tobytes(deflate=True,garbage=4,no_new_id=True)


if __name__ == "__main__":
    out=TOOLS.parent / "examples" / "en"
    out.mkdir(exist_ok=True,parents=True)
    for name, render in (("harbour",harbour),("reviewers",reviews)):
        for version in ("old","new"):
            data=render(version=="new")
            path=out/f"{name}-{version}.pdf"
            print(path.name, hashlib.sha256(data).hexdigest())
            path.write_bytes(data)
