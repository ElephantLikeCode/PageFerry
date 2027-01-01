///|
test "line spacing does not swallow a word boundary, range or minus sign" {
  let q = "The full-length report"
  assert_true(@sections.same_gap(q, "The full- length report"))
  assert_true(@sections.same_gap("non- payment dates", "non-payment dates"))
  assert_false(@sections.same_gap(q, "The full length report"))
  assert_false(@sections.same_gap("collected now here", "collected nowhere"))
  assert_false(@sections.same_gap("median is - 1.3 sec", "median is -1.3 sec"))
  assert_false(@sections.same_gap("grade range 2-3", "grade range 2- 3"))
  assert_false(@sections.same_gap("packet id is A-1", "packet id is A- 1"))
  assert_false(@sections.same_gap("letter and 1-A", "letter and 1- A"))
  assert_false(@sections.same_gap("mean total n=12", "mean total n=21"))
}

///|
test "only a verified unrelated recommendation heading can intervene" {
  assert_eq(@sections.section_owner(true, 2, 1), -2)
  assert_eq(@sections.section_owner(true, 2, 2), 0)
  assert_eq(@sections.section_owner(true, 2, -1), 0)
  assert_eq(@sections.section_owner(false, 2, 1), 0)
  assert_eq(@sections.section_owner(true, 100, 0), 0)
  assert_eq(@sections.section_owner(true, 31, 0), -31)
  assert_eq(@sections.section_owner(false, 31, 0), 31)
}

///|
test "Chinese numbered opinions under a physical heading" {
  assert_eq(@sections.local_owner([1, 2], [4, 9], 5, 7), 1)
  assert_eq(@sections.local_owner([1, 2], [4, 9], 10, 11), 2)
  assert_eq(@sections.local_owner([1, 2], [4, 9], 7, 10), 0)
  assert_eq(@sections.local_owner([1, 1], [4, 9], 5, 6), 0)
  assert_eq(@sections.local_owner([1, 0], [4, 9], 5, 6), 0)
  assert_eq(@sections.local_owner([1, 2], [4, 4], 5, 6), 0)
  assert_eq(@sections.local_owner([1], [4], 3, 3), 0)
  assert_eq(@sections.local_owner([1, 2], [5], 7, 8), 0)
}
