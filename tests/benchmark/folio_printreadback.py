"""Reopen a complete set of word exports with a second PDF engine.

MuPDF sets up the page references. PDFium reads both its own character
positions and the stored quadrilaterals. A disagreement stays in the
result even if a visual inspection favours one engine over the other.
"""
import re

from folio_counterresults import with_alerts
from folio_reportaudit import observe
from folio_reportstudy import MODES, checks
from folio_termresults import compare


def second_reader(grade, pair, files, truth, row, doc):
    import fitz
    import pypdfium2
    from folio_pdfium import readback
    assert str(pypdfium2.PDFIUM_INFO) == "156.0.8076.0"
    other = row["pdfium"] = {}
    with fitz.open(pair / "old.pdf") as src:
        other["input"], other["before"] = readback(grade, src, pair / "old.pdf", truth, "before")
    for label, folder in files.items():
        for suffix, file in (("", "raw.pdf"), ("All", "suggested.pdf")):
            method = label + suffix
            path = folder / file
            if not path.is_file():
                assert set(row[method]) == {"."}
                other[method] = row[method]
                continue
            other[method], visible = readback(grade, doc, path, truth, "after")
            assert other.setdefault("after", visible) == visible
    assert "after" in other


def inspect(folder, key, item, task, methods, digests, *, base=None, trial=None):
    if item["status"] != "ok":
        assert not item.get("n")
        if item["status"] == "empty":
            assert task == "words"
            return {"empty": True}
        return {"unavailable": item["status"]}
    row = compare(folder, key, item, digests, task, labels=methods, base=base,
                  trial=trial, word_check=second_reader)
    row = with_alerts(folder, key, row)
    files = {label: folder / "outputs" / app / key for label, app in methods.items()}
    for label, path in (("base", base), ("trial", trial)):
        if path is not None:
            files[label] = path / key
    observe(folder / "pairs" / key, files, row)
    verify_row(row, task)
    return row


def verify_row(row, task):
    checks(row, task)
    if task != "words":
        assert "pdfium" not in row
        return
    other = row["pdfium"]
    assert set(other) == {"input", "before", "after", *MODES}
    for field, values in other.items():
        assert len(values) == len(row["kind"])
        assert re.fullmatch("[=h!]+" if field in ("before", "after") else "[=.!]+", values)
        if field in MODES:
            for a, b in zip(row[field], values, strict=True):
                assert (a == ".") == (b == ".")


def differences(row, mode):
    """Indices are one-based and record even a difference in the source mask."""
    other = row["pdfium"]
    for i, (first, second) in enumerate(zip(row[mode], other[mode], strict=True)):
        if other["input"][i] != "=" or "!" in (other["before"][i], other["after"][i]):
            yield i + 1, "reference"
        if (first == "=") != (second == "="):
            yield i + 1, "coverage"
