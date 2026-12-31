///|
test "the hyphen in a stable compound survives a round trip through both books" {
  let a = reflow_text("field-\nsurvey")
  let b = reflow_text("field-survey")
  let i = run_offset(a, "field-surveyabout")
  let j = run_offset(b, "field-surveyabout")
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  let start = run_offset(a, "Copies")
  let l = map_for(a)
  let r = map_for(b)
  assert_true(l.printed_pair(i, i + 12, r, j, j + 12, -1, -1, g, h))
  assert_true(r.printed_pair(j, j + 12, l, i, i + 12, start, start, h, g))
  assert_false(r.printed_pair(j, j + 12, l, i, i + 12, start, start + 1, h, g))
  assert_false(
    l.printed_pair(i, i + 12, map_for(b, repeat=true), j, j + 12, -1, -1, g, h),
  )
  assert_false(l.printed_pair(i, i + 11, r, j, j + 11, -1, -1, g, h))
  assert_false(
    l.printed_pair(
      i,
      i + 12,
      map_for(b, budget=b.length()),
      j,
      j + 12,
      -1,
      -1,
      g,
      h,
    ),
  )
  assert_false(l.printed_pair(i, i + 12, r, j, j + 12, -1, -1, g, []))
  for
    s in [
      b + " A field survey was recorded.",
      b + " The term fieldsurvey was also used.",
      b.replace_all(old="same ", new="next "),
      b.replace_all(old="about each", new="about none"),
      b.replace_all(old="field-survey", new="field‐survey"),
      b.replace_all(old="field-survey", new="field survey"),
    ] {
    assert_false(
      l.printed_pair(
        i,
        i + 12,
        map_for(s),
        j,
        j + 12,
        -1,
        -1,
        g,
        reflow_grid(s),
      ),
    )
  }
  h[(j + 3) * 8] += 9.0
  assert_false(l.printed_pair(i, i + 12, r, j, j + 12, -1, -1, g, h))
}

///|
test "a productive prefix requires independent literal printings" {
  let a = reflow_text("re-\ncover")
  let b = reflow_text("re-cover")
  let i = run_offset(a, "re-coverabout")
  let j = run_offset(b, "re-coverabout")
  let r = map_for(b)
  let h = reflow_grid(b)
  assert_false(
    map_for(a).printed_pair(i, i + 8, r, j, j + 8, -1, -1, reflow_grid(a), h),
  )
  let c = a + "\nWe shall re-cover the volume."
  assert_true(
    map_for(c).printed_pair(i, i + 8, r, j, j + 8, -1, -1, reflow_grid(c), h),
  )
  let d = c + " We shall recover the volume."
  assert_false(
    map_for(d).printed_pair(i, i + 8, r, j, j + 8, -1, -1, reflow_grid(d), h),
  )
}
