///|
fn caption_pair(
  a : String,
  b : String,
  repeated~ : Bool = false,
  drift~ : Bool = false,
  low_budget~ : Bool = false,
) -> @citation.CaptionCheck? {
  let u = map_for(a)
  let v = map_for(
    b,
    repeat=repeated,
    budget=if low_budget { b.length() } else { 48000000 },
  )
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  let i = run_offset(a, "containthesame")
  let j = run_offset(b, "containthesame")
  let x = run_offset(a, "eachsession")
  let y = run_offset(b, "eachsession")
  if drift {
    h[run_offset(b, "(A)The") * 8] += 75.0
  }
  u.caption_note(i, x, v, j, y, g, h)
}

///|
test "the printed word belongs to a longer selection, in either direction" {
  let a = plate_text("Figure 2.", "infor-\nmation")
  let b = plate_text("Fig. 2", "information")
  let p = caption_pair(a, b).unwrap()
  assert_eq(p.number, 2)
  assert_eq(p.before, "infor-↵mation")
  assert_eq(p.after, "information")
  assert_true(p.verified)
  let q = caption_pair(b, a).unwrap()
  assert_true(q.verified)
  assert_eq(q.before, p.after)
  assert_eq(q.after, p.before)
  assert_eq(caption_pair(a, a), None)
  assert_eq(caption_pair(a, b, repeated=true), None)
  assert_eq(caption_pair(a, b, drift=true), None)
  assert_eq(caption_pair(a, b, low_budget=true), None)
  assert_eq(caption_pair(a, b + "\nFIGURE 2:"), None)
  for
    label in [
      "Figure 3.", "Supplementary Figure 2", "Fig. S2.", "Figure 2b", "Table 2",
    ] {
    assert_eq(caption_pair(a, plate_text(label, "information")), None)
  }
}

///|
test "a reciprocal match still exposes an edit to the reader" {
  let a = plate_text("Figure 2.", "infor-\nmation")
  let b = plate_text("Figure 2.", "information")
  for
    pair in [("(A)", "(B)"), ("0.75", "0.76"), ("are listed", "are not listed")] {
    let p = caption_pair(a, b.replace_all(old=pair.0, new=pair.1)).unwrap()
    assert_true(p.old_lead != p.new_lead)
    assert_false(p.shared_lead)
    assert_false(p.verified)
  }
  let q = caption_pair(a, b.replace_all(old="within 20", new="within 25")).unwrap()
  assert_false(q.close)
  assert_false(q.verified)
  assert_eq(
    caption_pair(a, b.replace_all(old="about each", new="after each")),
    None,
  )
  assert_eq(
    caption_pair(a, b.replace_all(old="information", new="infor-mation")),
    None,
  )
  assert_eq(
    caption_pair(a, b + "\nThe sign says infor-mation.").unwrap().verified,
    false,
  )
}

///|
test "the right margin cannot split a significant numeric edit" {
  let a = plate_text("Figure 2.", "infor-\nmation")
  let b = plate_text("Figure 2.", "information")
  let needle = "Any changes must be reported to the local office within 20 working days."
  let x = "each session as the original minutes. "
  let mut padded = "A copy was available from the northern office. "
  while padded.length() + x.length() < 141 {
    padded += "x"
  }
  let before = padded + " 132.40 meters in full sun."
  let after = padded + " 132.45 meters in full sun."
  let u = a.replace_all(old=needle, new=before)
  let v = b.replace_all(old=needle, new=before)
  let w = b.replace_all(old=needle, new=after)
  assert_true(caption_pair(u, v).unwrap().verified)
  let q = caption_pair(u, w).unwrap()
  assert_false(q.verified)
  assert_false(q.close)
}
