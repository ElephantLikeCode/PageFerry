///|
test "breaks mode does not choose the first occurrence" {
  guard parse_breaks(["--breaks", "--json"]) is Some(opts) else {
    fail("sample")
  }
  guard break_list(opts) is Ok(report) else { fail("error") }
  assert_true(opts.json)
  assert_false(report.truncated)
  assert_eq(report.candidates.length(), 2)
  assert_true(report.candidates[0].breaks.is_empty())
  let marks = report.candidates[1].breaks
  assert_eq(marks.map(d => d.reading), ["long-term", "recalibration"])
  for h in marks {
    assert_false(h.earlier)
    assert_eq(opts.page[h.offset].to_int(), 45)
  }
}

///|
test "reverse, absent and ambiguous input in breaks mode" {
  let old = "long-\nterm calibra-\ntion"
  let current = "🌊 long-term calibration"
  guard parse_breaks(["--breaks", "--after", current, "--quote", old])
    is Some(opts) else {
    fail("syntax")
  }
  guard break_list(opts) is Ok(result) else { fail("input") }
  assert_eq(result.candidates.length(), 1)
  for m in result.candidates[0].breaks {
    assert_true(m.earlier)
    assert_eq(old[m.offset].to_int(), 45)
  }
  // A dash at a real line ending may disappear, while the same
  // punctuation inside a line remains mandatory.
  guard break_list({ ..opts, page: "longterm calibration", }) is Ok(joined) else {
    fail("joined")
  }
  assert_eq(joined.candidates.length(), 1)
  assert_true(joined.candidates[0].joined)
  assert_true(joined.candidates[0].breaks.is_empty())
  guard break_list({
      ..opts,
      quote: "long-term calibra-\ntion",
      page: "longterm calibration",
    })
    is Ok(empty) else {
    fail("empty")
  }
  assert_true(empty.candidates.is_empty())
  for
    args in [
      ["--breaks", "--quote", "x"],
      ["--breaks", "--json", "--json"],
      ["--breaks", "--after", "a", "--after", "b", "--quote", "x"],
      ["--breaks", "--before", "old", "--after", "a", "--quote", "new"],
      ["--breaks", "--quote", "x", "--quote", "y", "--after", "a"],
      ["--breaks", "--after"],
      ["--json"],
      [],
    ] {
    assert_true(parse_breaks(args) is None)
  }
}
