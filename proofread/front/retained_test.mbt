///|
test "a title that keeps the same hyphen across rows is the same title" {
  let old = make_front(
    name="Minutes from the northern long-",
    subtitle="term survey of the waters at East Bay",
  )
  let new = make_front(
    name="Minutes from the northern",
    subtitle="long-term survey of the waters at East Bay",
    box=true,
  )
  assert_true(@front.check(old, new) is Some(_))
  assert_eq(@front.check(old, new), @front.check(new, old))
  assert_eq(@front.caution(old, new), None)
  assert_eq(@front.review_title(old, new, unique=true), None)
}

///|
test "a hyphenated title cannot erase a lexical or numeric difference" {
  let a = make_front(
    name="Minutes from the northern long-",
    subtitle="term survey of the waters at East Bay",
  )
  for
    subtitle in [
      "long term survey of the waters at East Bay", "longterm survey of the waters at East Bay",
      "long–term survey of the waters at East Bay", "long-term survey of the waters at West Bay",
      "long-Term survey of the waters at East Bay",
    ] {
    let b = make_front(name="Minutes from the northern", subtitle~)
    assert_eq(@front.check(a, b), None)
    assert_eq(@front.caution(a, b), Some(@front.Title))
    let ticket = @front.review_title(a, b, unique=true).unwrap()
    assert_eq(
      ticket.original,
      "Minutes from the northern long- term survey of the waters at East Bay",
    )
    assert_eq(ticket.revised, "Minutes from the northern " + subtitle)
  }
}

///|
test "preserve a physical space, short variable, minus, case, or sign" {
  for
    (a, b, c) in [
      ("long- ", "term", "long-term"),
      ("ph−", "scale", "ph−scale"),
      ("x-", "term", "x-term"),
      ("long-", "x", "long-x"),
      ("long-", "Term", "long-Term"),
      ("15-", "day", "15-day"),
    ] {
    let p = "Survey of the inlet and the "
    let q = " time series in the harbour"
    let old = make_front(name=p + a, subtitle=b + q)
    let new = make_front(name=p, subtitle=c + q)
    assert_eq(@front.check(old, new), None)
  }
}

///|
test "never join an unmeasured newline or a moved column" {
  let s = "The guide to regional long-"
  let t = "distance traffic during the early survey"
  let a = make_front(name=s, subtitle=t)
  let b = make_front(name="The guide to regional", subtitle="long-" + t)
  let misplaced = { ..a, rows: a.rows.copy(), }
  misplaced.rows[3] = { ..misplaced.rows[3], left: 118.0, }
  assert_eq(@front.check(misplaced, b), None)
  let inserted = make_front(name=s + "\n" + t, subtitle="Summer catalogue")
  let other = make_front(name=s + t, subtitle="Summer catalogue")
  assert_eq(@front.check(inserted, other), None)
}

///|
test "a body line end can move but the adjacent words must still match" {
  let a = make_front(
    suffix="while the observer completed the new cross-",
    prefix="The latest catalogue places the marked entry inside a separate cabinet away from the shelves used for earlier loans.",
  )
  // The heading begins with a capital, so wrapping before it isn't benign.
  let b = make_front(suffix="while the observer completed the new cross-See")
  assert_eq(@front.check(a, b), None)
  let c = make_front(
    name="Survey of the northern long-",
    subtitle="term moorings in the harbour",
  )
  let d = make_front(
    name="Survey of the northern",
    subtitle="long-term moorings in the harbour",
    suffix="for only three minutes. An early boat left and returned in colder weather in the early evening.",
  )
  assert_eq(@front.check(c, d), None)
  assert_eq(@front.caution(c, d), Some(@front.Nearby))
}

///|
test "hyphenated words beyond a selected body sentence keep the printed hyphen" {
  let end = "during a long-"
  let line = "term test of the inner channel. Measurements were taken on every watch."
  let a = make_front(suffix=end, next_line=line)
  let b = make_front(box=true, suffix="during a", next_line="long-" + line)
  assert_true(@front.check(a, b) is Some(_))
  assert_true(@front.check(b, a) is Some(_))
  assert_eq(@front.caution(a, b), None)
  assert_eq(@front.review_edits(a, b, unique=true), None)
  for spelling in ["long", "long ", "long–", "long−", "Long-"] {
    let c = make_front(suffix="during a", next_line=spelling + line)
    assert_eq(@front.check(a, c), None)
  }
  let d = make_front(
    suffix="during a long-\nterm test",
    next_line="of the inner channel. Measurements were taken on every watch.",
  )
  assert_eq(@front.check(a, d), None)
  let moved = { ..a, rows: a.rows.copy(), }
  let target = moved.rows.length() - 2
  moved.rows[target] = { ..moved.rows[target], left: 110.0, }
  assert_eq(@front.check(moved, b), None)
}
