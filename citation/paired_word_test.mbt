///|
test "first hit must include the prefix on its own line" {
  let a = reflow_text("field-survey")
  let b = reflow_text("field-\nsurvey")
  let one = map_for(a)
  let two = map_for(b)
  let i = run_offset(a, "field-surveyabout")
  let j = run_offset(b, "field-surveyabout")
  assert_true(one.word_span(i, i + 12, two) == Some((j, j + 12)))
  assert_true(one.word_span(i + 6, i + 12, two) == None)
  assert_true(two.word_span(j + 6, j + 12, one) == None)
  assert_true(one.word_span(i, i + 12, map_for(b, repeat=true)) == None)
  assert_true(
    one.word_span(i, i + 12, map_for(reflow_text("fieldsurvey"))) == None,
  )
  assert_true(
    one.word_span(i, i + 12, map_for(reflow_text("field-\n survey"))) == None,
  )
  assert_true(
    one.word_span(i, i + 12, map_for(reflow_text("field survey"))) == None,
  )
  assert_true(
    one.word_span(i, i + 12, map_for(reflow_text("fields-\nurvey"))) == None,
  )
}

///|
test "two unique anchors must identify one full word on one page" {
  let a = reflow_text("information")
  let b = reflow_text("informa-\ntion")
  let one = map_for(a)
  let two = map_for(b)
  let i = run_offset(a, "informationabout")
  let j = run_offset(b, "informa-tionabout")
  let u = @citation.SpellingBook::new(["Unrelated", b]).unwrap()
  assert_eq(one.word_page(i, i + 11, u), Some(1))
  assert_true(one.word_span(i, i + 11, two) == Some((j, j + 12)))
  assert_true(two.word_span(j, j + 12, one) == Some((i, i + 11)))
  assert_true(one.word_span(i, i + 11, one) == None)
  assert_true(
    one.word_span(i, i + 11, map_for(b.replace_all(old="same", new="other"))) ==
    None,
  )
  let v = @citation.SpellingBook::new([b, b]).unwrap()
  assert_eq(one.word_page(i, i + 11, v), None)
  let partial = @citation.SpellingBook::new([
    "The information desk", "about each session",
  ]).unwrap()
  assert_eq(one.word_page(i, i + 11, partial), None)
}

///|
test "two witnesses confirm a changed line break, never an isolated vocabulary match" {
  let a = reflow_text("infor-\nmation")
  let b = reflow_text("information")
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "infor-mationabout")
  let j = run_offset(b, "informationabout")
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  assert_true(u.paired_word(i, i + 12, v, j, j + 11, g, h))
  assert_true(v.paired_word(j, j + 11, u, i, i + 12, h, g))
  assert_false(u.paired_word(i, i + 12, u, i, i + 12, g, g))
  assert_false(u.paired_word(i, i + 12, v, j, j + 11, g, []))
  assert_false(u.paired_word(i + 1, i + 12, v, j + 1, j + 11, g, h))
  assert_false(
    u.paired_word(i, i + 12, map_for(b, repeat=true), j, j + 11, g, h),
  )
  for
    alt in [
      b + "\nMore infor-mation.",
      b.replace_all(old="20 working", new="12 working"),
      b.replace_all(old="about each", new="about their"),
    ] {
    assert_false(
      u.paired_word(i, i + 12, map_for(alt), j, j + 11, g, reflow_grid(alt)),
    )
  }
  h[(j + 3) * 8] += 8.0
  assert_false(u.paired_word(i, i + 12, v, j, j + 11, g, h))
}

///|
test "the first glyph of the word can supply two printed letters" {
  let a = reflow_text("ﬁnan-\ncial")
  let b = reflow_text("financial")
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "ﬁnan-")
  let j = run_offset(b, "financial")
  assert_true(u.word_span(i, i + 10, v) == Some((j, j + 9)))
  assert_true(v.word_span(j, j + 9, u) == Some((i, i + 10)))
  assert_true(u.word_span(i + 1, i + 10, v) == None)
  assert_true(u.word_span(i, i + 9, v) == None)
}
