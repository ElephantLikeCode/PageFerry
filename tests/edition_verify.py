"""Verify both branches of the tutorial using downloaded PDFs, not UI state."""
from pathlib import Path
import sys

from verify_site import mupdf, norm, pdfium


def check(folder):
    for lang, name, who, term, old in (
        ("en","en/","C. Lin","mean waiting time","Cite 18 minutes for the evening peak."),
        ("zh","","林澄","平均候船时间","引用 18 分钟，注明是晚高峰。"),
    ):
        samples = Path(__file__).resolve().parents[1] / "examples" / name
        def file(suffix):
            return (folder / (lang+"-"+suffix)).read_bytes()
        assert file("draft.pdf") == (samples / "harbour-old.pdf").read_bytes()
        assert file("revision.pdf") == (samples / "harbour-new.pdf").read_bytes()
        source, empty = mupdf(file("revision.pdf"))
        assert not empty
        for path, text in (("keep.pdf", old), ("edit.pdf", old.replace("18", "12"))):
            data = file(path)
            pages, marks = mupdf(data)
            assert source == pages
            assert marks == pdfium(data) == [(0,who,text,norm(term))]
            print(lang, path, "one exact selection, note and byline")
        excerpts = file("excerpts.md").decode("utf-8-sig")
        assert term in excerpts and who in excerpts and old in excerpts
        assert "\ufffd" not in excerpts


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions")
    check(Path(sys.argv[1]))
