"""Build both field reports with an identical comparison calculator."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
STUDY = HERE.parents[1] / "docs" / "review-0.13.0"


def collect(directory, archive):
    with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=9) as z:
        for src in sorted(directory.iterdir()):
            if src.is_file() and src.suffix in (".md", ".csv", ".json", ".py"):
                entry = ZipInfo(src.name, date_time=(2027, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                z.writestr(entry, src.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)


def build_reports(out):
    def read(name):
        return (HERE / name).read_text(encoding="utf-8").strip()
    css = read("study.css")
    js = read("study.js")
    comparison = json.loads((STUDY / "placement" / "summary.json").read_bytes())
    data = json.dumps(comparison, ensure_ascii=True, sort_keys=True, separators=(",", ":"))
    # Embed frozen counters only. The downloadable evidence is separate.
    placement = read("placement-report.js")
    if placement.count("@PLACEMENT@") != 1 or "<" in data or ">" in data:
        raise ValueError("Check placement data")
    js += "\n" + placement.replace("@PLACEMENT@", data)
    proof = out / "proof"
    proof.mkdir(exist_ok=True, parents=True)
    for lang, name in (("zh", "compare.html"), ("en", "compare.en.html")):
        raw = read("study." + lang + ".html")
        if raw.count("@STYLE@") != 1 or raw.count("@STUDY@") != 1:
            raise ValueError("Check the field report template")
        page = raw.replace("@STYLE@", css).replace("@STUDY@", js)
        (proof / name).write_bytes((page + "\n").encode("utf-8"))
    collect(STUDY / "results", proof / "evidence.zip")
    collect(STUDY / "placement", proof / "placement.zip")
    if (STUDY / "languages").is_dir():
        collect(STUDY / "languages", proof / "languages.zip")


if __name__ == "__main__":
    import sys
    build_reports(Path(sys.argv[1]))
