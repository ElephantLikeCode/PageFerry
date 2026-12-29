///|
test "a tie cannot reserve an entire intact printed page" {
  let strong : Claim = {
    source: "src-a",
    dest: "p2",
    exact: true,
    status: "same",
    reason: "sheet",
    uncertain: false,
    incomplete: false,
    equivalent: true,
    duplicate: false,
    risks: [],
  }
  let rival : Claim = {
    ..strong,
    source: "src-b",
    status: "review",
    reason: "claimed",
    risks: ["claimed", "tie"],
  }
  let other : Claim = { ..strong, source: "src-c", }
  let marks = [strong, rival, strong, rival]
  let checks = [true, false, true, false]
  let results = page_ownership(marks, checks)
  assert_true(results[0].batch && results[2].batch)
  assert_false(results[1].batch || results[1].preselect || results[3].preselect)
  assert_false(
    page_ownership([strong, rival, { ..strong, exact: false, }], [
      true, false, true,
    ])[2].batch,
  )
  assert_false(page_ownership(marks, [true])[0].batch)
  assert_false(page_ownership(marks, [true, false, false, false])[0].batch)
  assert_false(page_ownership([strong, other], [true, true])[0].batch)
  assert_false(page_ownership([other, strong], [true, false])[0].batch)
  assert_false(
    page_ownership([rival, { ..strong, incomplete: true, }], [false, true])[1].batch,
  )
  assert_false(
    page_ownership([{ ..rival, risks: ["claimed"], }, strong], [false, true])[1].batch,
  )
  assert_false(
    page_ownership([rival, { ..strong, duplicate: true, }], [false, true])[1].batch,
  )
  assert_false(
    page_ownership([{ ..rival, uncertain: true, }, strong], [false, true])[1].batch,
  )
  assert_false(
    page_ownership([{ ..rival, equivalent: false, }, strong], [false, true])[1].batch,
  )
  assert_false(
    page_ownership([{ ..rival, risks: ["tie", "outside"], }, strong], [
      false, true,
    ])[1].batch,
  )
}
