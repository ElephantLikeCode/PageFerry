///|
test "word and paragraph samples keep printed dashes and undecided writes separate" {
  let data = new_comparison()
  assert_true(
    compare_paper(data, "new", "PJJPPPEU", ".=......", "hH~x=.++", "-", "-"),
  )
  let tally = data.right.sum
  assert_eq(tally.primary.count, 6)
  assert_eq(tally.primary.exact, 1)
  assert_eq(tally.primary.near_only, 2)
  assert_eq(tally.primary.other, 2)
  assert_eq(tally.primary.held, 1)
  assert_eq(tally.primary.partial, 2)
  assert_eq(tally.primary.shifted, 0)
  assert_eq(tally.difference.lost, 1)
  assert_eq(tally.difference.gained, 1)
  assert_eq(tally.difference.tied, 1)
  assert_eq(tally.editorial.placed_unknown, 1)
  assert_eq(tally.editorial.exact, 0)
  assert_eq(tally.unknown.placed_unknown, 1)
  assert_eq(data.joint.right_witness.untested, 1)
  assert_eq(data.joint.right_off, 1)
}

///|
test "a word study cannot turn an unlabelled mark into a successful match" {
  let data = new_comparison()
  let initial = comparison_report(data)
  for
    (kind, value) in [
      ("P", "+"),
      ("J", "+"),
      ("V", "+"),
      ("U", "~"),
      ("U", "x"),
      ("E", "h"),
      ("U", "H"),
      ("V", "x"),
      ("J", "!"),
    ] {
    assert_false(compare_paper(data, "a", kind, ".", value, "-", "-"))
    assert_eq(comparison_report(data), initial)
  }
}
