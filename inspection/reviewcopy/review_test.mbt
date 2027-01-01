///|
test "the same phrase follows a reviewer in either ordering" {
  let quote = "The samples were retained."
  assert_true(
    @reviewcopy.route(3, 3, -3, quote, "The samples\nwere retained.", quote)
    is OfferOriginal(0),
  )
  assert_true(
    @reviewcopy.route(3, -3, 3, quote, quote, "The samples   were retained.")
    is OfferOriginal(1),
  )
  for (i, j) in [(2, -3), (0, -3), (-3, -3), (3, 3), (-4, 3), (3, 0)] {
    assert_true(@reviewcopy.route(3, i, j, quote, quote, quote) is Unclear)
  }
}

///|
test "qualifiers, units, text transformations and short phrases" {
  let q = "An increase of 15 mV was recorded"
  for
    v in [
      "An increase of 15 MV was recorded", "An increase of 19 mV was recorded", "An increase of 15 mV was not recorded",
      "An increase of 15 mV was\u200b recorded", "An increase of 15 mV, was recorded",
    ] {
    assert_true(@reviewcopy.route(1, -1, 1, q, v, q) is Unclear)
    assert_true(@reviewcopy.route(1, -1, 1, q, q, v) is Unclear)
  }
  for
    v in [
      "Short note", "2025-02-27, 2025-03-14", "", "This\u202equote is controlled",
    ] {
    assert_true(@reviewcopy.route(1, 1, -1, v, v, v) is Unclear)
  }
}
