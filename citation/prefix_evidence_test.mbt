///|
fn prefixed_pair(a : String, b : String) -> Bool {
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "high-altitudeabout")
  let j = run_offset(b, "high-altitudeabout")
  u.literal_compound(i, i + 13, v, j, j + 13, reflow_grid(a), reflow_grid(b))
}

///|
test "a prefix is insufficient unless independently attested in both books" {
  let a = reflow_text("high-\naltitude")
  let b = reflow_text("high-altitude")
  let start = "A high-altitude station was also recorded.\n"
  assert_false(prefixed_pair(a, b))
  assert_false(prefixed_pair(a, start + b))
  assert_true(prefixed_pair(start + a, b))
  assert_true(prefixed_pair(b, start + a))
  assert_false(
    prefixed_pair(start + a, b + " This highaltitude sample was removed."),
  )
  assert_false(
    prefixed_pair(start + a + " An earlier high altitude reading.", b),
  )
}
