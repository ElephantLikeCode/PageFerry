///|
fn cue_between(a : String, b : String, term : String) -> (Int32, Int32)? {
  let book = @citation.SpellingBook::new(["Other", b]).unwrap()
  let at = run_offset(a, term + "about")
  guard map_for(a).review_location(at, at + term.length(), book)
    is Some((1, i, j)) else {
    return None
  }
  map_for(b).review_interval(i, j)
}

///|
test "use a complete passage to restore an intact word or a broken compound" {
  let a = reflow_text("foundations")
  let b = reflow_text("founda-\ntions")
  let i = run_offset(a, "foundationsabout")
  let j = run_offset(b, "founda-tionsabout")
  assert_true(cue_between(a, b, "foundations") == Some((j, j + 12)))
  assert_true(cue_between(b, a, "founda-tions") == Some((i, i + 11)))
  assert_true(cue_between(b, b, "founda-tions") == Some((j, j + 12)))
  let c = reflow_text("North-Slope")
  let d = reflow_text("North-\nSlope")
  let k = run_offset(c, "North-Slopeabout")
  assert_true(cue_between(c, d, "North-Slope") == Some((k, k + 11)))
  assert_true(cue_between(d, c, "North-Slope") == Some((k, k + 11)))
  assert_true(cue_between(c, reflow_text("NorthSlope"), "North-Slope") == None)
  assert_true(
    cue_between(c, reflow_text("North- Slope"), "North-Slope") == None,
  )
  assert_true(cue_between(d, c, "Slope") == None)
}

///|
test "two adjacent copies, edits, budgets and partial words leave the note in review" {
  let a = reflow_text("foundations")
  let b = reflow_text("founda-\ntions")
  let i = run_offset(a, "foundationsabout")
  let many = @citation.SpellingBook::new([a, b]).unwrap()
  let book = @citation.SpellingBook::new([b]).unwrap()
  assert_true(map_for(a).review_location(i, i + 11, many) == None)
  assert_true(map_for(a, repeat=true).review_location(i, i + 11, book) == None)
  let small = @citation.SpellingBook::new([b], budget=b.length()).unwrap()
  assert_true(map_for(a).review_location(i, i + 11, small) == None)
  assert_true(map_for(a).review_location(i + 2, i + 11, book) == None)
  assert_true(map_for(a).review_location(i, i + 10, book) == None)
  assert_true(cue_between(a, reflow_text("foundation"), "foundations") == None)
  assert_true(cue_between(a, reflow_text("Foundations"), "foundations") == None)
  assert_true(
    cue_between(a, b.replace_all(old="same", new="old"), "foundations") == None,
  )
  assert_true(
    cue_between(a, b.replace_all(old="about", new="around"), "foundations") ==
    None,
  )
  assert_true(cue_between(b, a, "tions") == None)
  assert_true(map_for(a).review_interval(-1, 4) == None)
  assert_true(map_for(a).review_interval(5, 5) == None)
  assert_true(map_for(a).review_interval(1, 100000) == None)
}

///|
test "a second spelling or a hanging suffix is not a unique address" {
  let a = reflow_text("field-survey")
  let b = reflow_text("field-\nsurvey")
  let i = run_offset(a, "field-surveyabout")
  assert_true(cue_between(a, b, "field-survey") == Some((i, i + 12)))
  assert_true(cue_between(b, a, "field-survey") == Some((i, i + 12)))
  let both = @citation.SpellingBook::new([a, b]).unwrap()
  assert_true(map_for(a).review_location(i, i + 12, both) == None)
  assert_true(cue_between(b, a, "survey") == None)
  assert_true(cue_between(a, a, "survey") == None)
}
