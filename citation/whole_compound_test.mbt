///|
fn word_pair(
  a : String,
  b : String,
  repeat~ : Bool = false,
  skip~ : Int32 = 0,
) -> Bool {
  let u = map_for(a, repeat~)
  let v = map_for(b, repeat~)
  let key = "field-surveyabout"
  let i = run_offset(a, key)
  let j = run_offset(b, key)
  u.whole_compound(
    i + skip,
    i + 12,
    v,
    j + skip,
    j + 12,
    reflow_grid(a),
    reflow_grid(b),
  )
}

///|
test "a full compound may rewrap in a unique paragraph" {
  let prefix = "Another field-survey register remains on file.\n"
  let a = prefix + reflow_text("field-\nsurvey")
  let b = prefix + reflow_text("field-survey")
  assert_true(word_pair(a, b))
  assert_true(word_pair(b, a))
  assert_false(word_pair(a, b, skip=1))
  assert_false(word_pair(a, a))
  assert_false(word_pair(b, b))
  assert_false(word_pair(a, b, repeat=true))
  assert_false(word_pair(a, b + " Another fieldsurvey follows."))
  assert_false(word_pair(reflow_text("field-\nsurvey"), b))
}

///|
test "a change of nearby quantity, case or negation stops the proof" {
  let prefix = "Another field-survey register remains on file.\n"
  let a = prefix + reflow_text("field-\nsurvey")
  let b = prefix + reflow_text("field-survey")
  for
    item in [
      ("about each", "about two"),
      ("same ", "same 3 "),
      ("session", "Session"),
      ("should", "should not"),
    ] {
    assert_false(word_pair(a, b.replace_all(old=item.0, new=item.1)))
  }
}
