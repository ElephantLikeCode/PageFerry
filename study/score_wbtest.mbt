///|
test "unknown locations, rewrites and policy probes never enter exact recall" {
  let t = new_study()
  assert_true(add_paper(t, "one", "PPJEEUUVV", "==..=.?.!", "=P=Ew?..!"))
  let v = t.sum
  assert_eq(v.papers, 1)
  assert_eq(v.marks, 9)
  assert_eq(v.primary.count, 3)
  assert_eq(v.primary.exact, 2)
  assert_eq(v.primary.partial, 1)
  assert_eq(v.primary.near_only, 1)
  assert_eq(v.printed.exact, 1)
  assert_eq(v.joined.exact, 1)
  assert_eq(v.editorial.extra, 1)
  assert_eq(v.editorial.wrong_page, 1)
  assert_eq(v.unknown.placed_unknown, 1)
  assert_eq(v.veto.bypassed, 1)
  assert_eq(v.difference.gained, 1)
  assert_eq(v.difference.lost, 1)
  assert_eq(v.difference.tied, 1)
  assert_eq(v.difference.new_mismatches, 1)
  assert_eq(v.difference.held_to_exact, 1)
}

///|
test "per-paper wins count a cancellation once and exclude unscored papers" {
  let t = new_study()
  assert_true(t.accumulate("a", "PPJ", "..P", "==="))
  assert_true(t.accumulate("b", "PJJ", "==.", "s.."))
  assert_true(t.accumulate("c", "UJ", "?=", ".="))
  assert_true(t.accumulate("d", "EU", "P?", ".."))
  assert_eq(t.sum.papers, 4)
  let v = t.sum.difference
  assert_eq(v.ahead, 1)
  assert_eq(v.behind, 1)
  assert_eq(v.tied, 1)
  assert_eq(v.most_gain, 3)
  assert_eq(v.most_loss, 2)
  assert_eq(v.lost, 2)
  assert_eq(v.exact_to_held, 1)
  assert_eq(v.fixed_mismatches, 1)
  assert_eq(v.new_mismatches, 1)
}

///|
test "reject incomplete, duplicate or misclassified packets without changing counts" {
  let t = new_study()
  assert_true(t.accumulate("a", "P", "=", "#"))
  assert_eq(t.sum.primary.failed, 1)
  assert_eq(t.sum.primary.other, 0)
  let before = summary(t)
  assert_false(t.accumulate("a", "P", ".", "="))
  assert_false(t.accumulate("", "P", ".", "="))
  for
    (kind, old, now) in [
      ("", "", ""),
      ("PJ", "==", "="),
      ("PP", ".", "=="),
      ("PU", "=?", "=="),
      ("PV", ".!", "=?"),
      ("PP", "=!", "=="),
      ("JE", ".=", "=?"),
      ("PX", "==", "=="),
      ("P", "q", "."),
    ] {
    assert_false(t.accumulate("b", kind, old, now))
    assert_eq(summary(t), before)
  }
  assert_true(t.accumulate("b", "JP", ".=", "=="))
}

///|
test "the primary outcome and the diagnostic rows count disjoint offsets" {
  let t = new_study()
  let row = "=PSEpsedbwir.#"
  let kind = "PPPPPPPPPPPPPP"
  assert_true(t.accumulate("a", kind, row, row))
  let v = t.sum.primary
  assert_eq(v.exact, 1)
  assert_eq(v.near_only, 3)
  assert_eq(v.other, 8)
  assert_eq(v.partial, 2)
  assert_eq(v.shifted, 2)
  assert_eq(v.extra, 2)
  assert_eq(v.wrong_page, 1)
  assert_eq(v.held, 1)
  assert_eq(v.failed, 1)
  assert_eq(v.count, v.exact + v.near_only + v.other + v.held + v.failed)
}
