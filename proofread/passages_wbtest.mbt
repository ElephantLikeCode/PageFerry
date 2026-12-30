///|
fn sample_passage(tag : String) -> Neighbourhood {
  {
    before: "(" +
    tag +
    ") At the western shore, a volunteer scanned the station's paper register for ",
    selected: "high water",
    after: " marks before comparing the printed log with a chart. Some records were incomplete.",
  }
}

///|
test "a copied paragraph is a review hint, not a tie breaker" {
  let a = sample_passage("F")
  let b = sample_passage("I")
  let copy = { ..b, before: "One more page.\n" + b.before, }
  let rows = [{ ..a, selected: "High water", }, copy, a]
  guard repeated_passages(a, rows) is Some(result) else {
    fail("two unaltered quotes")
  }
  assert_eq(result.marker, Some("(F)"))
  assert_eq(result.alternatives.length(), 2)
  let marks = result.alternatives
  assert_eq(marks[0].index, 1)
  assert_eq(marks[0].marker, Some("(I)"))
  assert_eq(marks[1].index, 2)
  assert_eq(marks[1].marker, Some("(F)"))
  assert_true(marks[0].before >= 24 && marks[0].before < marks[1].before)
  assert_eq(marks[0].after, marks[1].after)
  assert_eq(rows[0].selected, "High water")
}

///|
test "neighbours and the quotation are separate, with no dash erasure" {
  let a = sample_passage("F")
  for
    bad in [
      { ..a, before: "not ", },
      { ..a, after: "No longer true.", },
      { ..a, selected: "highwater", },
      { ..a, selected: "high-\nwater", },
      { ..a, after: " not" + a.after, },
      { ..a, before: a.before + "7", },
      { ..a, before: a.before + "−", },
      { ..a, before: a.before + "-", },
    ] {
    assert_eq(repeated_passages(a, [a, bad]), None)
  }
  let b = { ..a, selected: "high\r\n water", }
  assert_true(repeated_passages(a, [b, a]) is Some(_))
  let c = { ..a, before: a.before[4:].to_owned(), }
  assert_eq(passage_marker(c.before), None)
  assert_eq(passage_marker("near(X) test of the marker"), None)
}

///|
test "count scalar values and keep short or unsafe fields out" {
  let a : Neighbourhood = {
    before: "岸上观察记录所使用的测量仪器在每次作业之前还需检查🌊",
    selected: "旧港口",
    after: "当天涨潮的时间和水位都需在当日结束之前重复核对一次。",
  }
  let x = visible_run(a.before)
  assert_eq(x.length(), a.before.length() - 1)
  assert_eq(adjacent_count(x, x, true), x.length())
  guard repeated_passages(a, [a, a]) is Some(m) else { fail("Chinese letters") }
  assert_eq(m.alternatives[1].before, x.length())
  assert_eq(repeated_passages(a, [a]), None)
  assert_eq(repeated_passages(a, Array::make(13, a)), None)
  for code in ["\u{2066}", "\u{0000}", "\u{200b}", "\u{fffd}"] {
    assert_eq(
      repeated_passages(a, [a, a, { ..a, after: a.after + code, }]),
      None,
    )
  }
  let over = "0123456789".repeat(52)
  let b = { ..a, after: over, }
  assert_eq(repeated_passages(b, [b, b]), None)
  let p = { ..a, before: "9999000011112222333344445555", }
  assert_eq(repeated_passages(p, [p, p]), None)
}

///|
test "both flanks need at least 24 nonspace characters" {
  let s = "abcdefghijklmnopqrstuvwx"
  let a : Neighbourhood = { before: s, selected: "tag", after: s, }
  let b = { ..a, before: s[1:].to_owned(), }
  assert_true(repeated_passages(a, [a, a]) is Some(_))
  assert_eq(repeated_passages(a, [a, b]), None)
  let blank = { ..a, selected: "   ", }
  assert_eq(repeated_passages(blank, [blank, blank]), None)
}
