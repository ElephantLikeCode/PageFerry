"""Build and test an isolated copy of the MoonBit library. Never publish it."""
from pathlib import Path
from subprocess import PIPE, run
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
import re

ROOT = Path(__file__).resolve().parents[1]


def moon(cwd, *args):
    run(["moon", *args], cwd=cwd, check=True)


def check_consumer(work, target, version):
    """Compile the public examples as a dependent module, without the repo."""
    # These functions import the library from the consumer package below.
    samples = re.findall(r"^```moonbit(?: nocheck)?\n(.+?)^```", (target / "README.mbt.md").read_text("utf-8"),
                         re.MULTILINE | re.DOTALL)
    if len(samples) != 7:
        raise ValueError("Expected all seven library examples in the package README")
    readme = (target / "proofread" / "README.md").read_text("utf-8")
    demos = re.findall(r"^```moonbit\n(.+?)^```", readme, re.MULTILINE | re.DOTALL)
    if len(demos) != 6:
        raise ValueError("Expected all six proofread examples")
    samples.extend(demos)
    anchor_doc = (target / "proofread/anchors/README.md").read_text("utf-8")
    anchor_test, = re.findall(r"^```moonbit\n(.+?)^```", anchor_doc, re.MULTILINE | re.DOTALL)
    samples.append(anchor_test)
    front_doc = (target / "proofread/front/README.md").read_text("utf-8")
    front_test, = re.findall(r"^```moonbit\n(.+?)^```", front_doc, re.MULTILINE | re.DOTALL)
    samples.append(front_test)
    chapter_doc = (target / "proofread/chapters/README.md").read_text("utf-8")
    ledger_test, = re.findall(r"^```moonbit\n(.+?)^```", chapter_doc, re.MULTILINE | re.DOTALL)
    samples.append(ledger_test)
    sheet = (target / "inspection/sheet/README.md").read_text("utf-8")
    example, = re.findall(r"^```moonbit\n(.+?)^```", sheet, re.MULTILINE | re.DOTALL)
    samples.append(example)
    lens = (target / "inspection/lens/README.md").read_text("utf-8")
    view, yellow = re.findall(r"^```moonbit\n(.+?)^```", lens, re.MULTILINE | re.DOTALL)
    samples.extend([view, yellow])
    continuity_doc = (target / "inspection/continuity/README.md").read_text("utf-8")
    example, = re.findall(r"^```moonbit\n(.+?)^```", continuity_doc, re.MULTILINE | re.DOTALL)
    samples.append(example)
    for name in ("bounds", "reviewcopy", "sections", "handover"):
        guide = (target / "inspection" / name / "README.md").read_text("utf-8")
        example, = re.findall(r"^```moonbit\n(.+?)^```", guide, re.MULTILINE | re.DOTALL)
        samples.append(example)
    consumer = work / "consumer"
    consumer.mkdir()
    (work / "moon.work").write_text('members = ["library", "consumer"]\n', encoding="utf-8")
    (consumer / "moon.mod").write_text(
        'name = "local/reader"\nversion = "0.1.0"\n'
        f'import {{ "ElephantLikeCode/page_ferry@{version}", }}\n', encoding="utf-8")
    (consumer / "moon.pkg").write_text(
        'import { "ElephantLikeCode/page_ferry" @ferry, '
        '"ElephantLikeCode/page_ferry/plaintext", "ElephantLikeCode/page_ferry/inspection", '
        '"ElephantLikeCode/page_ferry/glyphs", "ElephantLikeCode/page_ferry/citation", '
        '"ElephantLikeCode/page_ferry/inspection/sheet", "ElephantLikeCode/page_ferry/inspection/lens", '
        '"ElephantLikeCode/page_ferry/inspection/continuity", '
        '"ElephantLikeCode/page_ferry/inspection/bounds", '
        '"ElephantLikeCode/page_ferry/inspection/reviewcopy", '
        '"ElephantLikeCode/page_ferry/inspection/sections", '
        '"ElephantLikeCode/page_ferry/inspection/handover", '
        '"ElephantLikeCode/page_ferry/citation/measurement", '
        '"ElephantLikeCode/page_ferry/proofread/quotation", '
        '"ElephantLikeCode/page_ferry/proofread/chapters", '
        '"ElephantLikeCode/page_ferry/proofread/anchors", '
        '"ElephantLikeCode/page_ferry/proofread/front", '
        '"ElephantLikeCode/page_ferry/proofread", } for "test"\n', encoding="utf-8")
    probe = """
test "library usage in the package README" {
  let reading = @front.excerpt_change(
    "within 2.05 days of being released.", "within -2.06 days of being released.", false,
  ).unwrap()
  assert_eq(reading.original.marked, "2.05")
  assert_eq(reading.revised.marked, "-2.06")
  let printed = "Note. Measured within -2.06 days of return."
  let (lo, hi) = @sheet.locate_edit(
    printed, 0, 5, "Measured within ", "-2.06", " days of return.", After,
  ).unwrap()
  assert_eq(printed[lo:hi].to_owned(), "-2.06")
  assert_eq(@sheet.locate_edit(printed, 0, 5, "Measured within ", "2.06", " days of return.", After), None)
  assert_eq(yellow_patch(), Some(1))
  assert_eq(check_value(), Some("3.2 → 5.2"))
  assert_eq(inspect_cut("Local calibra-\\ntion changed."), Some("calibra-\\ntion"))
  assert_eq(inspect_cut("Calibration and calibration."), None)
  assert_eq(inspect_cut("calibra-\\ntion calibration"), None)
  assert_eq(omitted_prefix("re-opening", "re-\\nopening", "opening"), Some("re-"))
  assert_eq(omitted_prefix("re-opening", "re-opening", "opening"), None)
  assert_eq(omitted_prefix("re-opening", "pre-\\nopening", "opening"), None)
  let review : FixedArray[FixedArray[String]] = [["Reviewer #1", "How wide is the channel?"]]
  let response : FixedArray[FixedArray[String]] = [["Author response:"], ["Reviewer #1"], ["How wide is the channel?"]]
  assert_eq(entered_reply(review, response), Some(true))
  assert_eq(entered_reply(review, [["Public reviews:"], ["Reviewer #1"], ["On Friday."]]), Some(false))
  assert_eq(entered_reply(review, []), None)
  assert_eq(missing_on_readback(), Some(1))
  assert_eq(@citation.number_caption("x 1%", "x 2%"), "1% → 2%")
  assert_eq(@citation.cue_caption("x 3 mm", "x 3 cm"), "单位有变　mm → cm")
  assert_eq(changed_reading(), Some(("12 cm", "18 cm")))
  let tail = @measurement.following_measure(" wall. Depth was 12 cm.", " wall. Depth was 18 cm.").unwrap()
  assert_eq(tail.after, "18 cm")
  let pairs = @measurement.printed_pairs([
    " in the first [0, 4] minutes.", " in the first [15, 24] minutes.", " in the first [0, 4] minutes.",
  ]).unwrap()
  assert_eq(pairs, ["[0, 4]", "[15, 24]", "[0, 4]"])
  let letter = @chapters.chapters([
    ["Reviewer #3:", "Comment"],
    ["Author response:", "References", "Reviewer #3:", "Comment"],
  ]).unwrap()
  let a = letter.place(0,1).unwrap()
  let b = letter.place(1,3).unwrap()
  assert_eq(b.part,@chapters.AfterReply)
  assert_true(@chapters.needs_check(a,b))
  let entry : @proofread.Neighbourhood = {
    before: "At dawn we measured the water level at the ",
    selected: "north-facing",
    after: " wall. The difference was 12 cm between the two gauges.",
  }
  let revised = { ..entry, after: " wall. The difference was 18 cm between the two gauges." }
  let runs = @quotation.quoted_context(entry, revised, entry).unwrap()
  assert_true(runs.first_after < runs.second_after)
  let crop = line_edge().unwrap()
  assert_true(crop.left < 502.0 && crop.left + crop.width > 502.0)
  assert_true(crop.top < 90.0 && crop.top + crop.height > 102.0)
  let picks = proof_example().unwrap()
  assert_eq(picks.length(), 2)
  assert_eq(picks[0], 2)
  assert_eq(picks[1], 8)
  let (old, fresh) = @sheet.compare("due 16 May", "due 17 May", Selected).unwrap()
  assert_eq(old.changes[0], (4, 6))
  assert_eq(fresh.changes[0], (4, 6))
  let batch = @inspection.Inspection::new(2).unwrap()
  assert_true(batch.draw([1, 0]))
  assert_eq(batch.next(), Some(1))
  let book : @ferry.Book = { pages: [{ text: "A single line.", lines: [0] }] }
  let mark : @ferry.Span = { page: 0, start: 0, end: 13 }
  guard inspect_revision(book, book, mark) is Some(v) else { fail("no verdict") }
  assert_eq(v.choices[0].to.start, 0)
}
"""
    (consumer / "usage_test.mbt").write_text("\n".join(samples + [probe]), encoding="utf-8")
    for backend in ["js", "wasm-gc"]:
        moon(consumer, "test", ".", "--target", backend, "--frozen")


