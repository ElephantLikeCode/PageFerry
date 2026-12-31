///|
fn printed_sample() -> @reading.Neighbourhood {
  {
    before: "In the November inventory the curator found the ",
    selected: "NW-facing",
    after: " signs near the pier and compared them with the master plan.",
  }
}

///|
test "a sentence can survive in a quotation without matching the revision" {
  let a = printed_sample()
  let revised = {
    ..a,
    after: " signs near the pier but none beyond the jetty.",
  }
  let quote = { ..a, selected: "NW-\nfacing", }
  let s = quoted_context(a, revised, quote).unwrap()
  assert_eq(s.first_after, 16)
  assert_eq(s.second_before, s.first_before)
  assert_true(s.second_after > s.first_after)
  let flip = quoted_context(a, { ..a, selected: "NW-\r\nfacing", }, revised).unwrap()
  assert_eq(flip.first_after, s.second_after)
  assert_eq(flip.second_after, s.first_after)
}

///|
test "do not collapse the spelling or count a number as a sentence" {
  let a = printed_sample()
  for
    selected in [
      "NW facing", "NWfacing", "nw-facing", "NW−facing", "NW-\n\nfacing", "NW- \nfacing",
      "NW‐facing", "NW–facing",
    ] {
    assert_eq(quoted_context(a, { ..a, selected, }, a), None)
  }
  let b = { ..a, selected: "17-19", }
  assert_eq(quoted_context(b, b, { ..b, selected: "17-\n19", }), None)
  let c = { ..a, before: "202420242024202420242024202420242024", }
  assert_eq(quoted_context(c, c, c), None)
  assert_eq(quoted_context(a, a, { ..a, after: " signs near", }), None)
}

///|
test "limited evidence on both candidates is insufficient" {
  let a = printed_sample()
  let b = { ..a, after: " signs near the pier but none beyond the jetty.", }
  assert_eq(quoted_context(a, b, b), None)
  let c = { ..a, selected: "字 段", }
  assert_eq(quoted_context(c, { ..c, selected: "字段", }, c), None)
  assert_eq(quoted_context(a, { ..a, selected: " ", }, a), None)
  assert_eq(
    quoted_context(a, { ..a, before: "🇦🇺\u{200b}" + a.before, }, a),
    None,
  )
}

///|
test "spelling and lengths are Unicode-aware" {
  let a = printed_sample()
  let before = "📖" + a.before
  let b = { ..a, before, selected: "📙  第三期", }
  let c = { ..b, selected: "📙\n第三期", }
  let q = quoted_context(a, a, a).unwrap()
  let s = quoted_context(b, b, c).unwrap()
  assert_eq(s.second_before, q.second_before + 1)
  assert_eq(quoted_context(b, b, { ..c, selected: "📙 第四期", }), None)
  let han : @reading.Neighbourhood = {
    before: "校对时请检查沿海各站在前一次修订中留下来的手写记录和气象图表",
    selected: "北向",
    after: "标志的颜色已经褪去，请参考馆藏原件中保留的文字和方位图。",
  }
  assert_true(quoted_context(han, han, han) is Some(_))
}
