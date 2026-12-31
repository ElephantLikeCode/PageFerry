///|
/// One sample checks the printed glyph addresses as well as the article-
/// wide counts. The line break contributes a dash, but no newline glyph.
fn plate_text(label : String, word : String) -> String {
  label +
  "\n(A) The register for trial 0.75. All local collections are listed.\n" +
  reflow_text(word)
}

///|
fn probe_plate(
  a : String,
  b : String,
  repeat~ : Bool = false,
  drift~ : Bool = false,
) -> Int32? {
  let u = map_for(a)
  let v = map_for(b, repeat~)
  let i = run_offset(a, "infor-mationabout")
  let j = run_offset(b, "informationabout")
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  if drift {
    let line = run_offset(b, "(A)The")
    h[line * 8] += 120.0
  }
  u.figure_break(i, i + 12, v, j, j + 11, g, h)
}

///|
test "a real break in a numbered caption can change size without changing the panel" {
  let old = plate_text("Figure 2.", "infor-\nmation")
  let revised = plate_text("Fig. 2", "information")
  assert_eq(probe_plate(old, revised), Some(2))
  assert_eq(probe_plate(old, revised, repeat=true), None)
  assert_eq(probe_plate(old, revised, drift=true), None)
  let i = run_offset(old, "infor-mationabout")
  let j = run_offset(revised, "informationabout")
  let u = map_for(old)
  let v = map_for(revised)
  let g = reflow_grid(old)
  let h = reflow_grid(revised)
  assert_eq(v.figure_break(j, j + 11, u, i, i + 12, h, g), Some(2))
  assert_eq(u.figure_break(i + 1, i + 12, v, j, j + 11, g, h), None)
  assert_eq(u.figure_break(i, i + 12, v, j, j + 11, [], h), None)
  assert_eq(u.figure_break(i, i + 12, v, j, j + 11, g, []), None)
  assert_eq(probe_plate(plate_text("Figure 2.", "infor-mation"), revised), None)
  assert_eq(probe_plate(old, revised + "\nFIGURE 2:"), None)
  assert_eq(
    probe_plate(old, revised + "\nThis desk stores infor-mation."),
    None,
  )
}

///|
test "panel, number, supplementary status and changes well outside the 72 character frame" {
  let a = plate_text("Figure 2.", "infor-\nmation")
  for
    label in [
      "Figure 3.", "Table 2", "Figure 02:", "Supplementary Fig. 2", "Figure S2.",
      "fig. 2b", "See Figure 2.", "Figure 2. Appendix", "Figure 2.1",
    ] {
    assert_eq(probe_plate(a, plate_text(label, "information")), None)
  }
  let b = plate_text("Figure 2.", "information")
  for
    change in [
      ("(A)", "(B)"),
      ("0.75", "0.76"),
      ("are listed", "are not listed"),
      ("trial", "Trial"),
    ] {
    assert_eq(probe_plate(a, b.replace_all(old=change.0, new=change.1)), None)
  }
  assert_eq(
    probe_plate(
      plate_text("Supplementary Fig. 2", "infor-\nmation"),
      plate_text("Supplementary Figure 2.", "information"),
    ),
    Some(1002),
  )
  assert_eq(
    probe_plate(
      plate_text("Figure S2", "infor-\nmation"),
      plate_text("FIG. S2.", "information"),
    ),
    Some(2002),
  )
}

///|
test "literal compounds and ordinary spans in the same caption" {
  let a = plate_text("Figure 5", "field-\nsurvey")
  let b = plate_text("Figure 5", "field-survey")
  let c = plate_text("Figure 6", "field-survey")
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "field-surveyabout")
  let j = run_offset(b, "field-surveyabout")
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  assert_eq(u.figure_compound(i, i + 12, v, j, j + 12, g, h), Some(5))
  assert_eq(v.figure_compound(j, j + 12, u, i, i + 12, h, g), Some(5))
  assert_eq(u.figure_compound(i, i + 12, map_for(c), j, j + 12, g, h), None)
  assert_eq(v.figure_compound(j, j + 12, v, j, j + 12, h, h), None)
  assert_eq(v.figure_passage(j, j + 12, v, j, j + 12, h, h), Some(5))
  assert_eq(v.figure_passage(j, j + 12, map_for(c), j, j + 12, h, h), None)
  assert_eq(v.figure_passage(j, j + 8, v, j, j + 12, h, h), None)
}
