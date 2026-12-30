///|
test "a shared heading alert cannot suppress a change in context" {
  let (s, a) = proof_sheet("Museum A")
  let (t, b) = proof_sheet("Museum B")
  let (u, c) = proof_sheet("Museum B", changed=true)
  let one = @citation.PassageIndex::new([s])
  assert_true(a.common_context(b, one, @citation.PassageIndex::new([t])))
  assert_false(a.common_context(b, one, @citation.PassageIndex::new([t, t])))
  assert_false(a.common_context(c, one, @citation.PassageIndex::new([u])))
}

///|
test "joint review rejects crossing, overlapping, truncated and singular runs" {
  assert_true(@citation.coherent_ranges([1, 5, 10, 14, 5, 9, 25, 29]))
  assert_true(
    @citation.coherent_ranges([0, 9, 1, 10, 18, 23, 12, 17, 28, 34, 30, 36]),
  )
  assert_false(@citation.coherent_ranges([]))
  assert_false(@citation.coherent_ranges([0, 4, 0, 4]))
  assert_false(@citation.coherent_ranges([0, 4, 0, 4, 9, 15, 9, 15, 1]))
  assert_false(@citation.coherent_ranges([1, 7, 8, 14, 6, 10, 15, 19]))
  assert_false(@citation.coherent_ranges([1, 7, 8, 14, 9, 13, 9, 13]))
  assert_false(@citation.coherent_ranges([1, 5, 8, 12, 5, 9, 2, 6]))
  assert_false(@citation.coherent_ranges([1, 5, 8, 12, 5, 9, 15, 20]))
  assert_false(@citation.coherent_ranges([1, 5, 8, 12, 5, 9, 8, 12]))
  assert_false(@citation.coherent_ranges(FixedArray::make(52, 0)))
}
