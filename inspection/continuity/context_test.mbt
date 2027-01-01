///|
fn lead() -> String {
  "The copies lay on the table. A field report describes the original survey and the position of the eastern pier. At the inlet, the "
}

///|
fn tail() -> String {
  " was 5.2 mm. The second observer repeated the survey by hand at every station on the incoming tide. Record the instrument number."
}

///|
test "evidence is specific to the selected text plus both sides" {
  let w = "median error"
  let l = lead()
  let r = tail()
  assert_true(@continuity.continuity(l, w, r, l, w, r) is Retained)
  assert_true(
    @continuity.continuity(l, "median\nerror", r, l, w, r) is SameLayoutText,
  )
  assert_true(
    @continuity.continuity(l, "median er-\nror", r, l, "median er-ror", r)
    is SameLayoutText,
  )
  for
    (x, y) in [
      ("median er-\nror", w),
      ("one re-\nsigned record", "one resigned record"),
      ("The original notes", "the original notes"),
      ("station alpha", "stationa lpha"),
      ("median of 0.8%", "median of 0.3%"),
      ("will be reported", "will not be reported"),
      ("measured in µm", "measured in mm"),
      ("re-\nsigned report", "re‐signed report"),
    ] {
    assert_true(@continuity.continuity(l, x, r, l, y, r) is Inspect)
  }
}

///|
test "unchanged words cannot absorb an edit to numbers, polarity or scope" {
  let l = lead()
  let r = tail()
  let w = "significant after adjustment"
  for
    (x, y) in [
      (l + "not ", r),
      (l + "never ", r),
      (l, " was 3.2 mm. " + r),
      (l, " was 5.2 cm. " + r),
      (l, " was 5.2 mm. The second observer withdrew the statement. " + r),
      (l, "was 5.2 mm. " + r),
      ("At the inlet, the ", r),
      (l, " was 5.2 mm."),
    ] {
    assert_true(@continuity.continuity(l, w, r, x, w, y) is Inspect)
  }
}

///|
test "unsafe input and short fragments fail closed" {
  for
    w in [
      "", "the ", "blue", "0123456789.294", "a note\u{00ad} is present", "measured\u{200b} width",
      "see\u{202e} the appendix", "quoted\u{fffd} words", "see \u{e000}notes here",
    ] {
    assert_true(
      @continuity.continuity(lead(), w, tail(), lead(), w, tail()) is Inspect,
    )
  }
  let s = StringBuilder()
  for _ in 0..<561 {
    s.write_char('x')
  }
  let long = s.to_string()
  assert_true(
    @continuity.continuity(
      long,
      "median error",
      tail(),
      long,
      "median error",
      tail(),
    )
    is Inspect,
  )
}

///|
test "ignore gaps at citation punctuation, never between words or digits" {
  let a = lead()
  let b = tail()
  for
    (x, y) in [
      ("the authors (2024 ) reported", "the authors (2024) reported"),
      ("the authors [ 12] reported", "the authors [12] reported"),
      ("the authors, in June", "the authors , in June"),
      ("as noted in 2013 ; this example", "as noted in 2013; this example"),
    ] {
    assert_true(@continuity.continuity(a, x, b, a, y, b) is SameLayoutText)
  }
  for
    (x, y) in [
      ("the survey 1 ,000", "the survey 1,000"),
      ("an error of 1 .2", "an error of 1.2"),
      ("the average cost- price", "the average cost-price"),
      ("the average cost -price", "the average cost-price"),
      ("a scale bar value", "a scalebar value"),
      ("survey 2020 A", "survey 2020A"),
    ] {
    assert_true(@continuity.continuity(a, x, b, a, y, b) is Inspect)
  }
}

///|
test "repeated quotes can block automatic choice without redirecting it" {
  let l = "a page with a clearly identified author and full title"
  let r = "and the same paragraph closing on both sides of the quote"
  assert_true(@continuity.contested(l, r, "another author", r, l, r))
  assert_true(@continuity.contested(l, r, l, "unrelated material", l, r))
  assert_false(@continuity.contested(l, r, l, r, l, r))
  assert_false(@continuity.contested(l, r, "", r, l, "short"))
  assert_false(@continuity.contested(l, r, "an author", r, "same author", r))
  assert_false(@continuity.contested("", "", "", "", "", ""))
}

///|
test "an incomplete clause requires two independent anchors" {
  let same = "a sufficiently long run of unchanged letters with enough words to locate the quoted passage accurately"
  let w = "observed signal"
  assert_true(
    @continuity.continuity("one " + same, w, tail(), "two " + same, w, tail())
    is NeedsDistinctAnchors,
  )
}
