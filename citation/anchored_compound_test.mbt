///|
/// Keep the shifted title independent from this call. The caller must
/// already know the section. A matching section alone cannot authorize it.
test "anchored compound needs a whole token and an independently printed continuation" {
  let a = reflow_text("field-\nsurvey")
  let b = reflow_text("field-survey")
  let u = map_for(a)
  let v = map_for(b)
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  let i = run_offset(a, "field-surveyabout")
  let j = run_offset(b, "field-surveyabout")
  assert_true(u.anchored_compound(i, i + 12, v, j, j + 12, g, h))
  assert_true(v.anchored_compound(j, j + 12, u, i, i + 12, h, g))
  assert_false(u.anchored_compound(i, i + 12, u, i, i + 12, g, g))
  assert_false(u.anchored_compound(i, i + 12, v, j, j + 12, g, []))
  for range in [(-1, 12), (0, 11), (1, 12), (0, 13), (1, 10), (12, 0)] {
    assert_false(
      u.anchored_compound(i + range.0, i + range.1, v, j, j + 12, g, h),
    )
    assert_false(
      u.anchored_compound(i, i + 12, v, j + range.0, j + range.1, g, h),
    )
  }
  // Put the second line in a different column.
  g[(i + 6) * 8] += 170.0
  assert_false(u.anchored_compound(i, i + 12, v, j, j + 12, g, h))
}

///|
test "another spelling or repeated passage blocks this compound in both directions" {
  let before = reflow_text("field-\nsurvey")
  let after = reflow_text("field-survey")
  let x = map_for(before)
  let a = run_offset(before, "field-surveyabout")
  let b = run_offset(after, "field-surveyabout")
  let g = reflow_grid(before)
  for
    alt in [
      after + "\nThe fieldsurvey is ready.",
      after + "\nA FIELD SURVEY on Friday.",
      after.replace_all(old="field-survey", new="Field-survey"),
      after.replace_all(old="field-survey", new="field- survey"),
      after.replace_all(old="should", new="should not"),
      after + "\n" + after,
    ] {
    let y = map_for(alt)
    let h = reflow_grid(alt)
    assert_false(x.anchored_compound(a, a + 12, y, b, b + 12, g, h))
    assert_false(y.anchored_compound(b, b + 12, x, a, a + 12, h, g))
  }
}
