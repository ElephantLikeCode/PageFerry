///|
test "verbatim and editorial changes differ, even if only a unit changed" {
  assert_true(
    @handover.classify(2, "张", "12 mm", "12 mm", 4, "张", "12 mm", 4)
    is Verbatim,
  )
  assert_true(
    @handover.classify(2, "张", "12 mm", "12 cm", 4, "张", "12 cm", 4)
    is Amended,
  )
  assert_true(@handover.classify(2, "", "note", "", 1, "", "", 1) is Amended)
  assert_true(
    @handover.classify(0, "", "note", "", -1, "", "", -1) is Unresolved,
  )
  assert_true(
    @handover.classify(1, "名", "note", "", -1, "", "", -1) is LeftInSource,
  )
}

///|
test "a replaced author, dropped text or changed destination voids a receipt" {
  assert_true(
    @handover.classify(2, "李", "x", "x", 4, "李 ", "x", 4) is Inconsistent,
  )
  assert_true(
    @handover.classify(2, "Lee", "x", "y", 4, "Lee", "x", 4) is Inconsistent,
  )
  assert_true(
    @handover.classify(2, "", "x", "x", 4, "", "x", 1) is Inconsistent,
  )
  assert_true(@handover.classify(0, "", "", "", 0, "", "", -1) is Inconsistent)
  assert_true(
    @handover.classify(1, "", "", "", -1, "", "x", -1) is Inconsistent,
  )
  assert_true(@handover.classify(9, "", "", "", -1, "", "", -1) is Inconsistent)
}

///|
test "identical labels group together, continuations count once" {
  let sheet = @handover.Ledger::new(4)
  assert_eq(sheet.append(0, "Li", Verbatim, 2), 0)
  assert_eq(sheet.append(1, "li", Unresolved, 0), 1)
  assert_eq(sheet.append(2, "", LeftInSource, 0), 2)
  assert_eq(sheet.append(3, "Li", Amended, 1), 0)
  assert_eq(sheet.append(4, "", Verbatim, 1), 2)
  assert_eq(sheet.count(0, Verbatim), -1)
  assert_true(sheet.seal(5))
  assert_eq(sheet.count(0, Verbatim), 1)
  assert_eq(sheet.count(0, Amended), 1)
  assert_eq(sheet.count(1, Unresolved), 1)
  assert_eq(sheet.count(2, LeftInSource), 1)
  assert_eq(sheet.count(2, Verbatim), 1)
  assert_eq(sheet.count(3, Amended), -1)
}

///|
test "a partial ledger must never appear complete" {
  let a = @handover.Ledger::new(2)
  assert_eq(a.append(0, "A", Verbatim, 1), 0)
  assert_false(a.seal(1))
  assert_eq(a.append(1, "A", Verbatim, 1), -1)
  assert_eq(a.count(0, Verbatim), -1)
  let b = @handover.Ledger::new(1)
  assert_eq(b.append(1, "", Verbatim, 1), -1)
  assert_false(b.seal(0))
  for s in [@handover.Inconsistent, LeftInSource, Unresolved] {
    let sheet = @handover.Ledger::new(1)
    assert_eq(sheet.append(0, "A", s, 1), -1)
    assert_false(sheet.seal(1))
  }
}
