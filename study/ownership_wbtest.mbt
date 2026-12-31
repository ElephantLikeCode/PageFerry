///|
fn source_example() -> SourceRows {
  {
    key: "note",
    roles: ["R-Q", "R-QR", "Q-Q", "Q-QR", "R-R"],
    auto: "..=..",
    group: ".==..",
    gamma: "XX=.!",
    reviewed: "XX==+",
    eligible: ".g.r.",
    clicks: 4,
  }
}

///|
test "a surviving original and a published quotation require different answers" {
  let rows = [source_example()]
  let a = classify_sources(rows, "surviving").unwrap()
  assert_eq(a.marks.length(), 4)
  assert_eq(a.marks[0], ("note", 1))
  assert_eq(a.columns[0].exact, 1)
  assert_eq(a.columns[1].exact, 2)
  assert_eq(a.columns[1].withheld, 2)
  assert_eq(a.columns[2].opposite, 1)
  assert_eq(a.columns[2].other, 1)
  assert_eq(a.columns[3].duplicate, 1)
  assert_eq(a.shared, 1)
  assert_eq(a.group_only, 1)
  assert_eq(a.neither, 2)
  assert_eq(a.individual, 1)
  assert_eq(a.one_choice, 1)
  let b = classify_sources(rows, "other").unwrap()
  assert_eq(b.columns[0].withheld, 1)
  assert_eq(b.columns[2].opposite, 1)
  assert_eq(b.columns[2].exact, 0)
  assert_eq(b.marks, [("note", 0)])
  assert_eq(b.review_papers, 0)
}

///|
test "check hidden columns, impossible roles and group actions" {
  let r = source_example()
  let broken : Array[SourceRows] = [
    { ..r, key: "", },
    { ..r, auto: "...=.", },
    { ..r, reviewed: "=X==+", },
    { ..r, gamma: "XXX.!", },
    { ..r, clicks: 2, },
    { ..r, eligible: ".r.r.", },
    { ..r, group: "..=..", },
    { ..r, group: ".+=..", },
    { ..r, roles: ["Q-Z", "R-QR", "Q-Q", "Q-QR", "R-R"], },
    { ..r, reviewed: "XX==", },
  ]
  for row in broken {
    assert_true(classify_sources([row], "both") is None)
  }
  assert_true(classify_sources([r, r], "both") is None)
  assert_true(classify_sources([r], "unknown") is None)
  assert_true(classify_sources([], "other") is None)
  assert_eq(source_report("bad", "same"), "")
}

///|
test "exact text can be withheld while reading and never changes on its own" {
  let r = source_example()
  let a : SourceRows = { ..r, auto: r.group, eligible: "...r.", clicks: 2, }
  let b : SourceRows = { ..a, key: "other", clicks: 1, eligible: ".....", }
  let c = classify_sources([a, b], "both").unwrap()
  assert_eq(c.papers, 2)
  assert_eq(c.individual, 1)
  assert_eq(c.columns[1].withheld, 2)
  assert_eq(c.review_papers, 0)
  let d = classify_sources([r], "same").unwrap()
  assert_eq(d.columns[1].exact, 1)
  assert_eq(d.columns[2].opposite, 0)
}
