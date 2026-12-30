///|
fn letter_pair(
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
  u.literal_compound(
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
test "a full word retains the two printed parts without a separate dictionary entry" {
  let before = reflow_text("field-\nsurvey")
  let after = reflow_text("field-survey")
  assert_true(letter_pair(before, after))
  assert_true(letter_pair(after, before))
  assert_false(letter_pair(after, before, skip=1))
  assert_false(letter_pair(after, after))
  assert_false(letter_pair(before, before))
  assert_false(letter_pair(before, after, repeat=true))
  for
    suffix in [
      " The fieldsurvey was finished.", " The field survey was finished.", " The field\nsurvey was finished.",
    ] {
    assert_false(letter_pair(before + suffix, after))
    assert_false(letter_pair(before, after + suffix))
  }
  let w1 = before.replace_all(old="original minutes", new="original 20 minutes")
  let w2 = after.replace_all(old="original minutes", new="original 25 minutes")
  assert_false(letter_pair(w1, w2))
  // A later sentence outside the comparison window is not certified.
  assert_true(letter_pair(before, after.replace_all(old="20", new="25")))
  for
    edit in [
      ("each", "every"),
      ("same", "old"),
      ("should", "should not"),
      ("as the original", "as the 20 original"),
      ("session", "Session"),
    ] {
    assert_false(letter_pair(before, after.replace_all(old=edit.0, new=edit.1)))
  }
}
