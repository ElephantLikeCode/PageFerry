///|
test "paired export failures and non-exact writes are separate outcomes" {
  let v = new_comparison()
  assert_true(compare_paper(v, "a", "PJPPJ", "=Pp.#", "=.#=s", "-", "-"))
  for k in [0, 8, 14, 15, 22] {
    assert_eq(v.joint.cells[k], 1)
  }
  assert_eq(v.joint.papers_with_target, 1)
  assert_eq(v.joint.right_off, 1)
  assert_eq(v.joint.left_off, 1)
  assert_eq(v.joint.right_complete, 0)
  assert_eq(v.right.sum.difference.gained, 1)
  assert_eq(v.right.sum.difference.lost, 0)
  assert_eq(v.left.sum.primary.failed, 1)
  assert_eq(v.right.sum.primary.failed, 1)
  assert_true(compare_paper(v, "b", "PJE", "==.", "..=", "", ""))
  assert_eq(v.joint.left_complete, 1)
  assert_eq(v.joint.papers_with_target, 2)
  assert_eq(v.right.sum.difference.lost, 2)
}

///|
test "a witness compares only written unknowns and never creates a target" {
  let v = new_comparison()
  assert_true(
    compare_paper(v, "u", "UUEUUV", "??=.?!", ".?.??.", "!?.+", ".?+!"),
  )
  assert_eq(v.joint.cells[0], 0)
  assert_eq(v.joint.papers_with_target, 0)
  assert_eq(v.joint.left_witness.conflicts, 1)
  assert_eq(v.joint.left_witness.agreed, 1)
  assert_eq(v.joint.left_witness.unresolved, 1)
  assert_eq(v.joint.left_witness.withheld, 1)
  assert_eq(v.right.sum.primary.count, 0)
  assert_true(compare_paper(v, "u2", "UU", ".?", "??", "-", "++"))
  assert_eq(v.joint.left_witness.untested, 2)
  assert_eq(v.joint.right_witness.agreed, 3)
  assert_eq(v.right.sum.primary.exact, 0)
}

///|
test "misaligned witnesses and duplicate keys fail without mutation" {
  let v = new_comparison()
  for wrong in ["", "..", "!!", "+?", "x.", "+.."] {
    assert_false(compare_paper(v, "one", "UPU", "?=.", "?.?", wrong, "++"))
  }
  assert_false(compare_paper(v, "one", "UPU", "?=.", "?.?", "+.", "+."))
  assert_false(compare_paper(v, "one", "UPU", "?=.", "?", "+.", "++"))
  assert_false(compare_paper(v, "one", "UPX", "?=.", "?.?", "+", "+"))
  assert_eq(v.right.sum.papers, 0)
  assert_true(compare_paper(v, "one", "UPU", "?=.", "?.?", "+.", "++"))
  let before = comparison_report(v)
  assert_false(compare_paper(v, "one", "PP", "==", "==", "-", "-"))
  assert_eq(comparison_report(v), before)
  assert_eq(v.left.sum.papers, 1)
  assert_eq(v.right.sum.papers, 1)
}
