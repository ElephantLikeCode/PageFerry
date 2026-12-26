///|
fn example_claim(s : String, t : String) -> Claim {
  {
    source: s,
    dest: t,
    status: "same",
    reason: "aligned",
    exact: true,
    uncertain: false,
    incomplete: false,
    equivalent: true,
    duplicate: false,
    risks: [],
  }
}

///|
test "multiple identities collapse to one quote, regardless of review order" {
  let c = example_claim("a", "x")
  let d = example_claim("b", "x")
  let e = example_claim("c", "y")
  let verdicts = reconcile([c, d, e, c])
  assert_true(verdicts[2].batch)
  for i in [0, 1, 3] {
    assert_true(!verdicts[i].batch)
    assert_eq(verdicts[i].reason, "collision")
  }
  assert_true(reconcile([c, c])[1].batch)
  assert_true(!reconcile([d, c])[1].batch)
}

///|
test "an uncertain match or an existing note cannot be promoted" {
  let c = example_claim("a", "x")
  let rs = reconcile([
    { ..c, uncertain: true, },
    { ..c, equivalent: false, },
    { ..c, duplicate: true, },
    { ..c, status: "changed", },
    { ..c, incomplete: true, },
  ])
  for r in rs {
    assert_false(r.batch)
  }
  assert_eq(rs[1].reason, "typography")
  assert_eq(rs[2].reason, "duplicate")
  assert_eq(rs[3].status, "changed")
}

///|
test "manual notes obey a nonzero crop box" {
  let b : FixedArray[Double] = [7.0, 18.0, 312.0, 504.0]
  assert_eq(note_bounds(b, 312.0, 501.0), [292.0, 484, 312, 504])
  assert_eq(note_bounds(b, 6.9, 125.0).length(), 0)
  assert_eq(note_bounds(b, 30.0, 40.0), [20.0, 30, 40, 50])
}

///|
test "a removed or ambiguous passage has no default target, even after reclassification" {
  let c = example_claim("a", "x")
  let results = reconcile([
    {
      ..c,
      status: "review",
      reason: "outside",
      risks: ["weak", "removed", "outside"],
    },
    { ..c, status: "review", reason: "weak", risks: ["removed"], },
    { ..c, status: "review", reason: "tie", },
    { ..c, dest: "", status: "missing", reason: "removed", },
  ])
  for item in results {
    assert_false(item.batch)
    assert_false(item.preselect)
  }
}

///|
test "an anchored revision can be shown first but still requires review" {
  let c = example_claim("a", "x")
  let results = reconcile([
    c,
    {
      ..c,
      status: "changed",
      reason: "slot",
      exact: false,
      risks: ["revision"],
    },
    { ..c, status: "review", reason: "typography", },
  ])
  assert_true(results[0].batch)
  assert_false(results[1].batch)
  assert_false(results[2].batch)
  for item in results {
    assert_true(item.preselect)
  }
}
