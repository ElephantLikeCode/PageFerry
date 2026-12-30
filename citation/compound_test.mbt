///|
fn literal_index(s : String, repeat~ : Bool = false) -> @citation.PassageIndex {
  let key = s.replace_all(old=" ", new="").replace_all(old="\n", new="")
  @citation.PassageIndex::new(if repeat { [key, key] } else { [key] })
}

///|
fn same_hyphen(
  a : String,
  b : String,
  part : String,
  repeat~ : Bool = false,
) -> Bool {
  let left = @citation.SpellingBook::new([a]).unwrap()
  let right = @citation.SpellingBook::new([b]).unwrap()
  printed(a, part).keeps_hyphen(
    printed(b, part),
    literal_index(a, repeat~),
    literal_index(b),
    left,
    right,
    reflow_grid(a),
    reflow_grid(b),
  )
}

///|
test "both editions print a compound and the selection includes both halves" {
  let prefix = "In a separate archive, a field-survey register remains on file.\n"
  let a = prefix + reflow_text("field-\nsurvey")
  let b = prefix + reflow_text("field-survey")
  let part = "samefield-surveyabout"
  assert_true(same_hyphen(a, b, part))
  assert_true(same_hyphen(b, a, part))
  assert_false(same_hyphen(a, a, part))
  assert_false(same_hyphen(b, b, part))
  assert_false(same_hyphen(a, b, part, repeat=true))
  assert_false(same_hyphen(a, b, "ield-survey"))
  assert_false(same_hyphen(a, b, "field-sur"))
  assert_false(same_hyphen(a, b, "surveyabout"))
}

///|
test "an unconfirmed compound or a conflicting spelling cannot waive review" {
  let prefix = "This field-survey register was filed in advance.\n"
  let a = prefix + reflow_text("field-\nsurvey")
  let b = prefix + reflow_text("field-survey")
  let part = "samefield-surveyabout"
  assert_false(same_hyphen(reflow_text("field-\nsurvey"), b, part))
  assert_false(same_hyphen(a, b + " Another fieldsurvey follows.", part))
  assert_false(same_hyphen(a, b.replace_all(old="session", new="period"), part))
  assert_false(
    same_hyphen(a, b.replace_all(old="should", new="should not"), part),
  )
}

///|
fn wing_pair(a : String, b : String, duplicate~ : Bool = false) -> Bool {
  let i = run_offset(a, "infor-mationabout")
  let j = run_offset(b, "informationabout")
  let source = map_for(a)
  let target = map_for(b, repeat=duplicate)
  source.offset_wrap(
    i,
    i + 12,
    target,
    j,
    j + 11,
    reflow_grid(a),
    reflow_grid(b),
  )
}

///|
test "a one-sided change away from a verified phrase leaves a longer window on the other side" {
  let a = reflow_text("infor-\nmation")
  let b = reflow_text("information").replace_all(
    old="handwritten",
    new="printed",
  )
  assert_true(wing_pair(a, b))
  assert_false(wing_pair(a, b, duplicate=true))
  assert_false(wing_pair(a, b.replace_all(old="same", new="different")))
  assert_false(wing_pair(a, b.replace_all(old="session", new="period")))
  assert_false(wing_pair(a, b.replace_all(old="should", new="should not")))
  assert_false(wing_pair(a + "There is also infor-mation here.", b))
}

///|
test "operator and hyphen annotations stop making claims after manual relocation" {
  for reason in ["retained_hyphen", "symbol_boundary"] {
    assert_true(@citation.evidence(reason, true, false) is Some(_))
    assert_true(@citation.evidence(reason, false, true) is None)
  }
}
