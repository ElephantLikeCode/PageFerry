///|
test "a unique context can distinguish a very short literal quotation, with no permission to write" {
  let a = reflow_text("information")
  let i = run_offset(a, "informationabout")
  let u = map_for(a)
  let b = a.replace_all(old="the same", new="the\nsame")
  assert_true(u.supported_quotation(i, i + 3, map_for(b), i, i + 3))
  assert_false(
    u.supported_quotation(i, i + 3, map_for(b, repeat=true), i, i + 3),
  )
  assert_false(
    u.supported_quotation(
      i,
      i + 3,
      map_for(b.replace_all(old="same", new="next")),
      i,
      i + 3,
    ),
  )
  assert_false(
    u.supported_quotation(
      i,
      i + 3,
      map_for(b.replace_all(old="information", new="in formation")),
      i,
      i + 3,
    ),
  )
}