def main():
    manifest = (ROOT / "moon.mod").read_text("utf-8")
    version = re.search(r'^version = "([^"]+)"', manifest, re.MULTILINE).group(1)
    if 'readme = "README.mbt.md"' not in manifest.splitlines():
        raise ValueError("Check the Mooncakes README path")
    # The pinned Desk browser distribution has its own release series.
    if not re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", version):
        raise ValueError("Expected a release version in moon.mod")
    if 'name = "ElephantLikeCode/page_ferry"' not in manifest.splitlines():
        raise ValueError("Check the registry namespace before packaging")
    archive = ROOT / "_build" / "publish" / f"ElephantLikeCode-page_ferry-{version}.zip"
    moon(ROOT, "package")
    required = {"moon.mod", "README.mbt.md", "LICENSE"}
    for package_dir in (".", "citation", "citation/measurement", "glyphs", "inspection", "inspection/sheet", "inspection/lens", "inspection/continuity", "inspection/bounds", "inspection/reviewcopy", "inspection/sections", "inspection/handover", "plaintext", "proofread", "proofread/quotation", "proofread/chapters", "proofread/anchors", "proofread/front", "cmd/walkthrough", "cmd/quote"):
        base = ROOT / package_dir
        files = [base / "moon.pkg", base / "pkg.generated.mbti", *base.glob("*.mbt")]
        if package_dir != ".":
            files.append(base / "README.md")
        required.update(p.relative_to(ROOT).as_posix() for p in files)
    with TemporaryDirectory(prefix="pageferry-module-") as folder, ZipFile(archive) as package:
        work = Path(folder)
        target = work / "library"
        names = package.namelist()
        if len(set(names)) != len(names) or set(names) != required:
            raise ValueError(f"Unexpected module contents: {set(names) ^ required}")
        for name in sorted(required):
            data = package.read(name)
            if data != (ROOT / name).read_bytes():
                raise ValueError(f"Archive differs from source: {name}")
            path = target / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        print(f"{archive.name}: {len(names)} files, {archive.stat().st_size} bytes", flush=True)
        # The registry renders readme_content. Including a custom-named
        # Markdown file in the archive alone does not populate this field.
        moon(target, "doc", "--frozen")
        doc = target / "_build" / "doc" / "ElephantLikeCode" / "page_ferry"
        manuals = sorted(name for name in required if name.endswith(".md"))
        for name in manuals:
            original = (target / name).read_text("utf-8").strip()
            index = doc / Path(name).parent / "resource.json"
            rendered = json.loads(index.read_bytes()).get("readme_content", "")
            if not original or rendered.strip() != original:
                raise ValueError(f"Missing or incomplete Mooncakes documentation for {name}")
        print(f"Verified generated documentation for {len(manuals)} packages", flush=True)
        for backend in ["js", "wasm-gc"]:
            moon(target, "test", "--target", backend)
            # Verify the public CLI, including argument handling in each runtime.
            sample = run(["moon", "run", "cmd/quote", "--target", backend, "--",
                          "--before", "At the inlet, the median error was 3.2 mm.",
                          "--after", "An introduction.",
                          "--after", "At the inlet, the median error was 5.2 mm.",
                          "--quote", "median error", "--json"],
                         cwd=target, check=True, stdout=PIPE, encoding="utf-8")
            candidates = json.loads(sample.stdout)["candidates"]
            if (len(candidates) != 1 or candidates[0]["target"]["page"] != 1
                    or candidates[0]["numeric_change"] != "3.2 → 5.2"):
                raise ValueError(f"Unexpected quotation result on {backend}")
            output = run(["moon", "run", "cmd/quote", "--target", backend, "--",
                          "--breaks", "--json"], cwd=target, check=True, stdout=PIPE, encoding="utf-8")
            result = json.loads(output.stdout)
            hits = result["candidates"]
            if (result["truncated"] or len(hits) != 2 or hits[0]["breaks"] or
                    [m["reading"] for m in hits[1]["breaks"]] != ["long-term", "recalibration"] or
                    [m["retained"] for m in hits[1]["breaks"]] != [True, False] or
                    [m["offset"] for m in hits[1]["breaks"]] != [144, 190]):
                raise ValueError(f"Unexpected line-ending result on {backend}")
        moon(target, "run", "cmd/walkthrough", "--target", "wasm-gc")
        check_consumer(work, target, version)


if __name__ == "__main__":
    main()
