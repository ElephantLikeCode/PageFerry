///|
test "the source selector distinguishes repeated phrases, including overlaps" {
  let line = "North gate: 14 days. South gate: 14 days."
  guard @plaintext.Document::new([line, "North gate: 14 days."]) is Ok(doc) else {
    fail("no document")
  }
  assert_true(doc.select("14 days") is Err(AmbiguousSource))
  assert_true(doc.select("14 days", page=0) is Err(AmbiguousSource))
  assert_true(
    doc.select("14 days", prefix="North gate: ") is Err(AmbiguousSource),
  )
  guard doc.select("14 days", prefix="South gate: ", suffix=".") is Ok(x) else {
    fail("no selection")
  }
  assert_eq(x.page, 0)
  assert_eq(doc.slice(x), Some("14 days"))
  assert_true(doc.select("14 days", page=1) is Ok(_))
  assert_true(doc.select("14 days", page=2) is Err(InvalidPage))
  assert_true(doc.select("14 days", suffix="!") is Err(MissingSource))
  assert_true(doc.select("14 days", prefix="gate:") is Err(MissingSource))
  assert_true(
    @plaintext.compare(["aaaa"], ["aaaa"], "aaa") is Err(AmbiguousSource),
  )
}

///|
test "quotes may not cross page boundaries or start inside a surrogate" {
  let pages = ["🌊Sample", "next section"]
  guard @plaintext.Document::new(pages) is Ok(doc) else { fail("no document") }
  pages[0] = "changed after indexing"
  assert_true(doc.select("Samplenext") is Err(MissingSource))
  assert_true(doc.select("Sample") is Ok({ page: 0, start: 2, end: 8, }))
  assert_true(doc.slice({ page: 0, start: 0, end: 1, }) is None)
  assert_true(doc.slice({ page: 0, start: 4, end: 100, }) is None)
  assert_true(doc.slice({ page: 0, start: -1, end: 1, }) is None)
  assert_true(
    doc.inspect(doc, { page: 0, start: 1, end: 2, }) is Err(InvalidBoundary),
  )
  assert_true(
    doc.inspect(doc, { page: 0, start: 5, end: 5, }) is Err(EmptySelection),
  )
  assert_true(
    doc.inspect(doc, { page: 2, start: 0, end: 5, }) is Err(InvalidPage),
  )
  assert_true(
    doc.inspect(doc, { page: 0, start: 0, end: 1, }) is Err(InvalidBoundary),
  )
  assert_true(doc.select(" ") is Err(EmptySelection))
  assert_true(doc.select(" Sample") is Err(InvalidBoundary))
  assert_true(doc.select("o".repeat(1601)) is Err(LimitExceeded))
  assert_true(@plaintext.Document::new([]) is Err(NoPages))
  assert_true(
    @plaintext.Document::new(Array::make(1701, "")) is Err(LimitExceeded),
  )
}

///|
test "preserve CRLF, internal blanks, astral characters and raw source offsets" {
  let p = "🌊  A\r\n  signed \tchecklist was returned today."
  let q = "\n🌊  A\n\nsigned checklist was returned today."
  guard @plaintext.compare([p], [q], "signed \tchecklist") is Ok(r) else {
    fail("no match")
  }
  assert_eq(r.source.start, 9)
  assert_eq(r.source.end, 26)
  assert_eq(r.candidates.length(), 1)
  let best = r.candidates[0]
  assert_true(best.normalized_exact)
  assert_true(best.difference is EditedSelection)
  assert_eq(q[best.target.start:best.target.end].to_owned(), "signed checklist")
  assert_eq(r.invalid_boundaries, 0)
}

///|
test "an exact selection can change meaning on a different page" {
  let a = "At the inlet, the median error was 3.2 mm."
  let b = "At the inlet, the median error was 5.2 mm."
  guard @plaintext.compare([a], ["A new introduction.", b], "median error")
    is Ok(r) else {
    fail("no match")
  }
  assert_eq(r.candidates.length(), 1)
  let best = r.candidates[0]
  assert_eq(best.target.page, 1)
  assert_true(best.difference is EditedContext)
  assert_true(best.normalized_exact)
  assert_eq(best.numeric_change, "3.2 → 5.2")
  assert_true(r.entry() is Some({ target: None, .. }))
  assert_true(
    r.entry(index=0) is Some({ decision: Pending, target: Some(_), .. }),
  )
  assert_true(r.entry(index=1) is None)
  assert_true(r.entry(index=-1) is None)
}

///|
test "a negation changes the window but is never labeled a number edit" {
  let a = "The difference was significant after adjustment."
  let b = "The difference was not significant after adjustment."
  guard @plaintext.compare([a], [b], "significant after adjustment") is Ok(r) else {
    fail("no match")
  }
  assert_eq(r.candidates.length(), 1)
  assert_true(r.candidates[0].difference is EditedContext)
  assert_eq(r.candidates[0].numeric_change, "")
  assert_true(r.candidates[0].excerpt.contains("not 〔significant"))
  assert_true(r.alignment != "same")
}

///|
test "a normalised hit can hide an altered word boundary" {
  let a = "The observation team is now here in the field."
  let b = "The observation team is nowhere in the field."
  guard @plaintext.compare([a], [b], "now here") is Ok(r) else {
    fail("no result")
  }
  assert_eq(r.candidates.length(), 1)
  assert_true(r.candidates[0].normalized_exact)
  assert_true(r.candidates[0].difference is EditedSelection)
  assert_eq(r.candidates[0].numeric_change, "")
}

///|
test "the caller may inspect multiple raw ranges without changing either document" {
  let text = "第一节。📘保留十四天。第二节。可在四楼办理。"
  guard @plaintext.Document::new([text]) is Ok(a) else { fail("bad source") }
  guard @plaintext.Document::new(["封面", text]) is Ok(b) else {
    fail("bad target")
  }
  for quote in ["📘保留十四天", "可在四楼办理"] {
    guard a.select(quote) is Ok(original) else { fail("missing span") }
    guard a.inspect(b, original) is Ok(output) else {
      fail("failed to inspect")
    }
    assert_eq(output.candidates.length(), 1)
    let candidate = output.candidates[0]
    assert_true(candidate.difference is SameWindow)
    assert_eq(candidate.target.page, 1)
    assert_eq(b.slice(candidate.target), Some(quote))
    assert_eq(a.slice(original), Some(quote))
  }
}
